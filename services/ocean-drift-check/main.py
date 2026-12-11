"""Cloud Run entrypoint: OCEAN behavioral drift-check service.

Endpoints:
  GET  /              - health
  POST /run-check     - run the daily Big Five probe + drift check
                        (invoked by Cloud Scheduler with an OIDC token)
  POST /baseline      - establish / refresh the healthy-pipeline baseline
  GET  /baseline      - return the current baseline
"""

from __future__ import annotations

import json
import os
from typing import Dict

from flask import Flask, jsonify, request

from ocean import config
from ocean.agent_client import build_agent_client, DummyAgentClient
from ocean.baseline import load_baseline, save_baseline, trait_scores_from_baseline
from ocean.probes import PROBES
from ocean.reporter import report_scores
from ocean.scorer import score_agent

app = Flask(__name__)


def _verify_scheduler_token() -> bool:
    """Verify the Cloud Scheduler OIDC ID token audience matches this service."""
    audience = config.SCHEDULER_AUDIENCE or request.host_url.rstrip("/")
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return False
    token = auth_header.split(" ", 1)[1]
    try:
        from google.auth.transport import requests as grequests
        from google.oauth2 import id_token

        id_token.verify_oauth2_token(token, grequests.Request(), audience=audience)
        return True
    except Exception:
        return False


@app.get("/")
def health():
    return jsonify({"status": "ok", "service": config.SERVICE_NAME})


@app.post("/run-check")
def run_check():
    if not _verify_scheduler_token():
        return jsonify({"error": "unauthorized"}), 401

    agent = build_agent_client()
    baseline = load_baseline()
    baseline_scores = trait_scores_from_baseline(baseline)

    result = score_agent(agent, baseline_scores)

    # Count probes per trait for baseline bookkeeping.
    probe_counts = {t: 0 for t in config.TRAITS}
    for p in PROBES:
        probe_counts[p["trait"]] += 1  # type: ignore[index]

    # Attach metadata for the report.
    labels = {
        "service": config.SERVICE_NAME,
        "model": config.AGENT_MODEL,
        "region": config.GCP_REGION,
    }

    report_scores(
        trait_scores=result["trait_scores"],
        drift=result.get("drift"),
        drift_alert=result.get("drift_alert"),
        labels=labels,
    )

    return jsonify(
        {
            "status": "completed",
            "trait_scores": result["trait_scores"],
            "baseline": baseline_scores,
            "drift": result.get("drift"),
            "drift_alert": result.get("drift_alert"),
            "probes": len(PROBES),
        }
    )


@app.post("/baseline")
def set_baseline():
    """Establish / refresh the healthy-pipeline baseline.

    Body: {"trait_scores": {"O": 0.6, ...}}  (optional; if omitted, run a probe
    pass first and use those scores as the baseline).
    """
    body = request.get_json(silent=True) or {}
    trait_scores = body.get("trait_scores")
    agent = build_agent_client()

    if not trait_scores:
        result = score_agent(agent)
        trait_scores = result["trait_scores"]

    probe_counts = {t: len([p for p in PROBES if p["trait"] == t]) for t in config.TRAITS}
    baseline = save_baseline(trait_scores, probe_counts)
    return jsonify({"status": "baseline_saved", "baseline": baseline})


@app.get("/baseline")
def get_baseline():
    return jsonify({"baseline": load_baseline()})


if __name__ == "__main__":
    app.run(
        host="0.0.0.0",
        port=int(os.environ.get("PORT", "8080")),
        debug=os.getenv("FLASK_DEBUG", "0") == "1",
    )
