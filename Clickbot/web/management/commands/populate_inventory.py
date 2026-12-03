# Clickbot/web/management/commands/populate_inventory.py

from django.core.management.base import BaseCommand
from web.models import Producto, Inventario

class Command(BaseCommand):
    help = 'Crea registros de inventario para productos existentes que no lo tengan.'

    def handle(self, *args, **options):
        productos_sin_inventario = Producto.objects.filter(inventario__isnull=True)
        count = 0
        for producto in productos_sin_inventario:
            Inventario.objects.create(producto=producto, stockactual=0)
            count += 1
            self.stdout.write(self.style.SUCCESS(f'Creado registro de inventario para: {producto.nombreproducto}'))
        
        self.stdout.write(self.style.SUCCESS(f'¡Proceso completado! Se crearon {count} nuevos registros de inventario.'))


        ###python manage.py populate_inventory" "con ese comando se pobla las tablas de inventario automaticamente"