import os
import joblib

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, "need_category_model.pkl")

_model = None


def _get_model():
    global _model
    if _model is None:
        if not os.path.exists(MODEL_PATH):
            raise FileNotFoundError(
                f"Trained model not found at {MODEL_PATH}. Run python ml_model/train_classifier.py first."
            )
        _model = joblib.load(MODEL_PATH)
    return _model


def predict_urgency(text: str) -> str:
    lowered = (text or "").lower()
    high_keywords = [
        "urgent", "urgently", "emergency", "immediately", "today",
        "right now", "tonight", "tomorrow", "critical", "asap",
    ]
    low_keywords = [
        "sometime", "whenever", "next month", "relaxed",
        "occasionally", "when available", "later", "no rush",
    ]
    if any(word in lowered for word in high_keywords):
        return "High"
    if any(word in lowered for word in low_keywords):
        return "Low"
    return "Medium"


def classify_need_text(title: str, description: str) -> dict:
    combined = f"{title or ''} {description or ''}".strip()
    if not combined:
        return {
            "category": "Food Support",
            "urgency": "Medium",
            "confidence": 0.0,
        }

    model = _get_model()
    predicted_category = model.predict([combined])[0]

    confidence = 0.0
    if hasattr(model, "predict_proba"):
        probs = model.predict_proba([combined])[0]
        confidence = round(float(max(probs)), 4)

    urgency = predict_urgency(combined)
    return {
        "category": predicted_category,
        "urgency": urgency,
        "confidence": confidence,
    }