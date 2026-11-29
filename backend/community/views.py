from django.contrib.auth import get_user_model
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from ml_model.predictor import classify_need_text
from .matching import get_recommendations_for_need
from .models import Need, Resource, Match
from .serializers import (
    RegisterSerializer,
    UserSerializer,
    NeedSerializer,
    ResourceSerializer,
    MatchSerializer,
)

User = get_user_model()


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]


class ProfileView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response(serializer.data)


class ClassifyNeedView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        title = request.data.get("title", "")
        description = request.data.get("description", "")
        if not str(title).strip() and not str(description).strip():
            raise ValidationError("Enter a title or description before auto-detecting.")
        result = classify_need_text(title, description)
        return Response(result, status=status.HTTP_200_OK)


class NeedListCreateView(generics.ListCreateAPIView):
    queryset = Need.objects.all().order_by('-created_at')
    serializer_class = NeedSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def perform_create(self, serializer):
        if self.request.user.role != 'resident':
            raise PermissionDenied("Only Residents can post community needs.")
        serializer.save(user=self.request.user)


class NeedRecommendationsView(APIView):
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get(self, request, pk):
        need = get_object_or_404(Need, pk=pk)
        recommendations = get_recommendations_for_need(
            need, Resource.objects.select_related('user').all()
        )
        return Response(
            {
                "need_id": need.id,
                "need_title": need.title,
                "recommendations": recommendations,
            },
            status=status.HTTP_200_OK,
        )


class ResourceListCreateView(generics.ListCreateAPIView):
    queryset = Resource.objects.all().order_by('-created_at')
    serializer_class = ResourceSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def perform_create(self, serializer):
        if self.request.user.role not in ['helper', 'ngo']:
            raise PermissionDenied("Only Helpers and NGOs can offer resources.")
        serializer.save(user=self.request.user)


class MatchListCreateView(generics.ListCreateAPIView):
    serializer_class = MatchSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        return Match.objects.filter(
            Q(helper=user) | Q(need__user=user) | Q(resource__user=user)
        ).distinct().order_by('-created_at')

    def perform_create(self, serializer):
        user = self.request.user
        need = serializer.validated_data.get('need')
        resource = serializer.validated_data.get('resource')

        if need:
            if user.role not in ['helper', 'ngo']:
                raise PermissionDenied("Only Helpers and NGOs can offer help on needs.")
            if need.user == user:
                raise ValidationError("You cannot offer help on your own need.")
            if need.status != 'open':
                raise ValidationError("This need is no longer open.")
            need.status = 'matched'
            need.save()
            serializer.save(helper=user, status='accepted')

        elif resource:
            if user.role != 'resident':
                raise PermissionDenied("Only Residents can claim available resources.")
            if resource.user == user:
                raise ValidationError("You cannot claim your own resource.")
            if resource.status != 'available':
                raise ValidationError("This resource is no longer available.")
            resource.status = 'reserved'
            resource.save()
            serializer.save(helper=user, status='accepted')
        else:
            raise ValidationError("Provide either a need or a resource.")


class MatchCompleteView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        match = get_object_or_404(Match, pk=pk)
        user = request.user
        is_participant = (
            match.helper == user
            or (match.need and match.need.user == user)
            or (match.resource and match.resource.user == user)
        )
        if not is_participant:
            raise PermissionDenied("You are not authorized to complete this match.")

        match.status = 'completed'
        match.save()
        if match.need:
            match.need.status = 'fulfilled'
            match.need.save()
        if match.resource:
            match.resource.status = 'delivered'
            match.resource.save()
        return Response({'status': 'completed'}, status=status.HTTP_200_OK)