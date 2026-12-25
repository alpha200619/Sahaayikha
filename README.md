# Sahaayikha

An AI-powered community mutual-aid and resource coordination platform built with **Django REST Framework** and **React**. Sahaayikha connects residents in need with nearby helpers and NGOs across Changanassery, Kottayam, and Pathanamthitta using automated need classification, explainable weighted matching, and live demand hotspot analytics.

## Key Features

- **Role-Based Access & JWT Authentication:** Supports `resident`, `helper`, and `ngo` roles with secure login, registration, and protected API endpoints.
- **AI Need Classification:** TF-IDF machine learning model (`need_category_model.pkl`) that auto-detects need category and urgency from a title and description, with quick demo presets.
- **Explainable Weighted Matching:** Ranks available resources for any need with transparent score breakdowns:
  - Category match: **40%**
  - Location proximity: **30%**
  - Urgency priority: **20%**
  - Availability / provider rating: **10%**
- **Match Lifecycle & Handover Tracker:** End-to-end tracking (`open` → `matched` → `completed`) with a 4-stage delivery tracker (`Awaiting Pickup`, `In Transit`, `Out for Handover`, `Delivered`) and handover notes.
- **Real-Time Coordination Chat:** Built-in match chat with 5-second auto-polling, auto-scroll, and sync timestamps.
- **Post-Completion Ratings:** 1–5 star ratings and feedback after a match is completed, feeding back into future match scores.
- **NGO Escalation Workflow:** Allows residents, NGOs, or staff to escalate open `High`-urgency needs for priority intervention, with an **NGO Escalated Only** feed filter.
- **Demand Hotspot Analytics:** Real-time aggregation of open needs, high-urgency pressure, NGO escalations, and supply gaps with typo normalization and one-click area filtering.

## Tech Stack

- **Backend:** Python 3.11, Django, Django REST Framework, SimpleJWT, SQLite, scikit-learn (pickle model)
- **Frontend:** React, React Router, Axios, Bootstrap 5

## Local Setup

### 1. Backend (Django)
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver