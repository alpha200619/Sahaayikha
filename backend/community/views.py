import os
import pickle
from django.conf import settings
from django.contrib.auth import get_user_model
from django.db.models import Avg, Count, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status as drf_status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Need, Resource, Match, MatchMessage, MatchRating
from .serializers import (
    NeedSerializer,
    ResourceSerializer,
    MatchSerializer,
    MatchMessageSerializer,
    MatchRatingSerializer,
)

User = get_user_model()

ALLOWED_DELIVERY_STAGES = {
    'awaiting_pickup',
    'in_transit',
    'out_for_handover',
    'delivered',
}

AREA_ALIASES = {
    'chaganassery': 'changanassery',
    'changanacherry': 'changanassery',
}

_ML_MODEL = None


def _normalize_area(raw_loc):
    cleaned = ' '.join((raw_loc or 'Unknown').strip().lower().split())
    return AREA_ALIASES.get(cleaned, cleaned)


def _get_ml_model():
    global _ML_MODEL
    if _ML_MODEL is None:
        model_path = os.path.join(settings.BASE_DIR, 'ml', 'need_category_model.pkl')
        if os.path.exists(model_path):
            with open(model_path, 'rb') as f:
                _ML_MODEL = pickle.load(f)
    return _ML_MODEL


def _is_match_participant(match, user):
    if getattr(user, 'is_staff', False) or getattr(user, 'is_superuser', False):
        return True
    return (
        match.helper == user
        or (match.need and match.need.user == user)
        or (match.resource and match.resource.user == user)
    )


class NeedListCreateView(generics.ListCreateAPIView):
    queryset = Need.objects.all().order_by('-created_at')
    serializer_class = NeedSerializer
    permission_classes = [IsAuthenticated]

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def escalate_need_view(request, need_id):
    need = get_object_or_404(Need, id=need_id)
    user = request.user
    user_role = getattr(user, 'role', '')

    is_allowed = (
        getattr(user, 'is_staff', False)
        or getattr(user, 'is_superuser', False)
        or user_role == 'ngo'
        or need.user == user
    )
    if not is_allowed:
        return Response(
            {'error': 'Only the need owner, an NGO, or staff can escalate this need.'},
            status=drf_status.HTTP_403_FORBIDDEN,
        )

    if need.status == 'fulfilled':
        return Response(
            {'error': 'Fulfilled needs do not need NGO escalation.'},
            status=drf_status.HTTP_400_BAD_REQUEST,
        )

    if need.urgency != 'High':
        return Response(
            {'error': 'Only High-urgency needs can be escalated to NGOs.'},
            status=drf_status.HTTP_400_BAD_REQUEST,
        )

    need.escalate_to_ngo()
    return Response(NeedSerializer(need).data, status=drf_status.HTTP_200_OK)


