from django.views.decorators.csrf import csrf_exempt
# web/views/products.py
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




def precioproductos(request):
    productos = Producto.objects.all().order_by('nombreproducto')
    
    context = {
        'productos': productos
    }
    
    return render(request, 'precioproductos.html', context)


def productos(request):
    productos = (Producto.objects
                 .select_related('categoria', 'proveedor','inventario')
                 .all())
    categorias = Categoria.objects.all().order_by('nombrecategoria')
    proveedores = Proveedor.objects.all().order_by('nombreproveedor')
    
    if _wants_json(request):
        data_prod = []
        for p in productos:
            stock = p.inventario.stockactual if hasattr(p, 'inventario') and p.inventario else 0
            inventario_id = p.inventario.pk if hasattr(p, 'inventario') and p.inventario else None
            data_prod.append({
                'id': p.idproducto,
                'nombre': p.nombreproducto,
                'sku': p.sku,
                'categoria': p.categoria.nombrecategoria,
                'proveedor': p.proveedor.nombreproveedor,
                'precio': float(p.preciounitario),
                'costo': float(p.costounitario),
                'punto_reposicion': p.puntoreposicion,
                'stock': stock,
                'inventario_id': inventario_id,
            })
        data_cat = [{'id': c.idcategoria, 'nombre': c.nombrecategoria} for c in categorias]
        data_prov = [{'id': pr.idproveedor, 'nombre': pr.nombreproveedor} for pr in proveedores]
        return JsonResponse({
            'productos': data_prod,
            'categorias': data_cat,
            'proveedores': data_prov,
        })
        
    return render(request, 'productos.html', {
        'productos': productos,
        'categorias': categorias,
        'proveedores': proveedores,
    })


@csrf_exempt
def producto_crear(request):
  
    try:
        nombre = (request.POST.get('nombreproducto') or '').strip()
        categoria_val = (request.POST.get('categoria') or '').strip()
        proveedor_val = (request.POST.get('proveedor') or '').strip()
        precio = request.POST.get('preciounitario') or '0'
        costo = request.POST.get('costounitario') or '0'
        punto = request.POST.get('puntoreposicion') or '0'
        sku_frontend = (request.POST.get('sku') or '').strip()
        
        # 1. OBTENEMOS EL NUEVO DATO DEL FORMULARIO
        stock_inicial = request.POST.get('stockinicial') or '0'

        if not nombre or not categoria_val or not proveedor_val:
            raise ValueError('Nombre, Categoría y Proveedor son obligatorios.')
        
        if not sku_frontend:
            raise ValueError('SKU es obligatorio.')

        cat = Categoria.objects.get(pk=int(categoria_val))
        prov = Proveedor.objects.get(pk=int(proveedor_val))

        # 2. Creamos el producto
        producto_creado = Producto.objects.create(
            nombreproducto=nombre,
            sku=sku_frontend,
            categoria=cat,
            proveedor=prov,
            preciounitario=precio,
            costounitario=costo,
            puntoreposicion=int(punto),
        )
        
        # --- ¡AQUÍ ESTÁ LA LÓGICA CORREGIDA! ---
        # 3. En este punto, tu SIGNAL ya creó la fila de Inventario con stock 0.
        #    Nosotros solo la vamos a ACTUALIZAR con el stock inicial.
        
        try:
            # Buscamos la fila de inventario que el signal acaba de crear
            inventario_obj = Inventario.objects.get(producto=producto_creado)
            
            # Actualizamos el stock con el valor del formulario
            inventario_obj.stockactual = int(stock_inicial)
            inventario_obj.ultimaactualizacion = timezone.now()
            inventario_obj.save()
            
        except Inventario.DoesNotExist:
            # Si el signal fallara por algún motivo, creamos la fila (a prueba de balas)
            Inventario.objects.create(
                producto=producto_creado,
                stockactual=int(stock_inicial),
                ultimaactualizacion=timezone.now()
            )
        # --- FIN DE LA LÓGICA CORREGIDA ---

        if _wants_json(request):
            return JsonResponse({'ok': True, 'sku': producto_creado.sku}, status=201)

        messages.success(request, f'Producto guardado (SKU: {producto_creado.sku}) con stock inicial de {stock_inicial}.')
        return redirect('productos')

    except Exception as e:
        msg = f'No se pudo guardar el producto: {e}'
        if _wants_json(request):
            return JsonResponse({'ok': False, 'error': msg}, status=400)
        messages.error(request, msg)
        return redirect('productos')


