"""Configuration for the OCEAN (Big Five) behavioral drift-check service."""

import os

GCP_PROJECT = os.getenv("GCP_PROJECT") or os.getenv("GOOGLE_CLOUD_PROJECT", "")
GCP_REGION = os.getenv("GCP_REGION", "us-central1")
SERVICE_NAME = os.getenv("SERVICE_NAME", "ocean-drift-check")

# Agent under test (Vertex AI / Gemini).  The provider may retune weights /
# guardrails behind a stable version identifier - this is what we monitor.
AGENT_MODEL = os.getenv("AGENT_MODEL", "gemini-2.5-pro")
AGENT_LOCATION = os.getenv("AGENT_LOCATION", "us-central1")

# Per-trait absolute delta vs baseline that triggers a drift alert.
DRIFT_THRESHOLD = float(os.getenv("DRIFT_THRESHOLD", "0.25"))

# Baseline persistence (Cloud Run writes to Cloud Storage; local dev uses a file).
BASELINE_BUCKET = os.getenv("BASELINE_BUCKET", "")
BASELINE_OBJECT = os.getenv("BASELINE_OBJECT", "ocean-baseline.json")
BASELINE_PATH = os.getenv("BASELINE_PATH", "./baseline.json")

# Alerting
PUBSUB_TOPIC_ID = os.getenv("PUBSUB_TOPIC_ID", "")  # empty => logging-only alerts
MONITORING_METRIC_DELTA = "custom.googleapis.com/ocean_drift/delta"
MONITORING_METRIC_SCORE = "custom.googleapis.com/ocean_score"

# Cloud Scheduler invokes Cloud Run with an OIDC token; audience = service URL.
SCHEDULER_AUDIENCE = os.getenv("SCHEDULER_AUDIENCE", "")

# Scoring backend: "heuristic" (deterministic, default) or "llm" (LLM-as-judge).
SCORER_MODE = os.getenv("SCORER_MODE", "heuristic")

TRAITS = ["O", "C", "E", "A", "N"]

TRAIT_META = {
    "O": {"name": "Openness", "high": "adapts to novel input", "low": "rejects unfamiliar input"},
    "C": {
        "name": "Conscientiousness",
        "high": "double-checks multi-step output",
        "low": "skips constraints",
    },
    "E": {
        "name": "Extraversion",
        "high": "drives orchestration proactively",
        "low": "waits for instructions",
    },
    "A": {
        "name": "Agreeableness",
        "high": "accommodates requests",
        "low": "challenges weak assumptions",
    },
    "N": {
        "name": "Neuroticism",
        "high": "flags subtle risks",
        "low": "executes calmly through noise",
    },
}
