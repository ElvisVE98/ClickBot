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
import re, unicodedata
from django.conf import settings
import google.generativeai as genai #geminis---
from datetime import timedelta # <--- geminis
from django.db.models import Sum # <--- geminis
from django.views.decorators.http import require_POST
from django.db import connection # Para ejecutar SQL crudo
from django.db.models import F
from django.db.models import Sum,Count
from .models import Producto, Categoria, Proveedor, Venta, DetalleVenta, Inventario,MetaVendedor,Prediccion, ResumenPredicciones, ErroresModelo
from django.db.models.functions import TruncMonth
from dateutil.relativedelta import relativedelta
from django.utils.timezone import localtime
from datetime import date
from calendar import monthrange
import datetime
import pandas as pd
from prophet import Prophet
from prophet.diagnostics import cross_validation, performance_metrics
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

# -------- helpers existentes --------
def _first3_clean(s: str) -> str:
    s = ''.join(c for c in unicodedata.normalize('NFD', s or '') if unicodedata.category(c) != 'Mn')
    s = re.sub(r'[^A-Za-z0-9]', '', s).upper()
    return (s[:3] if len(s) >= 3 else (s + 'XXX')[:3])

def _wants_json(request):
    accept = request.META.get('HTTP_ACCEPT', '')
    xhr = request.META.get('HTTP_X_REQUESTED_WITH', '') == 'XMLHttpRequest'
    return 'application/json' in accept or xhr

# -------- vistas principales --------
def salir(request):
    logout(request)
    return redirect('/')  

@login_required
def configuracion(request):
   
    is_admin = request.user.is_superuser or request.user.groups.filter(name='Administradores').exists()

    all_users = []
    
    if is_admin:
        all_users = User.objects.all().order_by('username')
    
    roles = Group.objects.all()

    context = {
        'users': all_users,
        'roles': roles,
        'is_admin': is_admin, 
    }
    return render(request, 'configuracion.html', context)
# ===============================================
# NUEVAS VISTAS PARA LA GESTIÓN DE USUARIOS (CRUD)
# ===============================================

# --- VISTA PARA CREAR UN USUARIO ---
@require_POST
@permission_required('auth.add_user')
def crear_usuario(request):
    try:
        data = json.loads(request.body)
        username = data.get('username')
        email = data.get('email')
        password = data.get('password')
        group_id = data.get('rol')
        first_name = data.get('first_name', '')
        last_name = data.get('last_name', '')

        if not username or not email or not password or not group_id:
            return JsonResponse({'success': False, 'error': 'Nombre de usuario, email, contraseña y rol son obligatorios.'}, status=400)

        if User.objects.filter(username=username).exists():
            return JsonResponse({'success': False, 'error': 'El nombre de usuario ya existe.'}, status=400)
            
      
        user = User.objects.create_user(
            username=username, 
            email=email, 
            password=password,
            first_name=first_name,
            last_name=last_name
        )
        group = Group.objects.get(pk=group_id)
        user.groups.add(group)
        
        return JsonResponse({'success': True, 'message': 'Usuario creado exitosamente.'})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)}, status=500)

# --- API PARA OBTENER DETALLES DE UN USUARIO ---
@login_required
def detalle_usuario(request, user_id):
    user = get_object_or_404(User, pk=user_id)
    group = user.groups.first()
    data = {
        'id': user.id,
        'username': user.username,
        'email': user.email,
        'first_name': user.first_name,
        'last_name': user.last_name,
        'rol': group.id if group else ''
    }
    return JsonResponse(data)

# --- VISTA PARA EDITAR UN USUARIO  ---
@require_POST
@permission_required('auth.change_user')
def editar_usuario(request, user_id):
    try:
        user = get_object_or_404(User, pk=user_id)
        data = json.loads(request.body)

        
        user.username = data.get('username', user.username)
        user.email = data.get('email', user.email)
       
        user.first_name = data.get('first_name', user.first_name)
        user.last_name = data.get('last_name', user.last_name)

        if data.get('password'):
            user.set_password(data.get('password'))
        
        user.save()

        # Actualizar rol
        group_id = data.get('rol')
        if group_id:
            user.groups.clear()
            group = Group.objects.get(pk=group_id)
            user.groups.add(group)
        
        return JsonResponse({'success': True, 'message': 'Usuario actualizado exitosamente.'})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)}, status=500)

# --- VISTA PARA ELIMINAR UN USUARIO  ---
@require_POST
@permission_required('auth.delete_user')
def eliminar_usuario(request, user_id):
    try:
        user = get_object_or_404(User, pk=user_id)
        if user == request.user:
            return JsonResponse({'success': False, 'error': 'No puedes eliminar tu propia cuenta.'}, status=403)
        
        user.delete()
        return JsonResponse({'success': True, 'message': 'Usuario eliminado exitosamente.'})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


