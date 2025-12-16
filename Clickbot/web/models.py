from django.db import models
from django.utils import timezone
from decimal import Decimal
from django.contrib.auth.models import User

class Categoria(models.Model):
    idcategoria = models.AutoField(primary_key=True)
    nombrecategoria = models.CharField(max_length=100)
    class Meta:
        managed = False
        db_table = 'categorias'
    def __str__(self):
        return self.nombrecategoria
    


class Proveedor(models.Model):
    idproveedor = models.AutoField(primary_key=True)
    nombreproveedor = models.CharField(max_length=150)
    contacto = models.CharField(max_length=150, blank=True, null=True)
    telefono = models.CharField(max_length=20, blank=True, null=True)
    email = models.EmailField(max_length=254, blank=True, null=True)
    condicionespago = models.CharField(max_length=100, blank=True, null=True)


    tiempo_entrega_dias = models.IntegerField(default=7) # Por defecto, 7 días
    class Meta:
        managed = False
        db_table = 'proveedores'
    def __str__(self):
        return self.nombreproveedor
    



class Producto(models.Model):
    idproducto = models.AutoField(primary_key=True)
    nombreproducto = models.CharField(max_length=200)
    sku = models.CharField(max_length=50, unique=True)
    categoria = models.ForeignKey(Categoria, on_delete=models.DO_NOTHING, db_column='idcategoria', to_field='idcategoria')
    preciounitario = models.DecimalField(max_digits=10, decimal_places=2)
    costounitario = models.DecimalField(max_digits=10, decimal_places=2)
    proveedor = models.ForeignKey(Proveedor, on_delete=models.DO_NOTHING, db_column='idproveedor', to_field='idproveedor')
    puntoreposicion = models.IntegerField()
    class Meta:
        managed = False
        db_table = 'productos'
    def __str__(self):
        return self.nombreproducto
    

class Inventario(models.Model):
    idinventario = models.AutoField(primary_key=True, db_column='idinventario')
    producto = models.OneToOneField(
        Producto,
        on_delete=models.CASCADE,
        db_column='idproducto' 
    )
    stockactual = models.IntegerField(default=0, db_column='stockactual')   
    ultimaactualizacion = models.DateTimeField(auto_now=True, db_column='ultimaactualizacion')
    class Meta:
        managed = False  
        db_table = 'inventario'
    def __str__(self):
        return f"Stock de {self.producto.nombreproducto}: {self.stockactual}"


# ===============================================
# MODELOS DE VENTAS 
# ===============================================

class Venta(models.Model):
    usuario = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    """Modelo que coincide exactamente con tu tabla 'ventas' en Supabase"""


    METODO_CHOICES = [
        (1, 'Efectivo'),
        (2, 'Débito'),
        (3, 'Crédito'),
        (4, 'Transferencia'),
    ]

    idventas = models.AutoField(primary_key=True)
    fechaventa = models.DateField()
    
   
    idmetodo = models.IntegerField(choices=METODO_CHOICES) 
    
    totalventa = models.DecimalField(max_digits=10, decimal_places=2)
    
    class Meta:
        managed = False
        db_table = 'ventas'
        ordering = ['-fechaventa']
    
    def __str__(self):
        return f"Venta {self.idventas} - ${self.totalventa}"
    
    @property
    def fecha_formateada(self):
        return self.fechaventa.strftime('%d/%m/%Y')

class DetalleVenta(models.Model):

    iddetalle = models.AutoField(primary_key=True)
    idventas = models.ForeignKey(Venta, on_delete=models.CASCADE, db_column='idventas', to_field='idventas', related_name='detalles')
    idproducto = models.ForeignKey(Producto, on_delete=models.PROTECT, db_column='idproducto', to_field='idproducto')
    cantidad = models.IntegerField()
    precioventa = models.DecimalField(max_digits=10, decimal_places=2)
    subtotal = models.DecimalField(max_digits=10, decimal_places=2)
    class Meta:
        managed = False
        db_table = 'detalleventa'
    def __str__(self):
        return f"Detalle {self.iddetalle} - {self.idproducto.nombreproducto} x{self.cantidad}"