class ResourceListCreateView(generics.ListCreateAPIView):
    queryset = Resource.objects.all().order_by('-created_at')
    serializer_class = ResourceSerializer
    permission_classes = [IsAuthenticated]

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class MatchListCreateView(generics.ListCreateAPIView):
    serializer_class = MatchSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if getattr(user, 'is_staff', False) or getattr(user, 'is_superuser', False):
            return Match.objects.all().order_by('-created_at')
        return (
            Match.objects.filter(
                Q(helper=user) | Q(need__user=user) | Q(resource__user=user)
            )
            .distinct()
            .order_by('-created_at')
        )

    def perform_create(self, serializer):
        need = serializer.validated_data.get('need')
        resource = serializer.validated_data.get('resource')

        if not need and not resource:
            raise ValidationError({'detail': 'Either need or resource is required.'})

        if need:
            if need.user == self.request.user:
                raise ValidationError({'detail': 'You cannot match your own need.'})
            existing_need_match = Match.objects.filter(
                helper=self.request.user,
                need=need,
                status__in=['pending', 'accepted'],
            ).first()
            if existing_need_match:
                raise ValidationError({'detail': 'You have already offered help for this need.'})
            if need.status != 'open':
                raise ValidationError({'detail': 'This need is no longer open.'})

        if resource:
            if resource.user == self.request.user:
                raise ValidationError({'detail': 'You cannot claim your own resource.'})
            existing_resource_match = Match.objects.filter(
                helper=self.request.user,
                resource=resource,
                status__in=['pending', 'accepted'],
            ).first()
            if existing_resource_match:
                raise ValidationError({'detail': 'You have already claimed this resource.'})
            if resource.status != 'available':
                raise ValidationError({'detail': 'This resource is no longer available.'})

        match = serializer.save(helper=self.request.user, status='accepted')

        if match.need and match.need.status == 'open':
            match.need.status = 'matched'
            match.need.save(update_fields=['status'])

        if match.resource and match.resource.status == 'available':
            match.resource.status = 'reserved'
            match.resource.save(update_fields=['status'])


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def predict_need_category_view(request):
    text = f"{request.data.get('title', '')} {request.data.get('description', '')}".strip()
    if not text:
        return Response({'error': 'Title or description is required.'}, status=400)

    model = _get_ml_model()
    predicted_category = 'General'
    confidence = 0.85
    if model is not None:
        predicted_category = str(model.predict([text])[0])
        if hasattr(model, 'predict_proba'):
            probs = model.predict_proba([text])[0]
            confidence = round(float(max(probs)), 2)

    lowered = text.lower()
    if any(w in lowered for w in ['emergency', 'urgent', 'hospital', 'insulin', 'blood', 'accident']):
        predicted_urgency = 'High'
    elif any(w in lowered for w in ['today', 'soon', 'medicine', 'food', 'groceries']):
        predicted_urgency = 'Medium'
    else:
        predicted_urgency = 'Low'

    return Response({
        'category': predicted_category,
        'urgency': predicted_urgency,
        'confidence': confidence,
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def recommend_matches_view(request, need_id):
    need = get_object_or_404(Need, id=need_id)
    resources = Resource.objects.filter(status='available').exclude(user=need.user)

    urgency_bonus = {'High': 20, 'Medium': 12, 'Low': 5}.get(need.urgency, 10)
    recommendations = []

    for res in resources:
        same_category = res.category.lower() == need.category.lower()
        same_location = _normalize_area(res.location) == _normalize_area(need.location)

        cat_score = 40 if same_category else 10
        loc_score = 30 if same_location else 10

        rating_stats = MatchRating.objects.filter(rated_user=res.user).aggregate(
            avg=Avg('stars'),
            count=Count('id'),
        )
        avg_rating = rating_stats['avg']
        rating_count = rating_stats['count'] or 0
        avail_rating_score = round((avg_rating / 5.0) * 10, 1) if avg_rating else 6.0

        total_score = round(min(100.0, cat_score + loc_score + urgency_bonus + avail_rating_score), 1)
        reasons = [
            f"{'Exact' if same_category else 'Fallback'} category match ({cat_score}/40)",
            f"{'Same' if same_location else 'Nearby'} area match ({loc_score}/30)",
            f"{need.urgency} urgency weighting ({urgency_bonus}/20)",
            (
                f"Provider rating {round(avg_rating, 1)}/5 ({rating_count} reviews)"
                if avg_rating
                else "Available resource baseline score"
            ),
        ]

        recommendations.append({
            'resource_id': res.id,
            'title': res.title,
            'resource_title': res.title,
            'provider_id': res.user.id,
            'provider_username': res.user.username,
            'helper_id': res.user.id,
            'helper_username': res.user.username,
            'helper_role': getattr(res.user, 'role', 'helper'),
            'category': res.category,
            'location': res.location,
            'quantity': res.quantity,
            'match_score': total_score,
            'score': total_score,
            'average_rating': round(avg_rating, 2) if avg_rating else None,
            'rating_count': rating_count,
            'reasons': reasons,
            'breakdown': {
                'category': cat_score,
                'location': loc_score,
                'urgency': urgency_bonus,
                'availability_rating': avail_rating_score,
            },
        })

    recommendations.sort(key=lambda x: x['match_score'], reverse=True)
    return Response({'recommendations': recommendations})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def update_match_status_view(request, match_id):
    match = get_object_or_404(Match, id=match_id)
    if not _is_match_participant(match, request.user):
        return Response({'error': 'Not authorized for this match.'}, status=403)

    new_status = request.data.get('status')
    if new_status not in {'accepted', 'completed', 'rejected'}:
        return Response({'error': 'Invalid status.'}, status=400)

    match.status = new_status
    if new_status == 'completed':
        match.delivery_stage = 'delivered'
        match.handover_updated_at = timezone.now()
        if match.need:
            match.need.status = 'fulfilled'
            match.need.save(update_fields=['status'])
        if match.resource:
            match.resource.status = 'fulfilled'
            match.resource.save(update_fields=['status'])
    match.save()
    return Response(MatchSerializer(match).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def complete_match_view(request, match_id):
    match = get_object_or_404(Match, id=match_id)
    if not _is_match_participant(match, request.user):
        return Response({'detail': 'Not authorized for this match.'}, status=403)

    match.status = 'completed'
    match.delivery_stage = 'delivered'
    match.handover_updated_at = timezone.now()
    if match.need:
        match.need.status = 'fulfilled'
        match.need.save(update_fields=['status'])
    if match.resource:
        match.resource.status = 'fulfilled'
        match.resource.save(update_fields=['status'])
    match.save()
    return Response(MatchSerializer(match).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def update_delivery_status_view(request, match_id):
    match = get_object_or_404(Match, id=match_id)
    if not _is_match_participant(match, request.user):
        return Response(
            {'error': 'You are not authorized to update delivery for this match.'},
            status=drf_status.HTTP_403_FORBIDDEN,
        )

    new_stage = request.data.get('delivery_stage') or request.data.get('delivery_status')
    if new_stage not in ALLOWED_DELIVERY_STAGES:
        return Response(
            {
                'error': 'Invalid delivery_stage.',
                'allowed': sorted(ALLOWED_DELIVERY_STAGES),
            },
            status=drf_status.HTTP_400_BAD_REQUEST,
        )

    note = (
        request.data.get('handover_note')
        if request.data.get('handover_note') is not None
        else request.data.get('delivery_note')
    )
    match.set_delivery_stage(new_stage, note=note)
    if match.status == 'completed' and match.need and match.need.status != 'fulfilled':
        match.need.status = 'fulfilled'
        match.need.save(update_fields=['status'])

    return Response(MatchSerializer(match).data, status=drf_status.HTTP_200_OK)


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def match_messages_view(request, match_id):
    match = get_object_or_404(Match, id=match_id)
    if not _is_match_participant(match, request.user):
        return Response({'error': 'Not authorized for this match chat.'}, status=403)

    if request.method == 'GET':
        messages = match.messages.all().order_by('created_at')
        return Response(MatchMessageSerializer(messages, many=True).data)

    content = (request.data.get('content') or '').strip()
    if not content:
        return Response({'error': 'Message content cannot be empty.'}, status=400)

    msg = MatchMessage.objects.create(
        match=match,
        sender=request.user,
        content=content,
    )
    return Response(MatchMessageSerializer(msg).data, status=201)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def rate_match_view(request, match_id):
    match = get_object_or_404(Match, id=match_id)
    if not _is_match_participant(match, request.user):
        return Response({'error': 'Not authorized to rate this match.'}, status=403)

    if match.status != 'completed':
        return Response({'error': 'You can only rate completed matches.'}, status=400)

    if MatchRating.objects.filter(match=match, rater=request.user).exists():
        return Response({'error': 'You have already rated this match.'}, status=400)

    try:
        stars = int(request.data.get('stars', 0))
    except (TypeError, ValueError):
        stars = 0

    if stars < 1 or stars > 5:
        return Response({'error': 'Stars must be between 1 and 5.'}, status=400)

    owner = match.need.user if match.need else (match.resource.user if match.resource else None)
    rated_user = owner if request.user == match.helper else match.helper
    if not rated_user or rated_user == request.user:
        return Response({'error': 'Unable to determine counterparty to rate.'}, status=400)

    rating = MatchRating.objects.create(
        match=match,
        rater=request.user,
        rated_user=rated_user,
        stars=stars,
        feedback=(request.data.get('feedback') or '').strip(),
    )
    return Response(MatchRatingSerializer(rating).data, status=201)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def demand_hotspots_view(request):
    """
    Aggregates open and high-urgency needs by location and category
    so NGOs and coordinators can spot underserved demand hotspots.
    """
    open_needs = Need.objects.filter(status='open')
    matched_needs = Need.objects.filter(status='matched')

    area_map = {}
    for need in open_needs.values('location', 'urgency', 'category', 'escalated_to_ngo'):
        raw_loc = (need['location'] or 'Unknown').strip()
        key = _normalize_area(raw_loc)
        if key not in area_map:
            area_map[key] = {
                'location': key.title(),
                'open_needs': 0,
                'matched_needs': 0,
                'high_urgency': 0,
                'escalated': 0,
                'categories': {},
            }
        entry = area_map[key]
        entry['open_needs'] += 1
        if need['urgency'] == 'High':
            entry['high_urgency'] += 1
        if need['escalated_to_ngo']:
            entry['escalated'] += 1
        cat = need['category'] or 'General'
        entry['categories'][cat] = entry['categories'].get(cat, 0) + 1

    for need in matched_needs.values('location'):
        key = _normalize_area(need['location'])
        if key in area_map:
            area_map[key]['matched_needs'] += 1

    resource_map = {}
    for res in Resource.objects.filter(status='available').values('location'):
        key = _normalize_area(res['location'])
        resource_map[key] = resource_map.get(key, 0) + 1

    hotspots = []
    for key, entry in area_map.items():
        available_supply = resource_map.get(key, 0)
        top_category = (
            max(entry['categories'].items(), key=lambda x: x[1])[0]
            if entry['categories']
            else 'General'
        )
        pressure_score = (
            entry['open_needs'] * 10
            + entry['high_urgency'] * 15
            + entry['escalated'] * 20
            - available_supply * 5
        )
        hotspots.append({
            'location': entry['location'],
            'open_needs': entry['open_needs'],
            'matched_needs': entry['matched_needs'],
            'high_urgency': entry['high_urgency'],
            'escalated': entry['escalated'],
            'available_resources': available_supply,
            'supply_gap': max(0, entry['open_needs'] - available_supply),
            'top_category': top_category,
            'pressure_score': max(0, pressure_score),
        })

    hotspots.sort(key=lambda x: (x['pressure_score'], x['high_urgency']), reverse=True)

    return Response({
        'hotspots': hotspots,
        'total_active_needs': open_needs.count(),
        'total_areas': len(hotspots),
    })