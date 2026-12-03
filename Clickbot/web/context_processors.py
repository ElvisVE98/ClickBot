# web/context_processors.py
from django.db.models import F
from web.models import Inventario   # 👈 IMPORT ABSOLUTO


def low_stock_context(request):
    items = (
        Inventario.objects
        .select_related('producto', 'producto__categoria')
    )

    low_stock_items = items.filter(
        stockactual__lte=F('producto__puntoreposicion')
    )

    return {
        'hay_stock_bajo_global': low_stock_items.exists(),
        'low_stock_items_global': low_stock_items,
    }
