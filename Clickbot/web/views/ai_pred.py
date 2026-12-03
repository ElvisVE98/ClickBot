from django.views.decorators.csrf import csrf_exempt
# web/views/ai_pred.py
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


@csrf_exempt
def chatbot_query(request):
    try:
        data = json.loads(request.body)
        user_question = data.get('question')

        if not user_question:
            return JsonResponse({'error': 'No se recibió ninguna pregunta.'}, status=400)

        # Usar el servicio para generar la consulta SQL
        generated_sql = gemini_service.generar_sql_de_pregunta(user_question)
        
        # Validar y ejecutar el SQL generado
        if generated_sql == "INVIABLE":
            return JsonResponse({'answer': "Lo siento, no puedo responder esa pregunta con los datos que tengo."})

        # Medida de seguridad básica para evitar borrar datos importantes por parte del usuario
        if any(keyword in generated_sql.upper() for keyword in ['DELETE', 'UPDATE', 'INSERT', 'DROP', 'ALTER']):
            return JsonResponse({'error': 'Consulta no permitida.'}, status=400)

        logger.info(f"Executing SQL: {generated_sql}") # Para depuración
        
        with connection.cursor() as cursor:
            cursor.execute(generated_sql)
            rows = cursor.fetchall()
            results = format_db_results(cursor, rows)

        # Usar el servicio para interpretar los resultados y generar respuesta
        final_answer = gemini_service.generar_respuesta_chatbot(user_question, results)
        
        return JsonResponse({'answer': final_answer, 'data': results})

    except Exception as e:
        logger.error(f"Error en el chatbot: {str(e)}")
        return JsonResponse({'error': f'Hubo un error al procesar tu solicitud: {str(e)}'}, status=500)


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

        # 2. Llamar al servicio Prophet para procesamiento y predicción
        try:
            prediccion, mape_score = prophet_service.predecir_demanda(list(ventas_historicas))
        except ValueError as val_err:
            return JsonResponse({'error': str(val_err)}, status=400)

        # Registrar error MAPE en base de datos si existe
        if mape_score is not None:
            ErroresModelo.objects.create(
                idproducto=producto_obj,
                fecha=timezone.now().date(),
                modelo='Prophet (Cross-Val)',
                errorabsoluto=Decimal(mape_score), 
                valorreal=None,
                valorpredicho=None 
            )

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
        logger.error(f"ERROR CRÍTICO en 'predecir_demanda_producto' para {nombre_prod_error}: {str(e)}")
        return JsonResponse({'error': f'Ocurrió un error al generar la predicción para {nombre_prod_error}: {str(e)}'}, status=500)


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
        logger.error(f"Error en recomendar_stock_producto para {nombre_prod_error}: {e}") 
        return JsonResponse({'error': f'Ocurrió un error al generar la recomendación de stock para {nombre_prod_error}: {str(e)}'}, status=500)

