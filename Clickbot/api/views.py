# api/views.py
import os
import json
import re
from datetime import datetime, timedelta
from decimal import Decimal
from collections import defaultdict
import unicodedata
from django.http import JsonResponse, HttpResponseBadRequest, HttpResponseForbidden
from django.views.decorators.csrf import csrf_exempt
from django.db import transaction, connection
import unicodedata

# ──────────────────────────────────────────────────────────────────────────────
# Seguridad
# ──────────────────────────────────────────────────────────────────────────────
TOKEN = os.getenv("SHEETS_WEBHOOK_TOKEN", "")

# Mapea el texto del método de pago a su id en BD
METODO_MAP = {
    "efectivo": 1,
    "debito":   2,
    "credito":  3,
}

def _auth_ok(request) -> bool:
    return request.headers.get("Authorization", "") == f"Bearer {TOKEN}"

# ──────────────────────────────────────────────────────────────────────────────
# Parse helpers
# ──────────────────────────────────────────────────────────────────────────────
def _to_date(s):
    s = (s or "").strip()
    # Nuevo formato a agregar
    if "T" in s and s.endswith("Z"):
        s = s.split("T")[0]

    for fmt in ("%d/%m/%Y", "%Y-%m-%d", "%d-%m-%Y"):
        try:
            return datetime.strptime(s, fmt).date()
        except Exception:
            pass
    # serial de Sheets
    try:
        base = datetime(1899, 12, 30)
        return (base + timedelta(days=float(s))).date()
    except Exception:
        return None

def _to_int(v):
    try:
        return int(str(v).strip())
    except Exception:
        return None

def _to_dec(v):
    if v is None or v == "":
        return None
    s = str(v).replace(".", "").replace(",", ".")
    try:
        return Decimal(s)
    except Exception:
        return None

def _norm_metodo(txt):
    t = (txt or "").strip().lower()
    t = (t.replace("é","e").replace("á","a").replace("í","i")
           .replace("ó","o").replace("ú","u"))
    if "deb" in t:  t = "debito"
    if "cred" in t: t = "credito"
    return t

# ──────────────────────────────────────────────────────────────────────────────
# Lookups
# ──────────────────────────────────────────────────────────────────────────────
def lookup_idproducto(cur, sku: str):
    if not sku:
        return None
    # Ajusta si tu tabla/columna es distinta
    try:
        cur.execute("SELECT idproducto FROM public.productos WHERE sku = %s LIMIT 1", [sku])
        row = cur.fetchone()
        return row[0] if row else None
    except Exception:
        return None

# ──────────────────────────────────────────────────────────────────────────────
# Vistas
# ──────────────────────────────────────────────────────────────────────────────
def api_home(request):
    return JsonResponse({"ok": True, "app": "api", "endpoints": ["/api/health/", "/api/sheets/push/ventas/"]})

def health(request):
    return JsonResponse({"ok": True})