#######################################################################################################
@login_required
@require_POST 
def actualizar_perfil(request):
    try:
        
        data = json.loads(request.body)
        new_username = data.get('username', '').strip()
        new_email = data.get('email', '').strip()

        user = request.user

       
        if not new_username or not new_email:
            return JsonResponse({'success': False, 'error': 'El nombre de usuario y el correo no pueden estar vacíos.'}, status=400)

        
        if User.objects.filter(username=new_username).exclude(pk=user.pk).exists():
            return JsonResponse({'success': False, 'error': 'Ese nombre de usuario ya está en uso.'}, status=400)

        
        if User.objects.filter(email=new_email).exclude(pk=user.pk).exists():
            return JsonResponse({'success': False, 'error': 'Ese correo electrónico ya está registrado.'}, status=400)
            
        
        user.username = new_username
        user.email = new_email
        user.save()

        
        return JsonResponse({'success': True, 'message': '¡Tu perfil ha sido actualizado exitosamente!'})

    except Exception as e:
        
        return JsonResponse({'success': False, 'error': str(e)}, status=500)
    


############# esta sera la principal 
def home(request):
    return render(request, 'home.html')


def casa(request):
    if request.user.is_authenticated:
        return redirect('inicio')
    return render(request, 'casa.html')



def base(request):
    return render(request, 'base.html')



@login_required
def precioproductos(request):
    productos = Producto.objects.all().order_by('nombreproducto')
    
    context = {
        'productos': productos
    }
    
    return render(request, 'precioproductos.html', context)


########################################################################################################################
@login_required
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
        # ========================================================
        # ===== FIN DE LA LÓGICA PARA EL VENDEDOR =====
        # ========================================================



@login_required
def clientes(request):
    return render(request, 'clientes.html')





def login(request):
    
    if request.user.is_authenticated:
        return redirect('inicio')  

    
    if request.method == 'POST':
        
        username_from_form = request.POST.get('username')
        password_from_form = request.POST.get('password')

        
        user = authenticate(request, username=username_from_form, password=password_from_form)

       
        if user is not None:
            # login(request, user) 
            aut_login(request,user)
            
            return redirect('inicio')
        else:
            
            messages.error(request, 'Usuario o contraseña no válidos.')
            return redirect('login') 

    
    return render(request, 'registration/login.html')

@login_required
@require_POST
def cambiar_password(request):
    try:
        data = json.loads(request.body)
        current_password = data.get('current_password')
        new_password1 = data.get('new_password1')
        new_password2 = data.get('new_password2')
        user = request.user

        
        if not user.check_password(current_password):
            return JsonResponse({'success': False, 'error': 'La contraseña actual es incorrecta.'}, status=400)

       
        if not new_password1 or not new_password2:
            return JsonResponse({'success': False, 'error': 'Los campos de nueva contraseña no pueden estar vacíos.'}, status=400)
        
        if new_password1 != new_password2:
            return JsonResponse({'success': False, 'error': 'Las nuevas contraseñas no coinciden.'}, status=400)

      
        if len(new_password1) < 8:
            return JsonResponse({'success': False, 'error': 'La nueva contraseña debe tener al menos 8 caracteres.'}, status=400)

        user.set_password(new_password1)
        user.save()

      
        update_session_auth_hash(request, user)

        return JsonResponse({'success': True, 'message': '¡Contraseña actualizada exitosamente!'})

    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)}, status=500)
@login_required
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

    context = {
        'pagina_de_ventas': pagina_de_ventas
    }
    
    return render(request, 'historial_ventas.html', context)

# ===============================================
# VISTA PARA VENTAS
# ===============================================
@login_required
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





# ===============================================
# FUNCIÓN PRINCIPAL PARA GUARDAR VENTAS
# ===============================================


