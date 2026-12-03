

from django.urls import path
from . import views

urlpatterns = [
    # -------- URLs principales --------
    path('', views.casa, name='casa'),
    path('home/', views.home, name='home'),
    path('inicio/', views.inicio, name='inicio'),
    path('productos/', views.productos, name='productos'),
    path('clientes/', views.clientes, name='clientes'),
    path('venta/', views.venta, name='venta'),
    path('precioproductos/', views.precioproductos, name='precioproductos'),
    path('configuracion/', views.configuracion, name='configuracion'),
    path('historial_ventas/', views.historial_ventas, name='historial_ventas'),
    path('inventario/', views.inventario, name='inventario'),
    path('api/inventario/ajustar_stock/<int:inventario_id>/', views.ajustar_stock, name='ajustar_stock'),
    path('reportes/',views.reportes, name='reportes'),
    path('base/',views.base, name='base'),
    path('inicio_usuario/',views.inicio_usuario, name='inicio_usuario'),
    path('api/enviar-contacto/', views.enviar_contacto, name='enviar_contacto'),
    # -------- URLs para CRUD Proveedores/clientes --------
    path('proveedores/<int:proveedor_id>/json/', views.proveedor_detalle_json, name='proveedor_detalle_json'), ## Url para obtener los datos del proveedor
    path('proveedores/crear/', views.proveedor_crear, name='proveedor_crear'), ##URL para crear el proveedor
    path('proveedores/editar/<int:proveedor_id>/', views.proveedor_editar, name='proveedor_editar'), ##url para editar proveedor existente 
    path('proveedores/eliminar/<int:proveedor_id>/', views.proveedor_eliminar, name='proveedor_eliminar'), ##Url para eliminar poveedor

    
    # -------- URLs para CRUD Usuarios y perfil --------
    path('api/perfil/actualizar/', views.actualizar_perfil, name='actualizar_perfil'),
    path('api/perfil/cambiar-password/', views.cambiar_password, name='cambiar_password'),
    path('api/usuarios/crear/', views.crear_usuario, name='crear_usuario'),
    path('api/usuarios/<int:user_id>/detalles/', views.detalle_usuario, name='detalle_usuario'),
    path('api/usuarios/<int:user_id>/editar/', views.editar_usuario, name='editar_usuario'),
    path('api/usuarios/<int:user_id>/eliminar/', views.eliminar_usuario, name='eliminar_usuario'),
    # -------- URLs para CRUD productos --------
    path('productos/crear/', views.producto_crear, name='productos_crear'),
    path('productos/editar/<int:producto_id>/', views.producto_editar, name='producto_editar'),
    
    # -------- APIs opcionales para ventas --------
   
    path('api/ventas/guardar/', views.guardar_ventas, name='guardar_ventas'),
    path('api/ventas/recientes/', views.ventas_recientes_resumen, name='ventas_recientes_resumen'),
    path('api/ventas/recientes/detalle/', views.ventas_recientes_detalle, name='ventas_recientes_detalle'),
    path('api/ventas/detalle/<int:venta_id>/', views.venta_detalle, name='venta_detalle'),

    path('chatbot_query/', views.chatbot_query,name='chatbot_query'),

    #-----login ------
    path('login/', views.login,name='login'),
    path('salir/',views.salir,name="salir"),
    
    # Gráficos y kpis
    path('api/dashboard/grafico_ventas_meses/', views.grafico_ventas_ultimos_meses_view, name='api_grafico_ventas_meses'),
    path('api/dashboard/grafico_top_productos/', views.grafico_top_productos_view, name='api_grafico_top_productos'),
    path('api/dashboard/grafico_ventas_categoria/', views.grafico_ventas_categoria_view, name='api_grafico_ventas_categoria'),
    path('api/dashboard/grafico_compras_proveedor/', views.grafico_compras_proveedor_view, name='api_grafico_compras_proveedor'),
    path('api/dashboard/kpi_numero_ventas_mes/', views.kpi_numero_ventas_mes_view, name='api_kpi_numero_ventas_mes'),
    path('api/dashboard/kpi_top_producto_mes/', views.kpi_top_producto_mes_view, name='api_kpi_top_producto_mes'),
    path('api/dashboard/kpi_ventas_mes/', views.kpi_ventas_mes_view, name='api_kpi_ventas_mes'),
    path('api/dashboard/kpi_nuevos_proveedores/', views.kpi_nuevos_proveedores_view, name='api_kpi_nuevos_proveedores'),
    path('api/dashboard/kpi_total_productos/', views.kpi_total_productos_view, name='api_kpi_total_productos'),
    path('api/usuario/kpis_dia/', views.api_kpis_dia_usuario_view, name='api_kpis_dia_usuario'),
    path('api/usuario/ventas_dia/', views.api_ventas_dia_usuario_view, name='api_ventas_dia_usuario'),
    path('api/usuario/kpis_mes/', views.api_usuario_kpis_mes, name='api_usuario_kpis_mes'),
    path('api/usuario/ventas_mes/', views.api_usuario_ventas_mes, name='api_usuario_ventas_mes'),
    path('api/admin/kpi_ventas_dia/', views.api_admin_kpi_ventas_dia, name='api_admin_kpi_ventas_dia'),
    path('api/admin/kpi_numero_ventas_dia/', views.api_admin_kpi_numero_ventas_dia, name='api_admin_kpi_numero_ventas_dia'),
    path('api/admin/kpi_top_producto_dia/', views.api_admin_kpi_top_producto_dia, name='api_admin_kpi_top_producto_dia'),


    # predicciones
    path('api/predict/product/<int:producto_id>/', views.predecir_demanda_producto, name='api_predict_product'),
    path('api/recomendacion-stock/<int:producto_id>/', views.recomendar_stock_producto, name='api_recomendar_stock_producto'),

]