@csrf_exempt
@transaction.atomic
def push_ventas(request):
    if not _auth_ok(request):
        return HttpResponseForbidden("Invalid token")
    if request.method != "POST":
        return HttpResponseBadRequest("Use POST")

    try:
        body = json.loads(request.body.decode("utf-8"))
    except Exception:
        return HttpResponseBadRequest("Invalid JSON")

    if (body.get("sheet_name") or "").strip().lower() != "ventas":
        return HttpResponseBadRequest("Solo se acepta la hoja 'Ventas'")

    headers = body.get("headers") or []
    rows    = body.get("rows") or []
    mode    = (body.get("mode") or "append").lower()

    # Índices por nombre de encabezado (case-insensitive)
    def h(name):
        name = name.strip().lower()
        for i, x in enumerate(headers):
            if (x or "").strip().lower() == name:
                return i
        return None

    i_fecha  = h("fechaventa")
    i_sku    = h("sku")
    i_cant   = h("cantidad")
    i_precio = h("precioventa")
    i_metodo = h("metodo de pago")
    i_total  = h("totalventa")
    i_idtemp = h("idventatemp")

    required = (i_fecha, i_sku, i_cant, i_precio, i_metodo, i_total, i_idtemp)
    if any(ix is None for ix in required):
        return HttpResponseBadRequest(
            "Encabezados esperados: FechaVenta, SKU, Cantidad, PrecioVenta, Metodo de Pago, TotalVenta, idventatemp"
        )

    ventas_table = "public.ventas"
    det_table    = "public.detalleventa"

    inserted_ventas  = 0
    inserted_detalle = 0

    # Agrupar filas por idventatemp
    ventas_dict = defaultdict(list)
    for r in rows:
        if not any(r):
            continue
        idtemp = (r[i_idtemp] or "").strip()
        if not idtemp:
            continue
        ventas_dict[idtemp].append(r)

    with connection.cursor() as cur:
        if mode == "replace":
            cur.execute(f"DELETE FROM {det_table};")
            cur.execute(f"DELETE FROM {ventas_table};")
        # Procesar cada venta (grupo)
        for idtemp, filas in ventas_dict.items():
            # 🔹 Filtrar filas que tengan al menos SKU, cantidad y precio
            filas = [
                r for r in filas
                if (r[i_sku] and _to_int(r[i_cant]) and _to_dec(r[i_precio]))
            ]
            if not filas:
                continue  # nada válido en este grupo → lo saltamos

            primera    = filas[0]
            fechaventa = _to_date(primera[i_fecha])
            metodo_txt = _norm_metodo(primera[i_metodo])
            idmetodo   = METODO_MAP.get(metodo_txt)

            if not (fechaventa and idmetodo):
                # si falta fecha o método de pago → no inserta la venta
                continue

            # 🔹 Calcular total como suma de subtotales válidos
            total = Decimal("0")
            detalles = []
            for r in filas:
                sku    = (r[i_sku] or "").strip()
                cant   = _to_int(r[i_cant]) or 0
                precio = _to_dec(r[i_precio]) or Decimal("0")

                if not (sku and cant and precio):
                    continue

                subtotal = precio * Decimal(cant)
                total += subtotal
                detalles.append((sku, cant, precio))

            if not detalles:
                continue  # sin detalles válidos → saltar venta

            # 1) Insertar la venta
            cur.execute(
                f"""
                INSERT INTO {ventas_table} (fechaventa, idmetodo, totalventa)
                VALUES (%s, %s, %s)
                RETURNING idventas
                """,
                [fechaventa, idmetodo, total],
            )
            idventas = cur.fetchone()[0]
            inserted_ventas += 1

            # 2) Insertar cada detalle
            for sku, cant, precio in detalles:
                idproducto = lookup_idproducto(cur, sku)
                if not idproducto:
                    continue

                cur.execute(
                    f"""
                    INSERT INTO {det_table} (idventas, idproducto, cantidad, precioventa)
                    VALUES (%s, %s, %s, %s)
                    """,
                    [idventas, idproducto, cant, precio],
                )
                inserted_detalle += 1

        print("HEADERS:", headers)
        print("ROWS:", rows)

    return JsonResponse(
        {"ok": True, "ventas_inserted": inserted_ventas, "detalle_inserted": inserted_detalle, "mode": mode}
    )


#Productos
#─────────────────────────────────────────────────────────────────────────────

def _norm_header(s: str) -> str:
    s = (s or "").strip()
    s = re.sub(r"\(.*?\)", "", s)  # quita "( ... )"
    s = unicodedata.normalize("NFD", s)
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    s = " ".join(s.lower().split())
    return s

def _hindex(headers, name):
    target = _norm_header(name)
    H = [_norm_header(h) for h in headers]
    try:
        return H.index(target)
    except ValueError:
        target2 = target.replace(" ", "")
        H2 = [h.replace(" ", "") for h in H]
        try:
            return H2.index(target2)
        except ValueError:
            return None

