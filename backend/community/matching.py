URGENCY_POINTS = {
    "High": 20,
    "Medium": 12,
    "Low": 5,
}


def score_resource_for_need(need, resource):
    score = 0
    reasons = []

    # 1. Category (40%)
    if need.category and resource.category and need.category.lower() == resource.category.lower():
        score += 40
        reasons.append(f"Category match: {resource.category} (+40%)")

    # 2. Location (30%)
    need_loc = (need.location or "").strip().lower()
    res_loc = (resource.location or "").strip().lower()
    if need_loc and res_loc:
        if need_loc == res_loc:
            score += 30
            reasons.append(f"Exact area match: {resource.location} (+30%)")
        elif need_loc in res_loc or res_loc in need_loc:
            score += 20
            reasons.append(f"Nearby area match: {resource.location} (+20%)")

    # 3. Urgency (20%)
    urgency_pts = URGENCY_POINTS.get(need.urgency, 10)
    score += urgency_pts
    reasons.append(f"Need urgency ({need.urgency or 'Medium'}): +{urgency_pts}%")

    # 4. Availability & Rating (10%)
    avail_pts = 0
    if resource.status == "available":
        avail_pts += 6
        reasons.append("Resource currently available (+6%)")

    provider_rating = getattr(resource.user, "rating", None)
    if provider_rating is not None:
        try:
            rating_val = float(provider_rating)
            if rating_val >= 4.0:
                avail_pts += 4
                reasons.append(f"High provider rating ({rating_val:.1f}/5) (+4%)")
            elif rating_val >= 2.5:
                avail_pts += 2
                reasons.append(f"Moderate provider rating ({rating_val:.1f}/5) (+2%)")
        except (TypeError, ValueError):
            pass

    score += avail_pts
    final_score = min(100, score)

    return {
        "resource_id": resource.id,
        "title": resource.title,
        "description": resource.description,
        "category": resource.category,
        "quantity": resource.quantity,
        "location": resource.location,
        "status": resource.status,
        "provider_username": resource.user.username if resource.user else "Helper",
        "provider_role": getattr(resource.user, "role", "helper"),
        "match_score": final_score,
        "reasons": reasons,
    }


def get_recommendations_for_need(need, resources_queryset, limit=3):
    scored = []
    for res in resources_queryset:
        if res.status != "available":
            continue
        if need.user_id and res.user_id == need.user_id:
            continue
        item = score_resource_for_need(need, res)
        if item["match_score"] > 0:
            scored.append(item)

    scored.sort(key=lambda x: x["match_score"], reverse=True)
    return scored[:limit]