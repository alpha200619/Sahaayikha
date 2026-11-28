from django.contrib import admin
from .models import Need, Resource, Match

@admin.register(Need)
class NeedAdmin(admin.ModelAdmin):
    list_display = ('title', 'user', 'category', 'urgency', 'location', 'status', 'created_at')
    list_filter = ('category', 'urgency', 'status')

@admin.register(Resource)
class ResourceAdmin(admin.ModelAdmin):
    list_display = ('title', 'user', 'category', 'quantity', 'location', 'status', 'created_at')
    list_filter = ('category', 'status')

@admin.register(Match)
class MatchAdmin(admin.ModelAdmin):
    list_display = ('id', 'helper', 'need', 'resource', 'status', 'created_at')
    list_filter = ('status',)