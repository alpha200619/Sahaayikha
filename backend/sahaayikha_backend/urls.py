from django.contrib import admin
from django.http import JsonResponse
from django.urls import path, include

def health_check(request):
    return JsonResponse({"status": "ok", "project": "Sahaayikha API"})

urlpatterns = [
    path('', health_check, name='health-check'),
    path('admin/', admin.site.urls),
    path('api/auth/', include('users.urls')),
    path('api/', include('community.urls')),
]