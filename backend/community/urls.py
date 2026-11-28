from django.urls import path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from .views import (
    RegisterView,
    ProfileView,
    NeedListCreateView,
    ResourceListCreateView,
    MatchListCreateView,
    MatchCompleteView,
)

urlpatterns = [
    path('auth/register/', RegisterView.as_view(), name='register'),
    path('auth/login/', TokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('auth/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('auth/profile/', ProfileView.as_view(), name='profile'),
    path('needs/', NeedListCreateView.as_view(), name='needs-list-create'),
    path('resources/', ResourceListCreateView.as_view(), name='resources-list-create'),
    path('matches/', MatchListCreateView.as_view(), name='matches-list-create'),
    path('matches/<int:pk>/complete/', MatchCompleteView.as_view(), name='match-complete'),
]