def _norm_text(s: str) -> str:
    s = (s or "").strip()
    s = unicodedata.normalize("NFD", s)
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    return s

# --- Introspección: encuentra el "campo nombre" en una tabla dada
def _find_name_col(cur, table: str, candidates=None, schema: str = "public") -> str | None:
    if candidates is None:
        candidates = [
            # opciones típicas
            "nombre", "nombrecategoria", "categoria",
            "descripcion", "detalle", "razonsocial",
            "nombreproveedor", "proveedor", "empresa", "titulo",
        ]
    cur.execute("""
        SELECT column_name, data_type
        FROM information_schema.columns
        WHERE table_schema=%s AND table_name=%s
    """, [schema, table])
    rows = cur.fetchall()
    cols = [r[0] for r in rows]
    types = {r[0]: r[1] for r in rows}

    # 1) preferir candidatos conocidos si existen
    for c in candidates:
        if c in cols:
            return c
        if c.lower() in [x.lower() for x in cols]:
            # devuelve con casing real
            for x in cols:
                if x.lower() == c.lower():
                    return x

    # 2) si no hay match, elegir la primera columna tipo texto/varchar razonable
    for c in cols:
        t = types[c].lower()
        if t in ("text", "character varying", "varchar", "citext"):
            if c not in ("estado", "sku"):
                return c
    return None

# --- Lookups usando la columna detectada
def lookup_idcategoria(cur, nombre_txt: str):
    if not nombre_txt:
        return None
    name_col = _find_name_col(cur, "categorias",
                              candidates=["nombre", "nombrecategoria", "categoria", "descripcion"])
    if not name_col:
        return None
    cur.execute(
        f"SELECT idcategoria FROM public.categorias WHERE LOWER({name_col})=LOWER(%s) LIMIT 1",
        [nombre_txt],
    )
    row = cur.fetchone()
    return row[0] if row else None

def lookup_idproveedor(cur, nombre_txt: str):
    if not nombre_txt:
        return None
    name_col = _find_name_col(cur, "proveedores",
                              candidates=["nombre", "nombreproveedor", "razonsocial", "empresa", "proveedor"])
    if not name_col:
        return None
    cur.execute(
        f"SELECT idproveedor FROM public.proveedores WHERE LOWER({name_col})=LOWER(%s) LIMIT 1",
        [nombre_txt],
    )
    row = cur.fetchone()
    return row[0] if row else None

def ensure_default_proveedor(cur, nombre_defecto="GENÉRICO"):
    name_col = _find_name_col(cur, "proveedores",
                              candidates=["nombre", "nombreproveedor", "razonsocial", "empresa", "proveedor"])
    if not name_col:
        # último recurso: intenta insertar en 'nombre'
        name_col = "nombre"
    cur.execute(
        f"SELECT idproveedor FROM public.proveedores WHERE LOWER({name_col})=LOWER(%s) LIMIT 1",
        [nombre_defecto],
    )
    row = cur.fetchone()
    if row:
        return row[0]
    try:
        cur.execute(
            f"INSERT INTO public.proveedores ({name_col}) VALUES (%s) RETURNING idproveedor",
            [nombre_defecto],
        )
        return cur.fetchone()[0]
    except Exception:
        # si falla por columna distinta, no podemos crear
        return None

def get_or_create_proveedor(cur, nombre_txt: str):
    if not nombre_txt:
        return None
    name_col = _find_name_col(cur, "proveedores",
                              candidates=["nombre", "nombreproveedor", "razonsocial", "empresa", "proveedor"])
    if not name_col:
        return None
    cur.execute(
        f"SELECT idproveedor FROM public.proveedores WHERE LOWER({name_col})=LOWER(%s) LIMIT 1",
        [nombre_txt],
    )
    row = cur.fetchone()
    if row:
        return row[0]
    # Crear proveedor con la columna detectada
    cur.execute(
        f"INSERT INTO public.proveedores ({name_col}) VALUES (%s) RETURNING idproveedor",
        [nombre_txt],
    )
    return cur.fetchone()[0]

