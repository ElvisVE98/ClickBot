from django.urls import path
from .import views
from .views import  health # ⬅️ minúsculas


urlpatterns = [
    path("", views.api_home, name="api_home"),
    path("sheets/push/ventas/", views.push_ventas, name="push_ventas"),
    path("sheets/push/productos/", views.push_productos, name="push_productos"),
    path("sheets/push/proveedores/", views.push_proveedores),  # ← nuevo
    path('sheets/delete/producto/', views.delete_producto, name='delete_producto'),


    path("health/", health, name="health"),

]