# web/views/kpis.py
import logging
from django.contrib.auth.decorators import login_required,permission_required
from django.contrib.auth import logout,authenticate,login as aut_login
from django.contrib.auth.models import User,Group 
from django.contrib.auth import update_session_auth_hash
from django.shortcuts import render, redirect,get_object_or_404
from django.contrib import messages
from django.db import transaction
from django.utils.dateparse import parse_date
from django.http import JsonResponse
from django.views.decorators.http import require_POST
from django.utils import timezone
from decimal import Decimal
import json,calendar
from django.core.paginator import Paginator
from django.db.models import Count

logger = logging.getLogger(__name__)
import re, unicodedata
from django.conf import settings
from datetime import timedelta # <--- geminis
from django.db.models import Sum # <--- geminis
from django.views.decorators.http import require_POST
from django.db import connection # Para ejecutar SQL crudo
from django.db.models import F
from django.db.models import Sum,Count
from web.models import Producto, Categoria, Proveedor, Venta, DetalleVenta, Inventario,MetaVendedor,Prediccion, ResumenPredicciones, ErroresModelo
from django.db.models.functions import TruncMonth
from dateutil.relativedelta import relativedelta
from django.utils.timezone import localtime
from datetime import date
from calendar import monthrange
import datetime
from web.services import gemini_service, prophet_service
from django.core.mail import send_mail
import os
from django.core.mail import EmailMessage 




def reportes (request):

    return render(request,'reportes.html')


def kpi_ventas_mes_view(request):
    start, end_excl = _month_range_from_request(request)
    total_mes = (Venta.objects
                 .filter(fechaventa__gte=start, fechaventa__lt=end_excl)
                 .aggregate(total=Sum('totalventa'))['total'] or 0)
    return JsonResponse({
        'total_ventas_mes': float(total_mes),
        'objetivo_mes': 2000000
    })


def kpi_nuevos_proveedores_view(request):
   
    total_proveedores = Proveedor.objects.count()
    return JsonResponse({'total_proveedores': total_proveedores})


def kpi_total_productos_view(request):
    
    total_productos = Inventario.objects.count()
    return JsonResponse({'total_productos': total_productos})


def kpi_numero_ventas_mes_view(request):
    start, end_excl = _month_range_from_request(request)
    numero_ventas = Venta.objects.filter(fechaventa__gte=start, fechaventa__lt=end_excl).count()
    return JsonResponse({'numero_ventas_mes': numero_ventas})


def kpi_top_producto_mes_view(request):
    start, end_excl = _month_range_from_request(request)
    top_product = (DetalleVenta.objects
        .filter(idventas__fechaventa__gte=start, idventas__fechaventa__lt=end_excl)
        .values('idproducto__nombreproducto')
        .annotate(total_vendido=Sum('cantidad'))
        .order_by('-total_vendido')
        .first())
    producto_nombre = top_product['idproducto__nombreproducto'] if top_product else 'N/A'
    return JsonResponse({'top_producto_mes': producto_nombre})


def grafico_ventas_ultimos_meses_view(request):
    """
    Entrega ventas agregadas por mes para los últimos 6 meses
    TERMINANDO en el mes seleccionado (?month=YYYY-MM) o el actual.
    """
    start_sel, end_sel_excl = _month_range_from_request(request)

    
    y, m = start_sel.year, start_sel.month
    if m <= 5:
        y0 = y - 1
        m0 = m + 7  
    else:
        y0, m0 = y, m - 5
    start_6 = date(y0, m0, 1)

    sales_data = (Venta.objects
        .filter(fechaventa__gte=start_6, fechaventa__lt=end_sel_excl)
        .annotate(month=TruncMonth('fechaventa'))
        .values('month')
        .annotate(total_sales=Sum('totalventa'))
        .order_by('month'))

    labels = [row['month'].strftime('%b %Y') for row in sales_data]
    data = [float(row['total_sales']) for row in sales_data]
    return JsonResponse({'labels': labels, 'data': data})