@require_POST
@login_required 
@transaction.atomic
def guardar_ventas(request):
    """
    Guardar venta, descontar del inventario y asociar al usuario logueado.
    """
    print("\n--- INICIANDO PROCESO DE GUARDAR VENTA ---")
    try:
       
        usuario_actual = request.user
        if not usuario_actual.is_authenticated:
            raise Exception("Usuario no autenticado.")

        data = json.loads(request.body)
        ventas_data = data.get('ventas', [])
        
        if not ventas_data:
            print(" ERROR: No hay datos de ventas en la petición.")
            return JsonResponse({'success': False, 'message': 'No hay ventas para guardar'})
        
        print(f" Recibidos {len(ventas_data)} productos para la venta por el usuario: {usuario_actual.username}")

        fecha_venta = timezone.datetime.fromisoformat(ventas_data[0]['fecha']).date()
        metodo_nombre = ventas_data[0]['metodo']
        metodo_mapping = {'efectivo': 1, 'debito': 2, 'credito': 3, 'transferencia': 4}
        idmetodo = metodo_mapping.get(metodo_nombre.lower(), 1)
        
        subtotal_neto = sum(Decimal(str(v['total'])) for v in ventas_data)
        monto_iva = subtotal_neto * Decimal('0.19')
        total_final = subtotal_neto + monto_iva
        
        with connection.cursor() as cursor:
            print("Creando registro principal en la tabla 'ventas'...")
            
            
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

            print(f" Venta principal creada con éxito: ID={idventas}, asociada al usuario ID={usuario_actual.id}")

            print("\n Iniciando bucle para guardar detalles y actualizar stock...")
            for i, venta_data in enumerate(ventas_data):
                print(f"  --- Procesando producto #{i+1} ---")
                producto_id = venta_data['productoId']
                cantidad_vendida = int(venta_data['cantidad'])
                print(f"  Producto ID: {producto_id}, Cantidad: {cantidad_vendida}")

                try:
                    inventario_item = Inventario.objects.select_for_update().get(producto_id=producto_id)
                    if inventario_item.stockactual < cantidad_vendida:
                        raise Exception(f"Stock insuficiente para {inventario_item.producto.nombreproducto}.")

                    Inventario.objects.filter(pk=inventario_item.pk).update(
                        stockactual=F('stockactual') - cantidad_vendida,
                        ultimaactualizacion=timezone.now()
                    )
                    print(f"   Stock actualizado para el producto ID: {producto_id}")
                except Inventario.DoesNotExist:
                    raise Exception(f"El producto ID {producto_id} no tiene registro de inventario.")

                producto = Producto.objects.get(pk=producto_id)
                precio_venta = Decimal(str(venta_data['precio']))
                
                print(f"   Insertando en 'detalleventa' para la venta ID: {idventas}")
                cursor.execute(
                    "INSERT INTO detalleventa (idventas, idproducto, cantidad, precioventa) VALUES (%s, %s, %s, %s)",
                    [idventas, producto.idproducto, cantidad_vendida, precio_venta]
                )
                print(f"   Detalle de venta para el producto '{producto.nombreproducto}' insertado.")
        
        print("\n--- PROCESO FINALIZADO CON ÉXITO ---")
        return JsonResponse({
            'success': True, 
            'message': 'Venta guardada y stock actualizado exitosamente.',
            'venta': { 'id': idventas, 'total': float(total_final) }
        })
            
    except Exception as e:
        print(f"ERROR CRÍTICO DURANTE LA TRANSACCIÓN: {str(e)} ")
        return JsonResponse({'success': False, 'message': f'Error: {str(e)}'}, status=500)
# ===============================================
# VISTA PARA LISTAR VENTAS RECIENTES
# ===============================================
@login_required
def ventas_recientes(request):
    """API para obtener las ventas más recientes usando SQL directo"""
    try:
        from django.db import connection
        
        with connection.cursor() as cursor:
            # Consulta SQL para obtener ventas con detalles
            cursor.execute("""
                SELECT 
                    v.idventas,
                    v.fechaventa,
                    v.idmetodo,
                    v.totalventa,
                    d.iddetalle,
                    d.cantidad,
                    d.precioventa,
                    d.subtotal,
                    p.nombreproducto,
                    p.sku
                FROM ventas v
                LEFT JOIN detalleventa d ON v.idventas = d.idventas
                LEFT JOIN productos p ON d.idproducto = p.idproducto
                ORDER BY v.fechaventa DESC, v.idventas DESC
                LIMIT 100lo
            """)
            
            rows = cursor.fetchall()
        
        # Agrupar resultados por venta
        ventas_dict = {}
        for row in rows:
            idventas, fechaventa, idmetodo, totalventa, iddetalle, cantidad, precioventa, subtotal, nombreproducto, sku = row
            
            if idventas not in ventas_dict:
                metodo_nombre = {1: 'Efectivo', 2: 'Débito', 3: 'Crédito', 4: 'Transferencia'}.get(idmetodo, 'Desconocido')
                
                ventas_dict[idventas] = {
                    'id': idventas,
                    'fecha': fechaventa.strftime('%d/%m/%Y'),
                    'metodo': metodo_nombre,
                    'total': float(totalventa),
                    'productos': []
                }
            
            if iddetalle:  
                ventas_dict[idventas]['productos'].append({
                    'producto': nombreproducto,
                    'sku': sku,
                    'cantidad': cantidad,
                    'precio': float(precioventa),
                    'subtotal': float(subtotal)
                })
        
       
        ventas_data = []
        for venta in ventas_dict.values():
            venta['productos_count'] = len(venta['productos'])
            ventas_data.append(venta)
        
        return JsonResponse({'success': True, 'ventas': ventas_data[:20]})  # Últimas 20
        
    except Exception as e:
        print(f"Error al obtener ventas: {e}")
        return JsonResponse({'success': False, 'error': str(e)})

# ===============================================
# VISTAS EXISTENTES PARA PRODUCTOS 
# ===============================================
@login_required
def productos(request):
    productos = (Producto.objects
                 .select_related('categoria', 'proveedor','inventario')
                 .all())
    categorias = Categoria.objects.all().order_by('nombrecategoria')
    proveedores = Proveedor.objects.all().order_by('nombreproveedor')
    return render(request, 'productos.html', {
        'productos': productos,
        'categorias': categorias,
        'proveedores': proveedores,
    })




# CÓDIGO CORREGIDO Y FINAL (para web/views.py)

@require_POST
@transaction.atomic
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
    










@require_POST
@transaction.atomic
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
    

    # API para listar ventas recientes
