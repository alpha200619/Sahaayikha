from django.urls import path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from .views import (
    RegisterView,
    ProfileView,
    ClassifyNeedView,
    NeedListCreateView,
    NeedRecommendationsView,
    ResourceListCreateView,
    MatchListCreateView,
    MatchCompleteView,
)

urlpatterns = [
    path('auth/register/', RegisterView.as_view(), name='register'),
    path('auth/login/', TokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('auth/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('auth/profile/', ProfileView.as_view(), name='profile'),
    path('classify-need/', ClassifyNeedView.as_view(), name='classify-need'),
    path('needs/', NeedListCreateView.as_view(), name='need-list-create'),
    path('needs/<int:pk>/recommendations/', NeedRecommendationsView.as_view(), name='need-recommendations'),
    path('resources/', ResourceListCreateView.as_view(), name='resource-list-create'),
    path('matches/', MatchListCreateView.as_view(), name='match-list-create'),
    path('matches/<int:pk>/complete/', MatchCompleteView.as_view(), name='match-complete'),
]