# --- Vista principal: UPSERT manual (UPDATE→INSERT), adaptativa a columnas
@csrf_exempt
def push_productos(request):
    # Auth / método
    if not _auth_ok(request):
        return HttpResponseForbidden("Invalid token")
    if request.method != "POST":
        return HttpResponseBadRequest("Use POST")

    # JSON
    try:
        body = json.loads(request.body.decode("utf-8"))
    except Exception:
        return HttpResponseBadRequest("Invalid JSON")

    if _norm_header(body.get("sheet_name")) != _norm_header("Productos"):
        return HttpResponseBadRequest("Solo se acepta la hoja 'Productos'")

    headers = body.get("headers") or []
    rows    = body.get("rows") or []
    mode    = (body.get("mode") or "append").lower()

    # Índices tolerantes
    i_nombre = _hindex(headers, "nombre de producto")
    i_sku    = _hindex(headers, "sku")
    i_cat    = _hindex(headers, "categoria")
    i_pu     = _hindex(headers, "precio unitario")  or _hindex(headers, "preciounitario")
    i_cu     = _hindex(headers, "costo unitario")   or _hindex(headers, "costounitario")
    i_prov_t = _hindex(headers, "proveedor")  # texto “Proveedor”
    i_pr     = _hindex(headers, "punto reposicion") or _hindex(headers, "puntoreposicion")
    i_estado = _hindex(headers, "estado")

    if any(ix is None for ix in (i_nombre, i_sku)):
        return HttpResponseBadRequest("Encabezados mínimos: Nombre de Producto, SKU")

    inserted, updated, errors = 0, 0, []

    # Diagnóstico + columnas existentes
    with connection.cursor() as cur:
        if mode == "replace":
            try:
                cur.execute("DELETE FROM public.productos;")
            except Exception as e:
                errors.append({"sku": None, "error": f"replace_failed: {str(e)[:200]}"})

        cur.execute("SELECT current_database(), current_schema()")
        db_name, db_schema = cur.fetchone()
        cur.execute("SELECT COUNT(*) FROM public.productos;")
        before_count = cur.fetchone()[0]

        cur.execute("""
          SELECT column_name, is_nullable
          FROM information_schema.columns
          WHERE table_schema='public' AND table_name='productos'
        """)
        cols = {r[0]: r[1] for r in cur.fetchall()}

    has_proveedor_text = ('proveedor' in cols)                     # columna texto opcional
    idprov_nullable    = (cols.get('idproveedor', 'YES') == 'YES') # si NO NULL -> False
    has_estado_col     = ('estado' in cols)
    has_pr_col         = ('puntoreposicion' in cols)

    # Procesar filas (sin transacción global; si algo falla, rollback y continuar)
    for r in rows:
        if not any(r):
            continue
        try:
            nombre = (r[i_nombre] or "").strip()
            sku_raw = (r[i_sku] or "").strip()
            if not (nombre and sku_raw):
                continue
            sku = sku_raw.upper()

            cat_txt  = (r[i_cat] or "").strip() if i_cat is not None else ""
            prov_txt = (r[i_prov_t] or "").strip() if i_prov_t is not None else ""
            pu       = _to_dec(r[i_pu]) if i_pu is not None else None
            cu       = _to_dec(r[i_cu]) if i_cu is not None else None
            pr       = _to_int(r[i_pr]) if i_pr is not None else None
            estado   = (r[i_estado] or "").strip() if i_estado is not None else None

            with connection.cursor() as cur1:
                idcat = lookup_idcategoria(cur1, cat_txt) if cat_txt else None

                # Resolver idproveedor (NOT NULL-safe)
                idprov = None
                if prov_txt:
                    idprov = get_or_create_proveedor(cur1, prov_txt)
                elif not idprov_nullable:
                    idprov = ensure_default_proveedor(cur1, "GENÉRICO")

                # 1) UPDATE primero (upsert manual)
                if has_proveedor_text and has_estado_col and has_pr_col:
                    cur1.execute(
                        """
                        UPDATE public.productos
                           SET nombreproducto=%s,
                               idcategoria=COALESCE(%s,idcategoria),
                               preciounitario=COALESCE(%s,preciounitario),
                               costounitario=COALESCE(%s,costounitario),
                               idproveedor=COALESCE(%s,idproveedor),
                               puntoreposicion=COALESCE(%s,puntoreposicion),
                               estado=COALESCE(%s,estado),
                               proveedor=COALESCE(%s,proveedor)
                         WHERE sku=%s
                     RETURNING idproducto
                        """,
                        [nombre, idcat, pu, cu, idprov, pr, estado, (prov_txt or None), sku],
                    )
                else:
                    # arma dinámico según columnas presentes
                    sets = [
                        "nombreproducto=%s",
                        "idcategoria=COALESCE(%s,idcategoria)",
                        "preciounitario=COALESCE(%s,preciounitario)",
                        "costounitario=COALESCE(%s,costounitario)",
                        "idproveedor=COALESCE(%s,idproveedor)",
                    ]
                    params = [nombre, idcat, pu, cu, idprov]
                    if has_pr_col:
                        sets.append("puntoreposicion=COALESCE(%s,puntoreposicion)")
                        params.append(pr)
                    if has_estado_col:
                        sets.append("estado=COALESCE(%s,estado)")
                        params.append(estado)
                    if has_proveedor_text:
                        sets.append("proveedor=COALESCE(%s,proveedor)")
                        params.append(prov_txt or None)
                    sql_upd = f"UPDATE public.productos SET {', '.join(sets)} WHERE sku=%s RETURNING idproducto"
                    params.append(sku)
                    cur1.execute(sql_upd, params)

                row_upd = cur1.fetchone()
                if row_upd:
                    updated += 1
                    continue

                # 2) INSERT si no existía
                cols_ins = ["nombreproducto","sku","idcategoria","preciounitario","costounitario","idproveedor"]
                vals     = [nombre, sku, idcat, pu, cu, idprov]
                if has_pr_col:
                    cols_ins.append("puntoreposicion"); vals.append(pr)
                if has_estado_col:
                    cols_ins.append("estado");           vals.append(estado)
                if has_proveedor_text:
                    cols_ins.append("proveedor");        vals.append(prov_txt or None)

                placeholders = ",".join(["%s"] * len(vals))
                sql_ins = f"INSERT INTO public.productos ({', '.join(cols_ins)}) VALUES ({placeholders})"
                cur1.execute(sql_ins, vals)
                inserted += 1

        except Exception as e:
            # limpia estado de conexión y registra error por fila
            try:
                connection.rollback()
            except Exception:
                pass
            errors.append({"sku": (r[i_sku] if i_sku is not None else None), "error": str(e)[:300]})

    # conteo final y respuesta
    with connection.cursor() as cur3:
        cur3.execute("SELECT COUNT(*) FROM public.productos;")
        after_count = cur3.fetchone()[0]

    return JsonResponse({
        "ok": len(errors) == 0,
        "summary": {"inserted": inserted, "updated": updated, "errored": len(errors)},
        "errors": errors[:100],
        "diagnostics": {"db": db_name, "schema": db_schema, "count_before": before_count, "count_after": after_count}
    })