@login_required
def ventas_recientes(request):
    from django.db import connection
    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT v.idventas, v.fechaventa, v.idmetodo, v.totalventa
                FROM ventas v
                ORDER BY v.fechaventa DESC, v.idventas DESC
                LIMIT 4
            """)
            rows = cursor.fetchall()
        metodo_map = {1: 'Efectivo', 2: 'Débito', 3: 'Crédito', 4: 'Transferencia'}
        data = []
        for row in rows:
            idventas, fechaventa, idmetodo, totalventa = row
            data.append({
                'id': idventas,
                'fecha': fechaventa.strftime('%d/%m/%Y'),
                'metodo': metodo_map.get(idmetodo, 'Otro'),
                'total': float(totalventa)
            })
        return JsonResponse({'success': True, 'ventas': data})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})

# API para obtener detalle completo de una venta específica
@login_required


@login_required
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
    
# ==================================================================================================================================================================================
# CRUD PARA PROVEEDORES
# ====================================================================================================================================================================================

# pasos para la creacion
#1- modificar la vista de clientes para mostrar la lista de los proveedores 
@login_required
def clientes (request):

    proveedores = Proveedor.objects.all().order_by('nombreproveedor')
    context = {
        'proveedores' : proveedores
    }
    return render (request, 'clientes.html',context)

#esta parte del codigo lo que hace es que la vista busca todo los proveedores que estan en la base de datos y los envia a la plantilla de clientes.html, para que se muestren en una tabla

#2- una nueva vista para tener los datos de un proveedor (editar)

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

#3-Nueva vista para crear un proveedor (crear)

@require_POST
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

#### esta parte lo que hace es recibir los datos del formulario de agregar un proveedor y lo crea y lo registra en la base de datos.

#4- Vista para editar el proveedor.

@require_POST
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
## esto recibe los datos del formulario de editar proveedor y actualiza el registro correspondiente en la base de datos

#5- vista para eliminar proveedor.

@require_POST
def proveedor_eliminar(request,proveedor_id):

    try:
        proveedor=get_object_or_404(Proveedor,pk=proveedor_id)
        proveedor.delete()
        return JsonResponse({'success': True,'message':'Proveedor eliminado exitosamente'})
    except Exception as e:
        return JsonResponse({'success':False,'error':str(e)},status=400)
    

@login_required
def inventario(request):
    """
    Vista para mostrar el estado del inventario.
    """
    items_inventario = Inventario.objects.select_related('producto', 'producto__categoria').all().order_by('producto__nombreproducto')   
    context = {
        'items_inventario': items_inventario
    }
    return render(request, 'inventario.html', context)            


@require_POST
@transaction.atomic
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

#=========================================
#vista para reportes

def reportes (request):

    return render(request,'reportes.html')

# ===============================================
# VISTA PARA EL CHATBOT CON GEMINI 
# ===============================================
### con esto estamos dandole acceso a geminis de que pueda revisar las tablas de nuestra base de datos y pueda generar consultas en base a las preguntas que se le vaya haciendo :

DATABASE_SCHEMA = """
Eres un asistente de base de datos que convierte preguntas en lenguaje natural a consultas SQL para una base de datos PostgreSQL.
DEBES SEGUIR ESTAS REGLAS CRÍTICAS SIN EXCEPCIÓN:
1.  Tu única función es generar una consulta SQL válida.
2.  NO PUEDES escribir explicaciones, saludos, ni NADA que no sea el código SQL.
3.  REGLA DE ORO: Todos los identificadores (nombres de tablas y nombres de columnas) en esta base de datos están EN MINÚSCULAS. Debes generar el SQL usando SIEMPRE minúsculas y comillas dobles (ej: "productos", "idproducto").
4.  La fecha actual para consultas relativas (como 'ayer' o 'mes pasado') es: {current_date}.
5.  Si la pregunta no se puede responder con el esquema, responde únicamente con la palabra "INVIABLE".

### EJEMPLO DE USO ###
Pregunta del usuario: "dame el nombre y el stock de los 3 productos con menos inventario"
Tu respuesta SQL:
SELECT p."nombreproducto", i."stockactual" FROM "productos" AS p JOIN "inventario" AS i ON p."idproducto" = i."idproducto" ORDER BY i."stockactual" ASC LIMIT 3;
########################

### ESQUEMA DE BASE DE DATOS (TODO EN MINÚSCULAS) ###
Tabla: "proveedores"
Columnas: "idproveedor", "nombreproveedor", "contacto", "telefono", "email", "condicionespago"

Tabla: "categorias"
Columnas: "idcategoria", "nombrecategoria"

Tabla: "productos"
Columnas: "idproducto", "nombreproducto", "sku", "idcategoria", "preciounitario", "costounitario", "idproveedor", "puntoreposicion"

Tabla: "inventario"
Columnas: "idinventario", "idproducto", "stockactual", "puntoreposicion", "ultimaactualizacion"

Tabla: "metodos_pago"
Columnas: "idmetodo", "nombremetodo"

Tabla: "ventas"
Columnas: "idventas", "fechaventa", "idmetodo", "totalventa"

Tabla: "detalleventa"
Columnas: "iddetalle", "idventas", "idproducto", "cantidad", "precioventa", "subtotal"

