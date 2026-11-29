import os
import random
import joblib
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CSV_PATH = os.path.join(BASE_DIR, "community_needs_dataset.csv")
MODEL_PATH = os.path.join(BASE_DIR, "need_category_model.pkl")

TEMPLATES = {
    "Food Support": {
        "High": [
            "Urgent need for cooked meals and rice packets for family today",
            "No food at home since morning, need emergency grocery kit immediately",
            "Elderly person needs hot lunch and drinking water urgently",
            "Flood affected household needs immediate dry ration and baby food",
        ],
        "Medium": [
            "Need monthly groceries, rice, dal, and cooking oil for household",
            "Looking for food grain support and vegetables for this week",
            "Need packed meals or ration supplies for a small family",
            "Requesting basic provisions like flour, sugar, and pulses soon",
        ],
        "Low": [
            "Looking for occasional grocery support or pantry items next month",
            "Need extra snacks or canned food items when available",
            "Requesting dry rations for community kitchen planning later this week",
            "Checking if surplus grains or groceries are available anytime",
        ],
    },
    "Education Support": {
        "High": [
            "Exam tomorrow and need urgent printed notes and textbook pages",
            "Need immediate help with science assignment due tonight",
            "Missing calculator and geometry kit right before practical exam",
            "Urgent need for school uniform and books before classes start",
        ],
        "Medium": [
            "Looking for Python and computer science reference books for semester",
            "Need maths and physics tuition notes for class twelve student",
            "Requesting notebooks, pens, and study guides for college coursework",
            "Need help understanding programming concepts and lab exercises",
        ],
        "Low": [
            "Looking for old storybooks or general reading material for kids",
            "Need career guidance or study tips sometime next week",
            "Checking for extra stationery or drawing supplies for students",
            "Requesting skill learning resources when convenient",
        ],
    },
    "Medical Support": {
        "High": [
            "Urgent need for insulin and blood pressure medicine today",
            "Emergency fever and pain relief medicine needed for elder right now",
            "Need immediate first aid kit and bandages after minor injury",
            "Running out of prescribed inhaler and need urgent refill",
        ],
        "Medium": [
            "Need glucose test strips, thermometer, and basic pharmacy supplies",
            "Looking for mobility walker or blood pressure monitor for home care",
            "Need vitamin supplements and wound care dressing for recovery",
            "Requesting help picking up regular monthly medicines from pharmacy",
        ],
        "Low": [
            "Looking for health checkup information or wellness camp details",
            "Need spare masks or sanitizer bottles for home use",
            "Checking if basic health kit is available for future use",
            "Requesting general medical guidance when a volunteer is free",
        ],
    },
    "Clothing": {
        "High": [
            "Lost all clothes in rain, need warm blankets and shirts urgently",
            "Need winter jacket and dry clothes immediately for cold night",
            "Urgent need for clean children clothes after house damage",
            "Need warm shawl and socks today for elderly family member",
        ],
        "Medium": [
            "Looking for cotton shirts, trousers, and sarees in good condition",
            "Need school shoes and socks for growing child this week",
            "Requesting clean bedsheets, towels, and everyday wear",
            "Need maternity or infant clothing items for upcoming weeks",
        ],
        "Low": [
            "Looking for gently used casual clothes or seasonal wear",
            "Need extra cloth bags or fabric pieces when available",
            "Checking for donations of clean everyday garments anytime",
            "Requesting extra clothes for family members if spare items exist",
        ],
    },
    "Transport": {
        "High": [
            "Need urgent ride to hospital right now for family member",
            "Emergency travel needed to clinic today due to sudden illness",
            "Stranded after bus cancellation, need immediate lift home",
            "Urgent drop-off needed to medical center this morning",
        ],
        "Medium": [
            "Need two-wheeler or auto ride to hospital appointment tomorrow",
            "Looking for transport help to carry grocery bags home this evening",
            "Need travel assistance to college or office on weekday morning",
            "Requesting local pickup and drop-off for errands this week",
        ],
        "Low": [
            "Looking for shared ride option to town later this week",
            "Need travel tips or route help for an upcoming trip",
            "Checking if volunteer transport is available next weekend",
            "Requesting occasional errand ride when schedules match",
        ],
    },
    "Skill Sharing": {
        "High": [
            "Urgent help needed to fix laptop before online submission today",
            "Need immediate resume and interview prep help before morning call",
            "Urgent assistance setting up spreadsheet for reporting deadline today",
            "Need quick help troubleshooting software error before presentation",
        ],
        "Medium": [
            "Looking for basic computer and Excel training for job search",
            "Need guidance on English spoken practice and presentation skills",
            "Requesting mentoring in web development or basic coding",
            "Need help organizing budget or accounting records cleanly",
        ],
        "Low": [
            "Interested in learning basic graphic design or photography tips",
            "Looking for mentorship on career planning over coming weeks",
            "Checking for free workshops or skill sessions in the area",
            "Open to learning new digital tools at a relaxed pace",
        ],
    },
}

LOCATIONS = [
    "Changanassery",
    "Kottayam",
    "Pathanamthitta",
    "Chengannur",
    "Thiruvalla",
    "Konni",
]


def detect_urgency(text: str) -> str:
    lowered = text.lower()
    high_keywords = ["urgent", "urgently", "emergency", "immediately", "today", "right now", "tonight", "tomorrow"]
    low_keywords = ["sometime", "whenever", "next month", "relaxed", "occasionally", "when available", "later"]
    if any(word in lowered for word in high_keywords):
        return "High"
    if any(word in lowered for word in low_keywords):
        return "Low"
    return "Medium"


def build_dataset(samples_per_category: int = 100, seed: int = 42) -> pd.DataFrame:
    rng = random.Random(seed)
    rows = []
    for category, urgency_map in TEMPLATES.items():
        for _ in range(samples_per_category):
            urgency = rng.choices(["High", "Medium", "Low"], weights=[0.3, 0.45, 0.25], k=1)[0]
            base_text = rng.choice(urgency_map[urgency])
            location = rng.choice(LOCATIONS)
            suffix = rng.choice([
                f" in {location}.",
                f" near {location} town.",
                f" ({location} area).",
                ".",
            ])
            description = f"{base_text}{suffix}"
            predicted_urgency = detect_urgency(description)
            rows.append({
                "description": description,
                "category": category,
                "urgency": predicted_urgency,
                "location": location,
            })
    df = pd.DataFrame(rows).sample(frac=1.0, random_state=seed).reset_index(drop=True)
    df.to_csv(CSV_PATH, index=False)
    return df


def main():
    df = build_dataset(samples_per_category=100)
    print(f"Generated {len(df)} rows at {CSV_PATH}")

    X_train, X_test, y_train, y_test = train_test_split(
        df["description"], df["category"], test_size=0.2, random_state=42, stratify=df["category"]
    )

    pipeline = Pipeline([
        ("tfidf", TfidfVectorizer(ngram_range=(1, 2), stop_words="english")),
        ("clf", LogisticRegression(max_iter=1000, random_state=42)),
    ])
    pipeline.fit(X_train, y_train)

    preds = pipeline.predict(X_test)
    acc = accuracy_score(y_test, preds)
    print(f"\nCategory Classification Accuracy (80/20 split): {acc:.2%}\n")
    print(classification_report(y_test, preds))

    joblib.dump(pipeline, MODEL_PATH)
    print(f"Saved trained model to {MODEL_PATH}")


if __name__ == "__main__":
    main()