@csrf_exempt
def producto_editar(request, producto_id):
    
    try:
        producto = Producto.objects.get(pk=producto_id)
        
        nombre = (request.POST.get('nombreproducto') or '').strip()
        sku = (request.POST.get('sku') or '').strip()
        categoria_val = (request.POST.get('categoria') or '').strip()
        proveedor_val = (request.POST.get('proveedor') or '').strip()
        precio = request.POST.get('preciounitario') or '0'
        costo = request.POST.get('costounitario') or '0'
        punto = request.POST.get('puntoreposicion') or '0'

        if nombre:
            producto.nombreproducto = nombre
        if sku:
            producto.sku = sku
            
        if categoria_val:
            try:
                cat = Categoria.objects.get(nombrecategoria=categoria_val)
                producto.categoria = cat
            except Categoria.DoesNotExist:
                pass
                
        if proveedor_val:
            try:
                prov = Proveedor.objects.get(nombreproveedor=proveedor_val)
                producto.proveedor = prov
            except Proveedor.DoesNotExist:
                pass

        producto.preciounitario = precio
        producto.costounitario = costo
        producto.puntoreposicion = int(punto)
        producto.save()

        if _wants_json(request):
            return JsonResponse({'ok': True}, status=200)

        messages.success(request, 'Producto actualizado')
        return redirect('productos')

    except Exception as e:
        msg = f'Error al actualizar: {e}'
        if _wants_json(request):
            return JsonResponse({'ok': False, 'error': msg}, status=400)
        messages.error(request, msg)
        return redirect('productos')


def inventario(request):
    """
    Vista para mostrar el estado del inventario.
    """
    items_inventario = Inventario.objects.select_related('producto', 'producto__categoria').all().order_by('producto__nombreproducto')   
    
    if _wants_json(request):
        data = []
        for item in items_inventario:
            data.append({
                'id': item.pk,
                'producto_id': item.producto.idproducto,
                'nombre': item.producto.nombreproducto,
                'sku': item.producto.sku,
                'categoria': item.producto.categoria.nombrecategoria,
                'stock': item.stockactual,
                'punto_reposicion': item.producto.puntoreposicion,
                'ultima_actualizacion': item.ultimaactualizacion.isoformat() if item.ultimaactualizacion else None,
            })
        return JsonResponse({'inventario': data})
        
    context = {
        'items_inventario': items_inventario
    }
    return render(request, 'inventario.html', context)            


@csrf_exempt
def ajustar_stock(request, inventario_id):
    try:
        data = json.loads(request.body)
        nuevo_stock = int(data.get('stock'))

        if nuevo_stock < 0:
            return JsonResponse({'success': False, 'error': 'El stock no puede ser negativo.'}, status=400)

        
        rows_updated = Inventario.objects.filter(pk=inventario_id).update(
            stockactual=nuevo_stock,
            ultimaactualizacion=timezone.now()  
        )

        if rows_updated == 0:
             raise Inventario.DoesNotExist

        return JsonResponse({
            'success': True,
            'message': f'Stock actualizado exitosamente.'
        })

    except Inventario.DoesNotExist:
        return JsonResponse({'success': False, 'error': 'Producto no encontrado en el inventario.'}, status=404)
    except (ValueError, TypeError):
        return JsonResponse({'success': False, 'error': 'El valor del stock debe ser un número entero.'}, status=400)
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)}, status=500)