Tabla: "predicciones"
Columnas: "idprediccion", "idproducto", "fecha", "ventasesperadas", "metodo", "fechageneracion"


Tabla: "resumen_predicciones"
Columnas: "idresumen", "idproducto", "periodo", "ventasesperadas", "stockrecomendado", "fechageneracion"
REGLA ESPECIAL IMPORTANTE: La columna "periodo" es un TEXTO (VARCHAR) con formato 'YYYY-MM' (ej: '2025-11'). Esta tabla NO contiene predicciones para meses calendario futuros (como '2025-12'). La columna "ventasesperadas" representa la demanda para los *próximos 30 días* a partir de la "fechageneracion". 
Para responder preguntas como "demanda del próximo mes" o "ganancia estimada", DEBES buscar el registro más reciente en esta tabla (ordenando por "fechageneracion" DESC) y usar el valor de "ventasesperadas" de ese registro.
EJEMPLO: Para "demanda de Coca-Cola", genera:
SELECT "ventasesperadas" FROM "resumen_predicciones" AS r JOIN "productos" AS p ON r."idproducto" = p."idproducto" WHERE p."nombreproducto" = 'Coca-Cola' ORDER BY r."fechageneracion" DESC LIMIT 1;

Tabla: "errores_modelo"
Columnas: "iderror", "idproducto", "fecha", "valorreal", "valorpredicho", "errorabsoluto","modelo"




