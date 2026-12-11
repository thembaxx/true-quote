"""Report OCEAN scores to Cloud Monitoring and alert on drift via Pub/Sub."""

from __future__ import annotations

import json
import os
from typing import Dict, List

from .config import (
    GCP_PROJECT,
    MONITORING_METRIC_DELTA,
    MONITORING_METRIC_SCORE,
    PUBSUB_TOPIC_ID,
)

_client_metric = None
_publisher = None
_topic_path = None


def _metric_client():
    global _client_metric
    if _client_metric is None:
        try:
            from google.cloud import monitoring_v3  # type: ignore

            _client_metric = monitoring_v3.MetricServiceClient()
        except ImportError:
            print("[ocean] google-cloud-monitoring not installed; scores will not be exported")
            _client_metric = False  # sentinel: tried and unavailable
    return _client_metric or None


def _monitoring_available():
    return _metric_client() is not None


def _pubsub():
    global _publisher, _topic_path
    if PUBSUB_TOPIC_ID and _publisher is None:
        try:
            from google.cloud import pubsub_v1  # type: ignore

            _publisher = pubsub_v1.PublisherClient()
            _topic_path = _publisher.topic_path(GCP_PROJECT, PUBSUB_TOPIC_ID)
        except ImportError:
            print("[ocean] google-cloud-pubsub not installed; alerts will be logged only")
            _publisher = False  # sentinel
    return (_publisher, _topic_path) if _publisher else (None, None)


def report_scores(
    trait_scores: Dict[str, float],
    drift: Dict[str, float] | None = None,
    drift_alert: List[str] | None = None,
    labels: Dict[str, str] | None = None,
) -> None:
    """Write per-trait scores and deltas to Cloud Monitoring as custom metrics.

    Also publishes a Pub/Sub message when any trait exceeds the drift threshold.
    Degrades gracefully (logs only) when the Cloud client libraries are absent,
    which keeps local/dev runs dependency-free.
    """
    labels = labels or {}

    client = _metric_client()
    project_name = f"projects/{GCP_PROJECT}"
    series: list = []

    if client is not None:
        from google.cloud import monitoring_v3  # type: ignore

        for trait, score in trait_scores.items():
            point = monitoring_v3.Point()
            point.value.double_value = float(score)
            point.interval.end_time.GetCurrentTime()

            metric = monitoring_v3.Metric()
            metric.type = MONITORING_METRIC_SCORE
            metric.labels = {"trait": trait, **labels}

            series.append(
                monitoring_v3.TimeSeries(metric=metric, points=[point], resource=None)
            )

            if drift is not None:
                dpoint = monitoring_v3.Point()
                dpoint.value.double_value = float(drift[trait])
                dpoint.interval.end_time.GetCurrentTime()
                dmetric = monitoring_v3.Metric()
                dmetric.type = MONITORING_METRIC_DELTA
                dmetric.labels = {"trait": trait, **labels}
                series.append(
                    monitoring_v3.TimeSeries(metric=dmetric, points=[dpoint], resource=None)
                )

        try:
            client.create_time_series(name=project_name, time_series=series)
        except Exception as exc:  # pragma: no cover - monitoring is best-effort
            print(f"[ocean] Cloud Monitoring write failed: {exc}")

    if drift_alert:
        publisher, topic_path = _pubsub()
        if publisher and topic_path:
            message = {
                "alert": "ocean_drift",
                "drift_alert": drift_alert,
                "drift": drift or {},
                "trait_scores": trait_scores,
                "labels": labels,
            }
            try:
                publisher.publish(
                    topic_path, json.dumps(message).encode("utf-8")
                )
                print(f"[ocean] Pub/Sub drift alert published: {drift_alert}")
            except Exception as exc:  # pragma: no cover
                print(f"[ocean] Pub/Sub publish failed: {exc}")
        else:
            print(f"[ocean] Drift alert (no Pub/Sub topic configured): {drift_alert}")