#Proveedores
@csrf_exempt
def push_proveedores(request):
    # === Helpers LOCALES (blindados contra versiones previas) ===
    import re, unicodedata, json
    from django.http import JsonResponse, HttpResponseBadRequest, HttpResponseForbidden
    from django.db import connection

    def norm_header_local(s: str) -> str:
        s = (s or "")
        s = re.sub(r"\(.*?\)", "", s)                  # quita "(...)"
        s = s.replace("\u00A0", " ")                   # NBSP -> espacio normal
        s = re.sub(r"[\u200B-\u200D\uFEFF]", "", s)   # zero width chars
        s = unicodedata.normalize("NFD", s)
        s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")  # sin acentos
        s = re.sub(r"\s+", "", s)                     # sin espacios
        s = re.sub(r"[^a-zA-Z0-9]", "", s)            # solo alfanum
        return s.lower()

    def hindex_local(headers, candidates):
        # candidates puede ser str o lista de str
        H = [norm_header_local(h) for h in headers]
        if isinstance(candidates, str):
            candidates = [candidates]
        for cand in candidates:
            t = norm_header_local(cand)
            if t in H:
                return H.index(t)
        return None
    # ============================================================

    # Seguridad / método
    import os
    if request.headers.get("Authorization", "") != f"Bearer {os.getenv('SHEETS_WEBHOOK_TOKEN','')}":
        return HttpResponseForbidden("Invalid token")
    if request.method != "POST":
        return HttpResponseBadRequest("Use POST")

    # JSON
    try:
        body = json.loads(request.body.decode("utf-8"))
    except Exception:
        return HttpResponseBadRequest("Invalid JSON")

    if norm_header_local(body.get("sheet_name")) != norm_header_local("Proveedores"):
        return HttpResponseBadRequest("Solo se acepta la hoja 'Proveedores'")

    headers = body.get("headers") or []
    rows    = body.get("rows") or []
    mode    = (body.get("mode") or "append").lower()

    # Índices (múltiples alias por si acaso)
    i_nombre = hindex_local(headers, ["NombreProveedor","Nombre Proveedor","Proveedor","Razon Social","Razón Social","Empresa"])
    i_contacto = hindex_local(headers, ["Contacto","Persona Contacto","Persona de Contacto"])
    i_tel      = hindex_local(headers, ["Telefono","Teléfono"])
    i_email    = hindex_local(headers, ["Email","Correo","Correo Electronico","Correo Electrónico"])
    i_cond     = hindex_local(headers, ["CondicionesPago","Condiciones de Pago","Plazo","Plazo de Pago"])
    i_dir      = hindex_local(headers, ["Direccion","Dirección"])

    if i_nombre is None:
        return JsonResponse({
            "error": "Encabezado mínimo: NombreProveedor",
            "headers_recibidos": headers,
            "headers_normalizados": [norm_header_local(h) for h in headers]
        }, status=400)

    inserted, updated, errors = 0, 0, []

    with connection.cursor() as cur:
        if mode == "replace":
            try:
                cur.execute("DELETE FROM public.proveedores;")
            except Exception as e:
                errors.append({"prov": None, "error": f"replace_failed: {str(e)[:200]}"})

        for r in rows:
            if not any(r):
                continue
            try:
                nombre = (r[i_nombre] or "").strip()
                if not nombre:
                    continue

                contacto = (r[i_contacto] or "").strip() if i_contacto is not None else None
                tel      = (r[i_tel]      or "").strip() if i_tel      is not None else None
                email    = (r[i_email]    or "").strip() if i_email    is not None else None
                cond     = (r[i_cond]     or "").strip() if i_cond     is not None else None
                direc    = (r[i_dir]      or "").strip() if i_dir      is not None else None

                # UPDATE por nombreproveedor (case-insensitive)
                cur.execute(
                    """
                    UPDATE public.proveedores
                       SET nombreproveedor=%s,
                           contacto=COALESCE(%s,contacto),
                           telefono=COALESCE(%s,telefono),
                           email=COALESCE(%s,email),
                           condicionespago=COALESCE(%s,condicionespago),
                           direccion=COALESCE(%s,direccion)
                     WHERE LOWER(nombreproveedor)=LOWER(%s)
                 RETURNING idproveedor
                    """,
                    [nombre, contacto, tel, email, cond, direc, nombre],
                )
                row_upd = cur.fetchone()
                if row_upd:
                    updated += 1
                    continue

                # INSERT si no existía
                cur.execute(
                    """
                    INSERT INTO public.proveedores
                        (nombreproveedor, contacto, telefono, email, condicionespago, direccion)
                    VALUES (%s,%s,%s,%s,%s,%s)
                    """,
                    [nombre, contacto, tel, email, cond, direc],
                )
                inserted += 1

            except Exception as e:
                try: 
                    from django.db import connection as conn
                    conn.rollback()
                except Exception:
                    pass
                errors.append({"prov": nombre, "error": str(e)[:300]})

    return JsonResponse({
        "ok": len(errors) == 0,
        "summary": {"inserted": inserted, "updated": updated, "errored": len(errors)},
        "errors": errors[:100]
    })


