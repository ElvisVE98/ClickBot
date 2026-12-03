from django.views.decorators.csrf import csrf_exempt
# web/views/sales.py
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
from .general import _wants_json
from django.core.mail import send_mail
import os
from django.core.mail import EmailMessage 




def historial_ventas(request):
    """
    Muestra el historial de todas las ventas con filtros y paginación.
    (Versión corregida final)
    """

    queryset = Venta.objects.annotate(
        numero_productos=Count('detalles')
    ).order_by('-fechaventa', '-idventas')

   
    fecha_desde = request.GET.get('fecha_desde')
    fecha_hasta = request.GET.get('fecha_hasta')
    metodo_pago = request.GET.get('metodo_pago')

   
    if fecha_desde:
        queryset = queryset.filter(fechaventa__gte=fecha_desde)
    
    if fecha_hasta:
        queryset = queryset.filter(fechaventa__lte=fecha_hasta)

    if metodo_pago:
        metodo_map_reverse = {
            'efectivo': 1,
            'debito': 2,
            'credito': 3,
            'transferencia': 4
        }
        metodo_id = metodo_map_reverse.get(metodo_pago.lower())
        if metodo_id:
            queryset = queryset.filter(idmetodo=metodo_id)

    
    paginator = Paginator(queryset, 20)  
    page_number = request.GET.get('page')
    pagina_de_ventas = paginator.get_page(page_number)

    if _wants_json(request):
        data = []
        for v in pagina_de_ventas:
            metodo_nombre = {1: 'Efectivo', 2: 'Débito', 3: 'Crédito', 4: 'Transferencia'}.get(v.idmetodo, 'Desconocido')
            data.append({
                'id': v.idventas,
                'fecha': v.fechaventa.strftime('%d/%m/%Y'),
                'metodo': metodo_nombre,
                'total': float(v.totalventa),
                'productos_count': v.numero_productos,
            })
        return JsonResponse({
            'ventas': data,
            'has_next': pagina_de_ventas.has_next(),
            'has_previous': pagina_de_ventas.has_previous(),
            'num_pages': paginator.num_pages,
            'current_page': pagina_de_ventas.number
        })

    context = {
        'pagina_de_ventas': pagina_de_ventas
    }
    
    return render(request, 'historial_ventas.html', context)


def venta(request):
    """Vista para mostrar la página de registro de ventas"""
    productos = (Producto.objects
                 .select_related('categoria', 'proveedor')
                 .all()
                 .order_by('nombreproducto'))
    
    today = timezone.now().date()
    
    context = {
        'productos': productos,
        'today': today,
    }
    
    return render(request, 'venta.html', context)


@csrf_exempt
def guardar_ventas(request):
    """
    Guardar venta, descontar del inventario y asociar al usuario logueado.
    """
    logger.info("INICIANDO PROCESO DE GUARDAR VENTA")
    try:
        usuario_actual = request.user
        if not usuario_actual.is_authenticated:
            raise Exception("Usuario no autenticado.")

        data = json.loads(request.body)
        ventas_data = data.get('ventas', [])
        
        if not ventas_data:
            logger.error("No hay datos de ventas en la petición.")
            return JsonResponse({'success': False, 'message': 'No hay ventas para guardar'})
        
        logger.info(f"Recibidos {len(ventas_data)} productos para la venta por el usuario: {usuario_actual.username}")

        fecha_venta = timezone.datetime.fromisoformat(ventas_data[0]['fecha']).date()
        metodo_nombre = ventas_data[0]['metodo']
        metodo_mapping = {'efectivo': 1, 'debito': 2, 'credito': 3, 'transferencia': 4}
        idmetodo = metodo_mapping.get(metodo_nombre.lower(), 1)
        
        subtotal_neto = sum(Decimal(str(v['total'])) for v in ventas_data)
        monto_iva = subtotal_neto * Decimal('0.19')
        total_final = subtotal_neto + monto_iva
        
        with transaction.atomic():
            with connection.cursor() as cursor:
                logger.info("Creando registro principal en la tabla 'ventas'...")
                
                cursor.execute(
                    """
                    INSERT INTO ventas (fechaventa, idmetodo, subtotal, iva, totalventa, usuario_id) 
                    VALUES (%s, %s, %s, %s, %s, %s) RETURNING idventas
                    """,
                    [fecha_venta, idmetodo, subtotal_neto, monto_iva, total_final, usuario_actual.id] 
                )
                fetch_result = cursor.fetchone()
                if not fetch_result:
                    raise Exception("CRÍTICO: La base de datos no retornó el ID de la venta creada.")
                idventas = fetch_result[0]

                logger.info(f"Venta principal creada con éxito: ID={idventas}, asociada al usuario ID={usuario_actual.id}")

                logger.info("Iniciando bucle para guardar detalles y actualizar stock...")
                for i, venta_data in enumerate(ventas_data):
                    logger.info(f"Procesando producto #{i+1}")
                    producto_id = venta_data['productoId']
                    cantidad_vendida = int(venta_data['cantidad'])
                    logger.info(f"Producto ID: {producto_id}, Cantidad: {cantidad_vendida}")

                    try:
                        inventario_item = Inventario.objects.select_for_update().get(producto_id=producto_id)
                        if inventario_item.stockactual < cantidad_vendida:
                            raise Exception(f"Stock insuficiente para {inventario_item.producto.nombreproducto}.")

                        Inventario.objects.filter(pk=inventario_item.pk).update(
                            stockactual=F('stockactual') - cantidad_vendida,
                            ultimaactualizacion=timezone.now()
                        )
                        logger.info(f"Stock actualizado para el producto ID: {producto_id}")
                    except Inventario.DoesNotExist:
                        raise Exception(f"El producto ID {producto_id} no tiene registro de inventario.")

                    producto = Producto.objects.get(pk=producto_id)
                    precio_venta = Decimal(str(venta_data['precio']))
                    
                    logger.info(f"Insertando en 'detalleventa' para la venta ID: {idventas}")
                    cursor.execute(
                        "INSERT INTO detalleventa (idventas, idproducto, cantidad, precioventa) VALUES (%s, %s, %s, %s)",
                        [idventas, producto.idproducto, cantidad_vendida, precio_venta]
                    )
                    logger.info(f"Detalle de venta para el producto '{producto.nombreproducto}' insertado.")
        
        logger.info("PROCESO FINALIZADO CON ÉXITO")
        return JsonResponse({
            'success': True, 
            'message': 'Venta guardada y stock actualizado exitosamente.',
            'venta': { 'id': idventas, 'total': float(total_final) }
        })
            
    except Exception as e:
        logger.error(f"ERROR CRÍTICO DURANTE LA TRANSACCIÓN: {str(e)}")
        return JsonResponse({'success': False, 'message': f'Error: {str(e)}'}, status=500)


