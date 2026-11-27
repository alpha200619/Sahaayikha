from django.contrib.auth.models import AbstractUser
from django.db import models

class User(AbstractUser):
    ROLE_CHOICES = (
        ('resident', 'Resident'),
        ('helper', 'Helper / Volunteer'),
        ('ngo', 'NGO / Organization'),
        ('admin', 'Admin'),
    )

    email = models.EmailField(unique=True)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='resident')
    location = models.CharField(max_length=120, blank=True, help_text="Approximate area only")
    phone = models.CharField(max_length=20, blank=True)
    availability = models.CharField(max_length=100, blank=True, default='Flexible')
    rating = models.FloatField(default=0.0)
    completed_help_count = models.PositiveIntegerField(default=0)

    def __str__(self):
        return f"{self.username} ({self.role})"