@csrf_exempt
def delete_producto(request):
    if not _auth_ok(request):
        return HttpResponseForbidden("Invalid token")
    if request.method != "POST":
        return HttpResponseBadRequest("Use POST")
    
    try:
        body = json.loads(request.body.decode("utf-8"))
    except Exception:
        return HttpResponseBadRequest("Invalid JSON")
    
    sku = (body.get("sku") or "").strip().upper()
    if not sku:
        return HttpResponseBadRequest("SKU vacío")
    
    with connection.cursor() as cur:
        try:
            # Primero buscar el ID del producto
            cur.execute("SELECT idproducto FROM public.productos WHERE sku=%s", [sku])
            row = cur.fetchone()
            if not row:
                return JsonResponse({"ok": False, "error": "Producto no encontrado"})
            
            idproducto = row[0]
            
            # Verificar si tiene ventas asociadas
            cur.execute("SELECT COUNT(*) FROM public.detalleventa WHERE idproducto=%s", [idproducto])
            count = cur.fetchone()[0]
            
            if count > 0:
                # Opción 1: No permitir eliminar
                return JsonResponse({
                    "ok": False, 
                    "error": f"No se puede eliminar. El producto tiene {count} ventas asociadas."
                })
                
                # Opción 2: Eliminar en cascada (descomenta si quieres esto)
                # cur.execute("DELETE FROM public.detalleventa WHERE idproducto=%s", [idproducto])
            
            # Eliminar el producto
            cur.execute("DELETE FROM public.productos WHERE sku=%s", [sku])
            return JsonResponse({"ok": True, "deleted": sku})
            
        except Exception as e:
            return JsonResponse({"ok": False, "error": str(e)})


@csrf_exempt
def inactivar_producto(request):
    if not _auth_ok(request):
        return HttpResponseForbidden("Invalid token")
    if request.method != "POST":
        return HttpResponseBadRequest("Use POST")
    
    try:
        body = json.loads(request.body.decode("utf-8"))
    except Exception:
        return HttpResponseBadRequest("Invalid JSON")
    
    sku = (body.get("sku") or "").strip().upper()
    if not sku:
        return JsonResponse({"ok": False, "error": "SKU vacío"})
    
    with connection.cursor() as cur:
        try:
            # Verificar si existe
            cur.execute("SELECT idproducto FROM public.productos WHERE sku=%s", [sku])
            if not cur.fetchone():
                return JsonResponse({"ok": False, "error": "Producto no encontrado"})
            
            # Marcar como inactivo
            cur.execute("UPDATE public.productos SET estado='Inactivo' WHERE sku=%s", [sku])
            return JsonResponse({"ok": True, "action": "inactivated", "sku": sku})
            
        except Exception as e:
            return JsonResponse({"ok": False, "error": str(e)})
        
#############################################################################


