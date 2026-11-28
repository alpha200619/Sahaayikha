from django.db import models
from django.conf import settings

CATEGORY_CHOICES = (
    ('Food Support', 'Food Support'),
    ('Education Support', 'Education Support'),
    ('Medical Support', 'Medical Support'),
    ('Clothing', 'Clothing'),
    ('Transport', 'Transport'),
    ('Skill Sharing', 'Skill Sharing'),
)

URGENCY_CHOICES = (
    ('Low', 'Low'),
    ('Medium', 'Medium'),
    ('High', 'High'),
)

class Need(models.Model):
    STATUS_CHOICES = (
        ('open', 'Open'),
        ('matched', 'Matched'),
        ('completed', 'Completed'),
    )

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='needs')
    title = models.CharField(max_length=150)
    description = models.TextField()
    category = models.CharField(max_length=50, choices=CATEGORY_CHOICES, default='Food Support')
    urgency = models.CharField(max_length=20, choices=URGENCY_CHOICES, default='Medium')
    location = models.CharField(max_length=120)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='open')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.title} ({self.category} - {self.urgency})"

class Resource(models.Model):
    STATUS_CHOICES = (
        ('available', 'Available'),
        ('reserved', 'Reserved'),
        ('fulfilled', 'Fulfilled'),
    )

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='resources')
    title = models.CharField(max_length=150)
    description = models.TextField()
    category = models.CharField(max_length=50, choices=CATEGORY_CHOICES, default='Food Support')
    quantity = models.CharField(max_length=80, blank=True, default='1')
    availability = models.CharField(max_length=100, default='Available today')
    location = models.CharField(max_length=120)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='available')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.title} ({self.category} - {self.location})"

class Match(models.Model):
    STATUS_CHOICES = (
        ('pending', 'Pending'),
        ('accepted', 'Accepted'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
    )

    need = models.ForeignKey(Need, on_delete=models.CASCADE, related_name='matches', null=True, blank=True)
    resource = models.ForeignKey(Resource, on_delete=models.CASCADE, related_name='matches', null=True, blank=True)
    helper = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='helped_matches')
    message = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        target = self.need.title if self.need else (self.resource.title if self.resource else "Item")
        return f"Match: {self.helper.username} -> {target} ({self.status})"