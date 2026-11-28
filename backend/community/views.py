from django.contrib.auth import get_user_model
from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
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


class NeedListCreateView(generics.ListCreateAPIView):
    queryset = Need.objects.all().order_by('-created_at')
    serializer_class = NeedSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def perform_create(self, serializer):
        if self.request.user.role != 'resident':
            raise PermissionDenied("Only Residents can post community needs.")
        serializer.save(user=self.request.user)


class ResourceListCreateView(generics.ListCreateAPIView):
    queryset = Resource.objects.all().order_by('-created_at')
    serializer_class = ResourceSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def perform_create(self, serializer):
        if self.request.user.role not in ['helper', 'ngo']:
            raise PermissionDenied("Only Helpers and NGOs can offer resources.")
        serializer.save(user=self.request.user)


class MatchListCreateView(generics.ListCreateAPIView):
    queryset = Match.objects.all().order_by('-created_at')
    serializer_class = MatchSerializer
    permission_classes = [permissions.IsAuthenticated]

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
        match.status = 'completed'
        match.save()
        if match.need:
            match.need.status = 'fulfilled'
            match.need.save()
        if match.resource:
            match.resource.status = 'delivered'
            match.resource.save()