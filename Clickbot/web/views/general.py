from django.views.decorators.csrf import csrf_exempt
# web/views/general.py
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




def _month_range_from_request(request):
    """
    Lee ?month=YYYY-MM. Si no viene, usa el mes actual.
    Devuelve (start_date_inclusive, end_date_exclusive).
    """
    month_param = request.GET.get('month')
    if month_param:
        y, m = map(int, month_param.split('-'))
    else:
        today = date.today()
        y, m = today.year, today.month

    start = date(y, m, 1)
    end = date(y + 1, 1, 1) if m == 12 else date(y, m + 1, 1)
    return start, end


def _first3_clean(s: str) -> str:
    s = ''.join(c for c in unicodedata.normalize('NFD', s or '') if unicodedata.category(c) != 'Mn')
    s = re.sub(r'[^A-Za-z0-9]', '', s).upper()
    return (s[:3] if len(s) >= 3 else (s + 'XXX')[:3])


def _wants_json(request):
    accept = request.META.get('HTTP_ACCEPT', '')
    xhr = request.META.get('HTTP_X_REQUESTED_WITH', '') == 'XMLHttpRequest'
    return 'application/json' in accept or xhr


def home(request):
    return render(request, 'home.html')


def casa(request):
    if request.user.is_authenticated:
        return redirect('inicio')
    return render(request, 'casa.html')


def base(request):
    return render(request, 'base.html')


def inicio(request):
    """
    Muestra el dashboard de admin o de vendedor según el rol.
    """
    is_admin = request.user.is_superuser

    if is_admin:
        months = []
        today = timezone.now()
        for i in range(12):
            date_in_month = today - relativedelta(months=i)
            months.append({
                'value': date_in_month.strftime('%Y-%m-01'),
                'text': date_in_month.strftime('%B %Y').capitalize()
            })

        
        productos_para_prediccion = Producto.objects.all().order_by('nombreproducto')

        context = {
            'months': months,
            
            'productos': productos_para_prediccion,
        }
        return render(request, 'inicio.html', context)
    


    
    else:
        # ==========================================================
        # ===== INICIO DE LA LÓGICA PARA EL VENDEDOR =====
        # ==========================================================
        
        hoy = localtime(timezone.now()).date()

       
        ventas_del_usuario = Venta.objects.filter(usuario=request.user)

       
        ventas_de_hoy = ventas_del_usuario.filter(fechaventa=hoy)
        numero_ventas_hoy = ventas_de_hoy.count()
        monto_vendido_hoy = ventas_de_hoy.aggregate(total=Sum('totalventa'))['total'] or 0
        
     
        numero_total_ventas = ventas_del_usuario.count()
        monto_total_vendido = ventas_del_usuario.aggregate(total=Sum('totalventa'))['total'] or 0

        context = {
            
            'ventas_recientes': ventas_del_usuario.order_by('-fechaventa', '-idventas')[:10],
            
            
            'numero_ventas_hoy': numero_ventas_hoy,
            'monto_vendido_hoy': monto_vendido_hoy,
            'numero_total_ventas': numero_total_ventas,
            'monto_total_vendido': monto_total_vendido,
        }
       
        return render(request, 'inicio_usuario.html', context)


def clientes(request):
    return render(request, 'clientes.html')


def clientes(request):
    proveedores = Proveedor.objects.all().order_by('nombreproveedor')
    
    if _wants_json(request):
        data = []
        for p in proveedores:
            data.append({
                'id': p.idproveedor,
                'nombre': p.nombreproveedor,
                'contacto': p.contacto,
                'telefono': p.telefono,
                'email': p.email,
                'condiciones_pago': p.condicionespago,
            })
        return JsonResponse({'proveedores': data})
        
    context = {
        'proveedores' : proveedores
    }
    return render (request, 'clientes.html',context)


def proveedor_detalle_json(request, proveedor_id) :

    proveedor = get_object_or_404(Proveedor, pk=proveedor_id)
    data ={
        'idproveedor' : proveedor.idproveedor,
        'nombreproveedor': proveedor.nombreproveedor,
        'contacto': proveedor.contacto,
        'telefono':proveedor.telefono,
        'email':proveedor.email,
        'condicionespago': proveedor.condicionespago,        
    }
    return JsonResponse(data)


@csrf_exempt
def proveedor_crear(request):

    try:
        data = json.loads(request.body)
        Proveedor.objects.create(
            nombreproveedor=data['nombreproveedor'],
            contacto=data.get('contacto',''),
            telefono=data.get('telefono',''),
            email=data.get('email',''),
            condicionespago=data.get('condicionespago','')            
        )
        return JsonResponse({'success':True,'message':'Proveedor Creado exitosamente.'},status=201)
    except Exception as e :
        return JsonResponse({'success':False,'error':str(e)}, status=400)


@csrf_exempt
def proveedor_editar(request,proveedor_id):

    try:
        proveedor = get_object_or_404(Proveedor, pk=proveedor_id)
        data=json.loads(request.body)

        proveedor.nombreproveedor= data.get('nombreproveedor',proveedor.nombreproveedor)
        proveedor.contacto=data.get('contacto',proveedor.contacto)
        proveedor.telefono=data.get('telefono',proveedor.telefono)
        proveedor.email=data.get('email',proveedor.email)
        proveedor.condicionespago=data.get('condicionespago',proveedor.condicionespago)

        proveedor.save()
        return JsonResponse({'success':True,'Message':'Proveedor actualizado exitosamente'},status=201)
    except Exception as e:
        return JsonResponse({'success':False,'error': str(e)},status=400)


@csrf_exempt
def proveedor_eliminar(request,proveedor_id):

    try:
        proveedor=get_object_or_404(Proveedor,pk=proveedor_id)
        proveedor.delete()
        return JsonResponse({'success': True,'message':'Proveedor eliminado exitosamente'})
    except Exception as e:
        return JsonResponse({'success':False,'error':str(e)},status=400)


def get_target_day(request):
    """ Función auxiliar para obtener la fecha del filtro ?dia=YYYY-MM-DD. """
    day_param = request.GET.get('dia', None)
    if day_param:
        target_day = parse_date(day_param)
        if target_day:
            return target_day
   
    return localtime(timezone.now()).date()