def grafico_top_productos_view(request):
    """
    Top 5 productos por cantidad vendida en el mes seleccionado (?month).
    """
    start, end_excl = _month_range_from_request(request)
    top_products_data = (DetalleVenta.objects
        .filter(idventas__fechaventa__gte=start, idventas__fechaventa__lt=end_excl)
        .values('idproducto__nombreproducto')
        .annotate(total_vendido=Sum('cantidad'))
        .order_by('-total_vendido')[:5])

    labels = [r['idproducto__nombreproducto'] for r in top_products_data]
    data = [r['total_vendido'] for r in top_products_data]
    return JsonResponse({'labels': labels, 'data': data})


def grafico_ventas_categoria_view(request):
    """
    Ventas (monto) por categoría en el mes seleccionado (?month).
    """
    start, end_excl = _month_range_from_request(request)
    sales_by_category = (DetalleVenta.objects
        .filter(idventas__fechaventa__gte=start, idventas__fechaventa__lt=end_excl)
        .values('idproducto__categoria__nombrecategoria')
        .annotate(total_vendido=Sum('precioventa'))
        .order_by('-total_vendido'))

    labels = [r['idproducto__categoria__nombrecategoria'] for r in sales_by_category]
    data = [float(r['total_vendido']) for r in sales_by_category]
    return JsonResponse({'labels': labels, 'data': data})


def grafico_compras_proveedor_view(request):
    """
    (Sin filtro por mes) Valor vendido por proveedor (Top 5).
    Si quieres filtrar por mes, aplicar el mismo patrón que arriba
    con idventas__fechaventa__gte/< end_excl.
    """
    sales_by_provider = (DetalleVenta.objects
        .values('idproducto__proveedor__nombreproveedor')
        .annotate(total_vendido=Sum('precioventa'))
        .order_by('-total_vendido')[:5])

    labels = [item['idproducto__proveedor__nombreproveedor'] for item in sales_by_provider]
    data = [float(item['total_vendido']) for item in sales_by_provider]
    return JsonResponse({'labels': labels, 'data': data})


def api_usuario_kpis_mes(request):
    mes_str = request.GET.get('mes') 
    if not mes_str:
        return JsonResponse({'error': 'Parámetro "mes" faltante'}, status=400)

    try:
        dt = datetime.datetime.strptime(mes_str, '%Y-%m')
    except ValueError:
        return JsonResponse({'error': 'Formato de mes inválido. Usar YYYY-MM'}, status=400)

    # Filtro las ventas para mi usuario y el año/mes que me pasaron
    ventas_mes = Venta.objects.filter(
        # ¡AQUÍ ESTÁ EL ARREGLO! 
        # Cambié 'idusuario' por 'usuario', como me dijo el error.
        usuario=request.user, 
        fechaventa__year=dt.year,
        fechaventa__month=dt.month
    )

    # Calculo los agregados (suma y conteo)
    agregados = ventas_mes.aggregate(
        monto_total=Sum('totalventa'),
        conteo_total=Count('idventas')
    )

    data = {
        'numero_ventas_mes': agregados.get('conteo_total', 0) or 0,
        'monto_vendido_mes': agregados.get('monto_total', 0) or 0,
    }
    return JsonResponse(data)


def api_usuario_ventas_mes(request):
    mes_str = request.GET.get('mes')
    if not mes_str:
        return JsonResponse({'error': 'Parámetro "mes" faltante'}, status=400)

    try:
        dt = datetime.datetime.strptime(mes_str, '%Y-%m')
    except ValueError:
        return JsonResponse({'error': 'Formato de mes inválido. Usar YYYY-MM'}, status=400)

    ventas = Venta.objects.filter(
        # ¡AQUÍ ESTÁ EL ARREGLO 1!
        # Cambié 'idusuario' por 'usuario'.
        usuario=request.user,
        fechaventa__year=dt.year,
        fechaventa__month=dt.month
    ).annotate(
        # ¡AQUÍ ESTÁ EL ARREGLO 2!
        # El error me dijo que el campo era 'detalles', no 'detalleventa'.
        productos_count=Count('detalles') 
    ).order_by('-fechaventa') 

    lista_ventas = list(ventas.values(
        'idventas', 
        'fechaventa', 
        'totalventa', 
        'productos_count'
    ))

    return JsonResponse({'ventas': lista_ventas})


