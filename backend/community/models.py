from django.conf import settings
from django.db import models
from django.utils import timezone

CATEGORY_CHOICES = [
    ('Food Support', 'Food Support'),
    ('Education Support', 'Education Support'),
    ('Medical Support', 'Medical Support'),
    ('Clothing', 'Clothing'),
    ('Transport', 'Transport'),
    ('Skill Sharing', 'Skill Sharing'),
    ('General', 'General'),
]

URGENCY_CHOICES = [
    ('Low', 'Low'),
    ('Medium', 'Medium'),
    ('High', 'High'),
]

NEED_STATUS_CHOICES = [
    ('open', 'Open'),
    ('matched', 'Matched'),
    ('fulfilled', 'Fulfilled'),
]

RESOURCE_STATUS_CHOICES = [
    ('available', 'Available'),
    ('reserved', 'Reserved'),
    ('fulfilled', 'Fulfilled'),
    ('delivered', 'Delivered'),
]

MATCH_STATUS_CHOICES = [
    ('pending', 'Pending'),
    ('accepted', 'Accepted'),
    ('completed', 'Completed'),
    ('rejected', 'Rejected'),
]

DELIVERY_STAGE_CHOICES = [
    ('awaiting_pickup', 'Awaiting Pickup'),
    ('in_transit', 'In Transit'),
    ('out_for_handover', 'Out for Handover'),
    ('delivered', 'Delivered'),
]


class Need(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='needs',
    )
    title = models.CharField(max_length=200)
    description = models.TextField()
    category = models.CharField(max_length=64, choices=CATEGORY_CHOICES, default='General')
    urgency = models.CharField(max_length=16, choices=URGENCY_CHOICES, default='Medium')
    location = models.CharField(max_length=120)
    status = models.CharField(max_length=20, choices=NEED_STATUS_CHOICES, default='open')
    escalated_to_ngo = models.BooleanField(default=False)
    escalated_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def escalate_to_ngo(self):
        if not self.escalated_to_ngo:
            self.escalated_to_ngo = True
            self.escalated_at = timezone.now()
            self.save(update_fields=['escalated_to_ngo', 'escalated_at'])

    def __str__(self):
        return f"{self.title} ({self.status})"


class Resource(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='resources',
    )
    title = models.CharField(max_length=200)
    description = models.TextField()
    category = models.CharField(max_length=64, choices=CATEGORY_CHOICES, default='General')
    quantity = models.CharField(max_length=64, default='1')
    location = models.CharField(max_length=120)
    status = models.CharField(max_length=20, choices=RESOURCE_STATUS_CHOICES, default='available')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.title} ({self.status})"


class Match(models.Model):
    need = models.ForeignKey(
        Need,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='matches',
    )
    resource = models.ForeignKey(
        Resource,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='matches',
    )
    helper = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='matches',
    )
    status = models.CharField(max_length=20, choices=MATCH_STATUS_CHOICES, default='pending')
    delivery_stage = models.CharField(
        max_length=32,
        choices=DELIVERY_STAGE_CHOICES,
        default='awaiting_pickup',
    )
    handover_note = models.CharField(max_length=255, blank=True, default='')
    handover_updated_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def set_delivery_stage(self, stage, note=None):
        self.delivery_stage = stage
        if note is not None:
            self.handover_note = note
        self.handover_updated_at = timezone.now()
        if stage == 'delivered':
            self.status = 'completed'
            if self.need and self.need.status != 'fulfilled':
                self.need.status = 'fulfilled'
                self.need.save(update_fields=['status'])
            if self.resource and self.resource.status not in {'fulfilled', 'delivered'}:
                self.resource.status = 'delivered'
                self.resource.save(update_fields=['status'])
        self.save()

    def __str__(self):
        target = self.need.title if self.need else (self.resource.title if self.resource else f"Match #{self.pk}")
        return f"{target} - {self.status}"


class MatchMessage(models.Model):
    match = models.ForeignKey(
        Match,
        on_delete=models.CASCADE,
        related_name='messages',
    )
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='match_messages',
    )
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Message #{self.pk} on Match #{self.match_id}"


class MatchRating(models.Model):
    match = models.ForeignKey(
        Match,
        on_delete=models.CASCADE,
        related_name='ratings',
    )
    rater = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='given_ratings',
    )
    rated_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='received_ratings',
    )
    stars = models.PositiveSmallIntegerField()
    feedback = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('match', 'rater')

    def __str__(self):
        return f"{self.stars}/5 for {self.rated_user}"