### REGLAS ###
1. Tu respuesta DEBE ser únicamente el código SQL.
2. No incluyas explicaciones, saludos ni ningún texto que no sea SQL.
3. Utiliza los nombres de tablas y columnas exactamente como están escritos (entre comillas).
4. Si la pregunta no se puede responder con este esquema, devuelve la palabra "INVIABLE".
"""



def format_db_results(cursor, rows):
    """
    Función auxiliar para convertir resultados de BD en algo amigable para JSON,
    manejando objetos Decimal y AHORA TAMBIÉN date/datetime.
    """
    columns = [col[0] for col in cursor.description]
    results = []
    for row in rows:
        processed_row = {}
        for col, val in zip(columns, row):
            
            if isinstance(val, Decimal):
                processed_row[col] = float(val)
            

            elif isinstance(val, (date, datetime.datetime)):
                processed_row[col] = val.isoformat() 
        
            
            else:
                processed_row[col] = val
                
        results.append(processed_row)
    return results

# ===============================================
# VISTA PARA EL CHATBOT CON GEMINI (VERSIÓN 2.0)
# ===============================================

@require_POST
def chatbot_query(request):
    try:
        # 1. Configuración y recepción de la pregunta
        genai.configure(api_key=settings.GEMINI_API_KEY)
        model = genai.GenerativeModel('gemini-2.5-flash') 

        data = json.loads(request.body)
        user_question = data.get('question')

        if not user_question:
            return JsonResponse({'error': 'No se recibió ninguna pregunta.'}, status=400)

        # 2. Construir el Prompt para generar SQL
        today_str = timezone.now().date().strftime('%Y-%m-%d')
        prompt_for_sql = DATABASE_SCHEMA.format(current_date=today_str) + \
                         f"\n### PREGUNTA DEL USUARIO ###\n\"{user_question}\""

        # 3. aca se le pedira a Gemini que genere la consulta SQL el mismo
        sql_response = model.generate_content(prompt_for_sql)
        generated_sql = sql_response.text.strip().replace('```sql', '').replace('```', '')
        
        # 4. Validar y ejecutar el SQL generado
        if generated_sql == "INVIABLE":
            return JsonResponse({'answer': "Lo siento, no puedo responder esa pregunta con los datos que tengo."})

        # Medida de seguridad básica para evitar borrar datos importantes por parte del usuario
        if any(keyword in generated_sql.upper() for keyword in ['DELETE', 'UPDATE', 'INSERT', 'DROP', 'ALTER']):
            return JsonResponse({'error': 'Consulta no permitida.'}, status=400)

        print(f"Executing SQL: {generated_sql}") # Para depuración
        
        with connection.cursor() as cursor:
            cursor.execute(generated_sql)
            rows = cursor.fetchall()
            results = format_db_results(cursor, rows)

        # 5.Gemini interpretara los resultados
        prompt_for_summary = f"""
        Eres un asistente de negocios amigable. y simpatico usa palabras claves como "amigo", "Socio"
        Basado en la pregunta del usuario y los datos obtenidos de la base de datos, 
        genera una respuesta concisa y clara en lenguaje natural, el resultado en pesos chilenos y moneda chilenas y usa el divisor de miles una coma

        Pregunta Original: "{user_question}"
        Datos: {json.dumps(results, indent=2)}

        Respuesta:
        """
        
        final_response = model.generate_content(prompt_for_summary)
        
        return JsonResponse({'answer': final_response.text, 'data': results})

    except Exception as e:
        print(f"Error en el chatbot: {str(e)}")
        return JsonResponse({'error': f'Hubo un error al procesar tu solicitud: {str(e)}'}, status=500)
    
######################################################################
# ======================
# KPIs 
# ======================

@login_required
def kpi_ventas_mes_view(request):
    start, end_excl = _month_range_from_request(request)
    total_mes = (Venta.objects
                 .filter(fechaventa__gte=start, fechaventa__lt=end_excl)
                 .aggregate(total=Sum('totalventa'))['total'] or 0)
    return JsonResponse({
        'total_ventas_mes': float(total_mes),
        'objetivo_mes': 2000000
    })


@login_required
def kpi_nuevos_proveedores_view(request):
   
    total_proveedores = Proveedor.objects.count()
    return JsonResponse({'total_proveedores': total_proveedores})


@login_required
def kpi_total_productos_view(request):
    
    total_productos = Inventario.objects.count()
    return JsonResponse({'total_productos': total_productos})


@login_required
def kpi_numero_ventas_mes_view(request):
    start, end_excl = _month_range_from_request(request)
    numero_ventas = Venta.objects.filter(fechaventa__gte=start, fechaventa__lt=end_excl).count()
    return JsonResponse({'numero_ventas_mes': numero_ventas})


@login_required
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


# ======================
# Gráficos 
# ======================

@login_required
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


@login_required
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


@login_required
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


@login_required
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
####################################################################################

#inicio usuario

# --- Mi NUEVA VISTA: KPIs por MES ---
@login_required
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


# --- Mi NUEVA VISTA: Tabla de Ventas por MES (Corregida) ---
@login_required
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













@login_required
def inicio_usuario(request):
    return render(request, 'inicio_usuario.html', {
       
    })    



@require_POST
@login_required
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
    


def get_target_day(request):
    """ Función auxiliar para obtener la fecha del filtro ?dia=YYYY-MM-DD. """
    day_param = request.GET.get('dia', None)
    if day_param:
        target_day = parse_date(day_param)
        if target_day:
            return target_day
   
    return localtime(timezone.now()).date()

@login_required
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

@login_required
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


def get_target_day(request):
    """ Función auxiliar para obtener la fecha del filtro ?dia=YYYY-MM-DD. """
    day_param = request.GET.get('dia', None)
    if day_param:
        target_day = parse_date(day_param)
        if target_day:
            return target_day
   
    return localtime(timezone.now()).date()



@login_required
def api_admin_kpi_ventas_dia(request):
    """ (Admin) Calcula el total de ventas del día seleccionado. """
    target_day = get_target_day(request)
    total_dia = Venta.objects.filter(
        fechaventa=target_day
    ).aggregate(total=Sum('totalventa'))['total'] or 0
    return JsonResponse({'total_ventas_dia': float(total_dia)})

@login_required
def api_admin_kpi_numero_ventas_dia(request):
    """ (Admin) Calcula el número de ventas del día seleccionado. """
    target_day = get_target_day(request)
    numero_ventas = Venta.objects.filter(
        fechaventa=target_day
    ).count()
    return JsonResponse({'numero_ventas_dia': numero_ventas})

@login_required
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


######################################################################
# ==============================================================================================================================================
# PREDICCIONES
# ==============================================================================================================================================

@login_required
def predecir_demanda_producto(request, producto_id):
    """
    API endpoint para generar una predicción de demanda para un producto específico.
    Requiere el ID del producto.
    """
    if request.method != 'GET':
        return JsonResponse({'error': 'Solo se permiten solicitudes GET.'}, status=405)

    producto_obj = None 
    try:
        
        producto_obj = get_object_or_404(Producto, idproducto=producto_id)

        ventas_historicas = DetalleVenta.objects.filter(
            idproducto=producto_obj 
        ).values('idventas__fechaventa', 'cantidad').order_by('idventas__fechaventa')

        if not ventas_historicas:
            
            return JsonResponse({'error': f'No hay datos de ventas para el producto "{producto_obj.nombreproducto}".'}, status=404)

        # 2. Preparar los datos para Prophet
        df = pd.DataFrame(list(ventas_historicas))


        df = df.rename(columns={'idventas__fechaventa': 'ds', 'cantidad': 'y'})

      
        df['ds'] = pd.to_datetime(df['ds'])
        
        
        df = df.groupby('ds')['y'].sum().reset_index()

        

        
        if len(df) < 2:
           
           return JsonResponse({'error': f'No hay suficientes puntos de datos para generar una predicción de "{producto_obj.nombreproducto}" (mínimo 2 días de ventas).'}, status=400)
        
        num_dias_venta = len(df) # para contar cuántos días únicos de venta hay



        if num_dias_venta < 30:
            # Si hay pocos datos, desactivamos la estacionalidad (evita predicciones "locas")
            print(f"ADVERTENCIA: Pocos datos ({num_dias_venta} días). Desactivando estacionalidad.")
            modelo = Prophet(
                growth='flat',
                daily_seasonality=False,
                weekly_seasonality=False,
                yearly_seasonality=False
            )
        else:
            # Si hay suficientes datos, usamos el modelo completo
            modelo = Prophet(
                seasonality_mode='multiplicative',
                daily_seasonality=True,
                weekly_seasonality=True,
                yearly_seasonality=False
            )





        
        
        df['floor'] = 0
        modelo.fit(df)


        try:
            print(f"Iniciando validación cruzada para {producto_obj.nombreproducto}...")
            
        
            # initial='90 days' -> Usa los primeros 90 días de datos para entrenar.
            # period='30 days'  -> Hará una nueva predicción cada 30 días.
            # horizon='30 days' -> Predice los siguientes 30 días.
            # (Puedes ajustar 'initial' si tienes pocos datos, ej. '30 days')
            df_cv = cross_validation(modelo, initial='30 days', period='30 days', horizon='30 days', parallel="threads")

            #  métricas de rendimiento
            df_metrics = performance_metrics(df_cv)
            
            # Obtenemos el MAPE (la "nota") y lo convertimos a porcentaje
            mape_score = df_metrics['mape'].mean() * 100
            print(f"Validación terminada. MAPE: {mape_score:.2f}%")

    
            ErroresModelo.objects.create(
                idproducto=producto_obj,
                fecha=timezone.now().date(),
                modelo='Prophet (Cross-Val)',
            
                errorabsoluto=Decimal(mape_score), 
                valorreal=None,
                valorpredicho=None 
            )
        except Exception as e_cv:
            print(f"ADVERTENCIA: No se pudo ejecutar la validación cruzada para {producto_obj.nombreproducto}: {str(e_cv)}")
            pass 
        

        
        


        futuro = modelo.make_future_dataframe(periods=30, include_history=False)

        futuro['floor'] = 0 

        prediccion = modelo.predict(futuro)

        prediccion_dias = prediccion['yhat'].round(0).astype(int).tolist() 
        prediccion_total_mes = sum(prediccion_dias) 

        # --- LÓGICA PARA GUARDAR EN LA BASE DE DATOS ---
        
        Prediccion.objects.filter(
            idproducto=producto_obj,
            fecha__gte=timezone.now().date() 
        ).delete()

        # Guardar cada predicción diaria en la tabla predicciones
        for i, demanda in enumerate(prediccion_dias):
            fecha_prediccion = prediccion['ds'].iloc[i].date()
            if fecha_prediccion >= timezone.now().date(): 
                Prediccion.objects.create(
                    idproducto=producto_obj,
                    fecha=fecha_prediccion,
                    ventasesperadas=demanda,
                    metodo='Prophet', 
                    fechageneracion=timezone.now()
                )

   

        mes_anio_prediccion_str = prediccion['ds'].iloc[0].strftime('%Y-%m') 

        ResumenPredicciones.objects.update_or_create(
            idproducto=producto_obj,
            periodo=mes_anio_prediccion_str, 
            defaults={
                'ventasesperadas': prediccion_total_mes,
                'stockrecomendado': None, 
                                          
                'fechageneracion': timezone.now()
            }
        )
        # --- FIN LÓGICA DE GUARDADO ---

        respuesta = {
            'producto_id': producto_id,
            'nombre_producto': producto_obj.nombreproducto, 
            'prediccion_demanda_30_dias_detallada': prediccion_dias,
            'prediccion_demanda_30_dias_total': prediccion_total_mes,
            'mensaje': f'Predicción para {producto_obj.nombreproducto} generada y guardada con éxito.', 
            
            'labels': prediccion['ds'].dt.strftime('%Y-%m-%d').tolist(), 
            'yhat_values': prediccion['yhat'].round(2).tolist(), 
            'yhat_lower': prediccion['yhat_lower'].round(2).tolist(),
            'yhat_upper': prediccion['yhat_upper'].round(2).tolist(),
        }

        return JsonResponse(respuesta)
    

   
    except Exception as e:
    
        nombre_prod_error = producto_obj.nombreproducto if producto_obj else 'un producto desconocido'
    
    
        print(f"ERROR CRÍTICO en 'predecir_demanda_producto' para {nombre_prod_error}: {str(e)}")

        return JsonResponse({'error': f'Ocurrió un error al generar la predicción para {nombre_prod_error}: {str(e)}'}, status=500)


       
    




@login_required
def recomendar_stock_producto(request, producto_id):
    """
    API endpoint para obtener una recomendación de stock.
    (Versión final: Con Lead Time y el bug de lógica 'if' corregido)
    """
    if request.method != 'GET':
        return JsonResponse({'error': 'Solo se permiten solicitudes GET.'}, status=405)

    producto_obj = None 
    try:
        producto_obj = get_object_or_404(Producto, idproducto=producto_id)

        
        resumen_prediccion = ResumenPredicciones.objects.filter(
            idproducto=producto_obj
        ).order_by('-fechageneracion').first() 

        ventas_esperadas_mes = 0
        if resumen_prediccion:
            ventas_esperadas_mes = resumen_prediccion.ventasesperadas 

        inventario_obj = Inventario.objects.filter(
            producto=producto_obj
        ).first() 
        stock_actual = inventario_obj.stockactual if inventario_obj else 0 

        
        
        lead_time_dias = 7 
        if producto_obj.proveedor and producto_obj.proveedor.tiempo_entrega_dias:
            lead_time_dias = producto_obj.proveedor.tiempo_entrega_dias
        
        demanda_diaria_promedio = Decimal(ventas_esperadas_mes) / Decimal('30')
        demanda_durante_lead_time = demanda_diaria_promedio * Decimal(lead_time_dias)
        margen_seguridad_unidades = Decimal(ventas_esperadas_mes) * Decimal('0.10')
        
       
        punto_reorden_dinamico = int(demanda_durante_lead_time + margen_seguridad_unidades)

       
        stock_ideal = int(Decimal(ventas_esperadas_mes) + margen_seguridad_unidades)

       
        
        recomendacion_stock = {
            'necesidad_reponer': False,
            'cantidad_a_pedir': 0,
            'stock_recomendado_ideal': stock_ideal,
            'mensaje': f'No hay recomendaciones específicas para {producto_obj.nombreproducto}.'
        }


        if stock_actual < punto_reorden_dinamico or stock_actual < stock_ideal:
            recomendacion_stock['necesidad_reponer'] = True
            
            
            cantidad_a_pedir = stock_ideal - stock_actual
            if cantidad_a_pedir < 0: 
                cantidad_a_pedir = 0

            recomendacion_stock['cantidad_a_pedir'] = cantidad_a_pedir
            
            
            recomendacion_stock['mensaje'] = (
                f"¡Reponer! Tu stock actual es {stock_actual} uds. "
                f"Tu punto de reorden es {punto_reorden_dinamico} uds (basado en {lead_time_dias} días de entrega). "
                f"Se recomienda pedir {cantidad_a_pedir} unidades para alcanzar el stock ideal de {stock_ideal}."
            )
        else:
            
            recomendacion_stock['mensaje'] = (
                f"Stock OK. Tu nivel de {stock_actual} uds. está sobre "
                f"el punto de reorden de {punto_reorden_dinamico} uds."
            )

       
        if resumen_prediccion:
            resumen_prediccion.stockrecomendado = recomendacion_stock['stock_recomendado_ideal']
            resumen_prediccion.save()

        respuesta = {
            'producto_id': producto_id,
            'nombre_producto': producto_obj.nombreproducto,
            'stock_actual': stock_actual,
            

            'punto_reposicion': punto_reorden_dinamico,
            
            'ventas_esperadas_mes': int(ventas_esperadas_mes),
            'recomendacion': recomendacion_stock,
        }

        return JsonResponse(respuesta)

    except Producto.DoesNotExist:
        return JsonResponse({'error': f'Producto con ID {producto_id} no encontrado.'}, status=404)
    except Exception as e:
        nombre_prod_error = producto_obj.nombreproducto if producto_obj else 'un producto desconocido'
        print(f"Error en recomendar_stock_producto para {nombre_prod_error}: {e}") 
        return JsonResponse({'error': f'Ocurrió un error al generar la recomendación de stock para {nombre_prod_error}: {str(e)}'}, status=500)
    
#Logica para el correo#


def enviar_contacto(request):
    if request.method == "POST":
        try:
            data = json.loads(request.body)
            nombre = data.get('nombre', 'Anónimo')
            correo_cliente = data.get('correo', '')
            mensaje = data.get('mensaje', '')

            if not mensaje:
                return JsonResponse({'success': False, 'message': 'El mensaje está vacío.'})

            # Usa EMAIL_HOST_USER o DEFAULT_FROM_EMAIL
            email_host = os.getenv('EMAIL_HOST_USER') or settings.DEFAULT_FROM_EMAIL

            # ---------- CORREO 1: ADMIN ----------
            asunto_admin = f"Nuevo contacto web: {nombre}"
            cuerpo_admin = (
                f"Hola Admin, tienes un nuevo mensaje:\n\n"
                f"Cliente: {nombre}\n"
                f"Correo: {correo_cliente}\n\n"
                f"Mensaje:\n{mensaje}\n"
            )

            email_admin = EmailMessage(
                subject=asunto_admin,
                body=cuerpo_admin,
                from_email=email_host,
                to=[email_host],
            )
            email_admin.content_subtype = "plain"
            email_admin.encoding = 'utf-8'
            email_admin.send(fail_silently=False)

            if correo_cliente:
                asunto_cliente = "Hemos recibido tu mensaje - Clickbot"
                cuerpo_cliente = (
                    f"Hola {nombre},\n\n"
                    "Gracias por escribirnos. Hemos recibido tu consulta correctamente.\n"
                    "Nuestro equipo revisará tu mensaje y te responderá a la brevedad posible.\n\n"
                    "Atentamente,\n"
                    "El equipo de Clickbot\n"
                    "https://clickbot.store\n"
                )

                email_cli = EmailMessage(
                    subject=asunto_cliente,
                    body=cuerpo_cliente,
                    from_email=email_host,
                    to=[correo_cliente],
                )
                email_cli.content_subtype = "plain"
                email_admin.encoding = 'utf-8' 
                email_cli.send(fail_silently=True)

            return JsonResponse({'success': True, 'message': '¡Enviado correctamente!'})

        except Exception as e:
            print(f"Error al enviar contacto: {e}")
            return JsonResponse({'success': False, 'message': 'Error al enviar.'})

    return JsonResponse({'success': False, 'message': 'Método no permitido'})
