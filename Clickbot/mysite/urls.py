from web import views
from django.contrib import admin
from django.urls import path,include

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/',include("api.urls")),
    path('web/',include("web.urls")),
    path('', include('web.urls') ),
    path('', views.inicio, name='home'),
    path('accounts/', include('django.contrib.auth.urls')),
]