class MetodoPago(models.Model):
    idmetodo = models.AutoField(primary_key=True)
    nombre = models.CharField(max_length=50)
    class Meta:
        managed = True
        db_table = 'metodos_pago'
    def __str__(self):
        return self.nombre

def get_metodo_pago_nombre(idmetodo):
    metodos = {1: 'Efectivo', 2: 'Débito', 3: 'Crédito', 4: 'Transferencia'}
    return metodos.get(idmetodo, 'Desconocido')

def get_metodo_pago_id(nombre):
    metodos = {'efectivo': 1, 'debito': 2, 'credito': 3, 'transferencia': 4}
    return metodos.get(nombre.lower(), 1)


# ===============================================
# MODELO PARA LA TABLA DE INVENTARIO
# ===============================================

class Inventario(models.Model):
    idinventario = models.AutoField(primary_key=True, db_column='idinventario')
    producto = models.OneToOneField(
        Producto,
        on_delete=models.CASCADE,
        db_column='idproducto',
        related_name='inventario'
    )
    stockactual = models.IntegerField(default=0, db_column='stockactual')

    ultimaactualizacion = models.DateTimeField(db_column='ultimaactualizacion')

    class Meta:
        managed = False  
        db_table = 'inventario'

    def __str__(self):
        return f"Stock de {self.producto.nombreproducto}: {self.stockactual}"
    

class MetaVendedor(models.Model):
    vendedor = models.ForeignKey(User, on_delete=models.CASCADE, related_name='metas')
    mes = models.DateField() 
    meta_monto = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    meta_cantidad_ventas = models.PositiveIntegerField(default=0)

    class Meta:
       
        unique_together = ('vendedor', 'mes')

    def __str__(self):
        return f"Meta de {self.vendedor.username} para {self.mes.strftime('%B %Y')}"
    
# --- Modelos para Predicciones ---

class Prediccion(models.Model):
    idprediccion = models.AutoField(primary_key=True)
    idproducto = models.ForeignKey(Producto, on_delete=models.CASCADE, db_column='idproducto')
    fecha = models.DateField(db_column='fecha') 
    ventasesperadas = models.DecimalField(max_digits=10, decimal_places=2, db_column='ventasesperadas')
    metodo = models.CharField(max_length=50, db_column='metodo') 
    fechageneracion = models.DateTimeField(default=timezone.now, db_column='fechageneracion')

    class Meta:
        managed = False 
        db_table = 'predicciones' 

    def __str__(self):
        return f"Predicción {self.idprediccion} para {self.idproducto.nombreproducto} el {self.fecha}"


class ResumenPredicciones(models.Model):
    idresumen = models.AutoField(primary_key=True)
    idproducto = models.ForeignKey(Producto, on_delete=models.CASCADE, db_column='idproducto')
    periodo = models.CharField(max_length=20, db_column='periodo') 
    ventasesperadas = models.DecimalField(max_digits=10, decimal_places=2, db_column='ventasesperadas')
    stockrecomendado = models.IntegerField(null=True, blank=True, db_column='stockrecomendado') 
    fechageneracion = models.DateTimeField(default=timezone.now, db_column='fechageneracion')

    class Meta:
        managed = False
        db_table = 'resumen_predicciones'

    def __str__(self):
        return f"Resumen {self.idresumen} para {self.idproducto.nombreproducto} en {self.periodo}"


class ErroresModelo(models.Model):
    iderror = models.AutoField(primary_key=True)
    idproducto = models.ForeignKey(Producto, on_delete=models.CASCADE, null=True, blank=True, db_column='idproducto') 
    fecha = models.DateField(db_column='fecha', null=True, blank=True)
    valorreal = models.DecimalField(max_digits=10, decimal_places=2, db_column='valorreal', null=True, blank=True)
    valorpredicho = models.DecimalField(max_digits=10, decimal_places=2, db_column='valorpredicho', null=True, blank=True)
    errorabsoluto = models.DecimalField(max_digits=10, decimal_places=2, db_column='errorabsoluto', null=True, blank=True)
    modelo = models.CharField(max_length=50, db_column='modelo', null=True, blank=True)

    class Meta:
        managed = False
        db_table = 'errores_modelo'

    def __str__(self):
        return f"Error {self.iderror} del modelo {self.modelo} en {self.fecha or 'N/A'}"