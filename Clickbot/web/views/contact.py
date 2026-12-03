# web/views/contact.py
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




from django.views.decorators.csrf import csrf_exempt

@csrf_exempt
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
                email_cli.encoding = 'utf-8' 
                email_cli.send(fail_silently=True)

            return JsonResponse({'success': True, 'message': '¡Enviado correctamente!'})

        except Exception as e:
            logger.error(f"Error al enviar contacto: {e}")
            return JsonResponse({'success': False, 'message': 'Error al enviar.'})

    return JsonResponse({'success': False, 'message': 'Método no permitido'})

