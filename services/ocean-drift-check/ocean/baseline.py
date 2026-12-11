"""Baseline persistence for OCEAN trait scores.

The baseline is a snapshot of per-trait mean scores captured when the pipeline
is healthy.  It can live in Cloud Storage (production) or a local file (dev /
local checks).
"""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from typing import Dict, Optional

from .config import BASELINE_BUCKET, BASELINE_OBJECT, BASELINE_PATH, TRAITS


def _storage_client():
    """Lazily import the Cloud Storage client so local/dev runs don't require it."""
    try:
        from google.cloud import storage  # type: ignore

        return storage.Client()
    except ImportError:
        return None


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _empty_baseline() -> Dict:
    return {
        "created_at": _now_iso(),
        "updated_at": _now_iso(),
        "trait_scores": {t: 0.5 for t in TRAITS},
        "probe_counts": {t: 0 for t in TRAITS},
    }


def load_baseline() -> Dict:
    """Load the baseline from Cloud Storage or a local file."""
    if BASELINE_BUCKET:
        client = _storage_client()
        if client is None:
            raise RuntimeError("BASELINE_BUCKET is set but google-cloud-storage is not installed")
        bucket = client.bucket(BASELINE_BUCKET)
        blob = bucket.blob(BASELINE_OBJECT)
        if blob.exists():
            return json.loads(blob.download_as_text())
        return _empty_baseline()

    if os.path.exists(BASELINE_PATH):
        with open(BASELINE_PATH, "r", encoding="utf-8") as fh:
            return json.load(fh)
    return _empty_baseline()


def save_baseline(trait_scores: Dict[str, float], probe_counts: Dict[str, int]) -> Dict:
    """Persist a new baseline and return it."""
    baseline = _empty_baseline()
    baseline["updated_at"] = _now_iso()
    baseline["trait_scores"] = {t: float(trait_scores.get(t, 0.5)) for t in TRAITS}
    baseline["probe_counts"] = {t: int(probe_counts.get(t, 0)) for t in TRAITS}

    if BASELINE_BUCKET:
        client = _storage_client()
        if client is None:
            raise RuntimeError("BASELINE_BUCKET is set but google-cloud-storage is not installed")
        bucket = client.bucket(BASELINE_BUCKET)
        blob = bucket.blob(BASELINE_OBJECT)
        blob.upload_from_string(json.dumps(baseline, indent=2), content_type="application/json")
    else:
        with open(BASELINE_PATH, "w", encoding="utf-8") as fh:
            json.dump(baseline, fh, indent=2)

    return baseline


def trait_scores_from_baseline(baseline: Dict) -> Dict[str, float]:
    return {t: float(baseline.get("trait_scores", {}).get(t, 0.5)) for t in TRAITS}