def inicio_usuario(request):
    return render(request, 'inicio_usuario.html', {
       
    })    


def guardar_meta_vendedor(request):
    if not request.user.is_superuser:
        return JsonResponse({'success': False, 'error': 'No autorizado'}, status=403)
    
    try:
        data = json.loads(request.body)
        vendedor_id = data.get('vendedor')
       
        mes_fecha = datetime.strptime(data.get('mes'), '%Y-%m').date()

       
        meta, created = MetaVendedor.objects.update_or_create(
            vendedor_id=vendedor_id,
            mes=mes_fecha,
            defaults={
                'meta_monto': data.get('meta_monto', 0),
                'meta_cantidad_ventas': data.get('meta_cantidad_ventas', 0)
            }
        )
        return JsonResponse({'success': True, 'message': 'Meta guardada correctamente.'})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


def api_kpis_dia_usuario_view(request):
    """ Devuelve los KPIs del vendedor para un día específico. """
    target_day = get_target_day(request)

    ventas_del_dia = Venta.objects.filter(
        usuario=request.user,
        fechaventa=target_day
    )
    

    numero_ventas_dia = ventas_del_dia.count()
    monto_vendido_dia = ventas_del_dia.aggregate(total=Sum('totalventa'))['total'] or 0
    
    
    numero_total_ventas = Venta.objects.filter(usuario=request.user).count()

    return JsonResponse({
        'numero_ventas_dia': numero_ventas_dia,
        'monto_vendido_dia': float(monto_vendido_dia),
        'numero_total_ventas': numero_total_ventas,
    })


def api_ventas_dia_usuario_view(request):
    """ Devuelve la lista de ventas del día para el usuario logueado. """
    target_day = get_target_day(request)

    ventas = Venta.objects.filter(
        usuario=request.user,
        fechaventa=target_day
    ).annotate(
        productos_count=Count('detalles')
    ).order_by('-idventas').values( 
        'idventas', 
        'fechaventa', 
        'productos_count', 
        'totalventa'
    )

   
    ventas_list = []
    for venta in ventas:
        venta['fechaventa'] = venta['fechaventa'].strftime('%Y-%m-%d')
        venta['totalventa'] = float(venta['totalventa'])
        ventas_list.append(venta)

    return JsonResponse({'ventas': ventas_list})   


def api_admin_kpi_ventas_dia(request):
    """ (Admin) Calcula el total de ventas del día seleccionado. """
    target_day = get_target_day(request)
    total_dia = Venta.objects.filter(
        fechaventa=target_day
    ).aggregate(total=Sum('totalventa'))['total'] or 0
    return JsonResponse({'total_ventas_dia': float(total_dia)})


def api_admin_kpi_numero_ventas_dia(request):
    """ (Admin) Calcula el número de ventas del día seleccionado. """
    target_day = get_target_day(request)
    numero_ventas = Venta.objects.filter(
        fechaventa=target_day
    ).count()
    return JsonResponse({'numero_ventas_dia': numero_ventas})


def api_admin_kpi_top_producto_dia(request):
    """ (Admin) Encuentra el producto más vendido del día seleccionado. """
    target_day = get_target_day(request)
    top_product = (DetalleVenta.objects
        .filter(idventas__fechaventa=target_day)
        .values('idproducto__nombreproducto')
        .annotate(total_vendido=Sum('cantidad'))
        .order_by('-total_vendido')
        .first())
    producto_nombre = top_product['idproducto__nombreproducto'] if top_product else 'N/A'
    return JsonResponse({'top_producto_dia': producto_nombre})