def ventas_recientes_detalle(request):
    """API para obtener las ventas más recientes usando Django ORM"""
    try:
        # Usamos prefetch_related para optimizar la consulta relacional de los detalles y productos
        ventas_qs = Venta.objects.prefetch_related('detalles__idproducto').order_by('-fechaventa', '-idventas')[:20]
        
        ventas_data = []
        for v in ventas_qs:
            metodo_nombre = {1: 'Efectivo', 2: 'Débito', 3: 'Crédito', 4: 'Transferencia'}.get(v.idmetodo, 'Desconocido')
            productos = []
            for d in v.detalles.all():
                productos.append({
                    'producto': d.idproducto.nombreproducto,
                    'sku': d.idproducto.sku,
                    'cantidad': d.cantidad,
                    'precio': float(d.precioventa),
                    'subtotal': float(d.subtotal)
                })
            
            ventas_data.append({
                'id': v.idventas,
                'fecha': v.fechaventa.strftime('%d/%m/%Y'),
                'metodo': metodo_nombre,
                'total': float(v.totalventa),
                'productos': productos,
                'productos_count': len(productos)
            })
        
        return JsonResponse({'success': True, 'ventas': ventas_data})
        
    except Exception as e:
        logger.error(f"Error al obtener ventas detalladas: {e}")
        return JsonResponse({'success': False, 'error': str(e)})


def ventas_recientes_resumen(request):
    try:
        ventas_qs = Venta.objects.order_by('-fechaventa', '-idventas')[:4]
        metodo_map = {1: 'Efectivo', 2: 'Débito', 3: 'Crédito', 4: 'Transferencia'}
        data = []
        for v in ventas_qs:
            data.append({
                'id': v.idventas,
                'fecha': v.fechaventa.strftime('%d/%m/%Y'),
                'metodo': metodo_map.get(v.idmetodo, 'Otro'),
                'total': float(v.totalventa)
            })
        return JsonResponse({'success': True, 'ventas': data})
    except Exception as e:
        logger.error(f"Error al obtener resumen de ventas: {e}")
        return JsonResponse({'success': False, 'error': str(e)})


def venta_detalle(request, venta_id):
    try:
        with connection.cursor() as cursor:
            
            cursor.execute("""
                SELECT v.idventas, v.fechaventa, v.idmetodo, v.subtotal, v.iva, v.totalventa
                FROM ventas v
                WHERE v.idventas = %s
            """, [venta_id])
            venta_info = cursor.fetchone()
            
            if not venta_info:
                return JsonResponse({'success': False, 'error': 'Venta no encontrada'})

            
            idventas, fechaventa, idmetodo, subtotal, iva, totalventa = venta_info
            
            cursor.execute("""
                SELECT d.cantidad, d.precioventa, (d.cantidad * d.precioventa) as subtotal_producto, p.nombreproducto, p.sku
                FROM detalleventa d
                JOIN productos p ON d.idproducto = p.idproducto
                WHERE d.idventas = %s
                ORDER BY d.iddetalle
            """, [venta_id])
            
            productos = []
            for row in cursor.fetchall():
                cantidad, precioventa, subtotal_producto, nombreproducto, sku = row
                productos.append({
                    'producto': nombreproducto,
                    'sku': sku,
                    'cantidad': cantidad,
                    'precio': float(precioventa),
                    'subtotal': float(subtotal_producto)
                })

        metodo_map = {1: 'Efectivo', 2: 'Débito', 3: 'Crédito', 4: 'Transferencia'}
        
        
        return JsonResponse({'success': True, 'venta': {
            'id': idventas,
            'fecha': fechaventa.strftime('%d/%m/%Y'),
            'metodo': metodo_map.get(idmetodo, 'Otro'),
            'subtotal': float(subtotal),
            'iva': float(iva),
            'total': float(totalventa),
            'productos': productos
        }})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})

