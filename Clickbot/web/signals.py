# Clickbot/web/signals.py

from django.db.models.signals import post_save
from django.dispatch import receiver
from .models import Producto, Inventario

@receiver(post_save, sender=Producto)
def create_inventory_for_new_product(sender, instance, created, **kwargs):
    """
    Esta función se ejecuta cada vez que se guarda un objeto Producto.
    Si el producto es nuevo (created=True), crea su registro de inventario.
    """
    if created:
        Inventario.objects.create(producto=instance, stockactual=0)
        print(f"✅ Registro de inventario creado para el nuevo producto: {instance.nombreproducto}")