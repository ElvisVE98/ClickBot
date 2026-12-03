from django.views.decorators.csrf import csrf_exempt
# web/views/auth.py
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




@csrf_exempt
@csrf_exempt
def salir(request):
    logout(request)
    if _wants_json(request):
        return JsonResponse({'success': True, 'message': 'Sesión cerrada correctamente.'})
    return redirect('/')  


@csrf_exempt
def configuracion(request):
   
    is_admin = request.user.is_superuser or request.user.groups.filter(name='Administradores').exists()

    all_users = []
    
    if is_admin:
        all_users = User.objects.all().order_by('username')
    
    roles = Group.objects.all()

    if _wants_json(request):
        users_data = []
        for u in all_users:
            group = u.groups.first()
            users_data.append({
                'id': u.id,
                'username': u.username,
                'email': u.email,
                'first_name': u.first_name,
                'last_name': u.last_name,
                'rol': group.name if group else 'Ninguno',
                'rol_id': group.id if group else None,
            })
        roles_data = [{'id': r.id, 'name': r.name} for r in roles]
        return JsonResponse({
            'users': users_data,
            'roles': roles_data,
            'is_admin': is_admin,
            'current_user': {
                'id': request.user.id,
                'username': request.user.username,
                'email': request.user.email,
                'is_admin': is_admin
            }
        })

    context = {
        'users': all_users,
        'roles': roles,
        'is_admin': is_admin, 
    }
    return render(request, 'configuracion.html', context)


@csrf_exempt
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


@csrf_exempt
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


@csrf_exempt
def eliminar_usuario(request, user_id):
    try:
        user = get_object_or_404(User, pk=user_id)
        if user == request.user:
            return JsonResponse({'success': False, 'error': 'No puedes eliminar tu propia cuenta.'}, status=403)
        
        user.delete()
        return JsonResponse({'success': True, 'message': 'Usuario eliminado exitosamente.'})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


@csrf_exempt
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


@csrf_exempt
def login(request):
    if request.user.is_authenticated:
        if _wants_json(request):
            return JsonResponse({
                'success': True,
                'user': {
                    'username': request.user.username,
                    'email': request.user.email,
                }
            })
        return redirect('inicio')  

    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            username_from_form = data.get('username')
            password_from_form = data.get('password')
        except (json.JSONDecodeError, TypeError, AttributeError):
            username_from_form = request.POST.get('username')
            password_from_form = request.POST.get('password')

        user = authenticate(request, username=username_from_form, password=password_from_form)

        if user is not None:
            aut_login(request, user)
            if _wants_json(request):
                return JsonResponse({
                    'success': True,
                    'user': {
                        'id': user.id,
                        'username': user.username,
                        'email': user.email,
                        'is_superuser': user.is_superuser
                    }
                })
            return redirect('inicio')
        else:
            if _wants_json(request):
                return JsonResponse({'success': False, 'error': 'Usuario o contraseña no válidos.'}, status=400)
            messages.error(request, 'Usuario o contraseña no válidos.')
            return redirect('login') 

    return render(request, 'registration/login.html')


@csrf_exempt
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

