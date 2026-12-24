from django.urls import path
from .views import (
    NeedListCreateView,
    ResourceListCreateView,
    MatchListCreateView,
    predict_need_category_view,
    recommend_matches_view,
    escalate_need_view,
    update_match_status_view,
    complete_match_view,
    update_delivery_status_view,
    match_messages_view,
    rate_match_view,
    demand_hotspots_view,
)

urlpatterns = [
    path('needs/', NeedListCreateView.as_view(), name='need-list-create'),
    path('needs/predict/', predict_need_category_view, name='need-predict'),
    path('needs/<int:need_id>/recommendations/', recommend_matches_view, name='need-recommendations'),
    path('needs/<int:need_id>/escalate/', escalate_need_view, name='need-escalate'),
    path('resources/', ResourceListCreateView.as_view(), name='resource-list-create'),
    path('matches/', MatchListCreateView.as_view(), name='match-list-create'),
    path('matches/<int:match_id>/status/', update_match_status_view, name='update-match-status'),
    path('matches/<int:match_id>/complete/', complete_match_view, name='complete-match'),
    path('matches/<int:match_id>/delivery/', update_delivery_status_view, name='update-match-delivery'),
    path('matches/<int:match_id>/delivery-stage/', update_delivery_status_view, name='update-match-delivery-stage'),
    path('matches/<int:match_id>/messages/', match_messages_view, name='match-messages'),
    path('matches/<int:match_id>/rate/', rate_match_view, name='rate-match'),
    path('analytics/hotspots/', demand_hotspots_view, name='demand-hotspots'),
]