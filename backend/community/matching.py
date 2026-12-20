from django.db.models import Avg
from .models import MatchRating


def _normalize_loc(value):
    return (value or '').strip().lower()


def _get_user_rating_summary(user_id):
    agg = MatchRating.objects.filter(rated_user_id=user_id).aggregate(
        avg_stars=Avg('stars'),
    )
    count = MatchRating.objects.filter(rated_user_id=user_id).count()
    avg_stars = round(float(agg['avg_stars']), 1) if agg['avg_stars'] is not None else None
    return avg_stars, count


def get_recommendations_for_need(need, candidate_resources):
    urgency_weights = {
        'High': 1.0,
        'Medium': 0.65,
        'Low': 0.35,
    }
    urgency_factor = urgency_weights.get(need.urgency, 0.5)
    need_loc = _normalize_loc(need.location)
    recommendations = []

    for res in candidate_resources:
        if getattr(res, 'status', 'available') != 'available':
            continue

        reasons = []

        # 1. Category match (40%)
        if res.category == need.category:
            cat_score = 1.0
            reasons.append(f"Exact category match: {res.category}")
        else:
            cat_score = 0.15
            reasons.append(f"Different category ({res.category} vs {need.category})")

        # 2. Location proximity / match (30%)
        res_loc = _normalize_loc(res.location)
        if need_loc and res_loc == need_loc:
            loc_score = 1.0
            reasons.append(f"Same area match: {res.location}")
        elif need_loc and (need_loc in res_loc or res_loc in need_loc):
            loc_score = 0.7
            reasons.append(f"Nearby area match: {res.location}")
        else:
            loc_score = 0.25
            reasons.append(f"Area: {res.location} (target: {need.location})")

        # 3. Urgency alignment (20%)
        urg_score = urgency_factor
        reasons.append(f"Need urgency weight applied: {need.urgency}")

        # 4. Availability & Live Rating (10%)
        avg_stars, rating_count = _get_user_rating_summary(res.user_id)
        avail_component = 0.5
        if avg_stars is not None:
            rating_component = max(0.0, min(1.0, (avg_stars - 1.0) / 4.0))
            avail_rating_score = 0.4 * avail_component + 0.6 * rating_component
            reasons.append(
                f"Live provider rating: {avg_stars}/5 ({rating_count} review{'s' if rating_count != 1 else ''})"
            )
        else:
            avail_rating_score = avail_component
            reasons.append("Available now (new provider, baseline rating applied)")

        total_score = round(
            (0.40 * cat_score + 0.30 * loc_score + 0.20 * urg_score + 0.10 * avail_rating_score) * 100
        )

        provider = getattr(res, 'user', None)
        recommendations.append({
            'resource_id': res.id,
            'title': res.title,
            'category': res.category,
            'location': res.location,
            'quantity': res.quantity,
            'provider_id': res.user_id,
            'provider_username': provider.username if provider else 'Helper',
            'provider_rating': avg_stars,
            'provider_rating_count': rating_count,
            'match_score': total_score,
            'reasons': reasons,
        })

    recommendations.sort(key=lambda x: x['match_score'], reverse=True)
    return recommendations[:5]