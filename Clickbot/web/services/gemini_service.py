import os
import json
import google.generativeai as genai
from django.conf import settings
from django.utils import timezone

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

def _get_model():
    genai.configure(api_key=settings.GEMINI_API_KEY)
    return genai.GenerativeModel('gemini-2.5-flash')

def generar_sql_de_pregunta(user_question: str) -> str:
    """
    Usa Gemini para convertir una pregunta en lenguaje natural a una consulta SQL
    según el esquema de base de datos definido.
    """
    model = _get_model()
    today_str = timezone.now().date().strftime('%Y-%m-%d')
    prompt_for_sql = DATABASE_SCHEMA.format(current_date=today_str) + \
                     f"\n### PREGUNTA DEL USUARIO ###\n\"{user_question}\""
                     
    response = model.generate_content(prompt_for_sql)
    return response.text.strip().replace('```sql', '').replace('```', '')

def generar_respuesta_chatbot(user_question: str, db_results: list) -> str:
    """
    Toma los resultados obtenidos de la base de datos y la pregunta original,
    y genera una respuesta amigable para el usuario usando Gemini.
    """
    model = _get_model()
    prompt_for_summary = f"""
    Eres un asistente de negocios amigable. y simpatico usa palabras claves como "amigo", "Socio"
    Basado en la pregunta del usuario y los datos obtenidos de la base de datos, 
    genera una respuesta concisa y clara en lenguaje natural, el resultado en pesos chilenos y moneda chilenas y usa el divisor de miles una coma

    Pregunta Original: "{user_question}"
    Datos: {json.dumps(db_results, indent=2)}

    Respuesta:
    """
    response = model.generate_content(prompt_for_summary)
    return response.text
