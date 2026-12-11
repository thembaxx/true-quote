terraform {
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.0"
    }
  }
}

provider "google" {
  project = var.project
  region  = var.region
}

# ---------------------------------------------------------------------------
# Service account used by Cloud Run and Cloud Scheduler
# ---------------------------------------------------------------------------
resource "google_service_account" "drift_check" {
  account_id   = "ocean-drift-check"
  display_name = "OCEAN Drift Check"
  description  = "Runs the daily Big Five behavioral drift check"
}

# ---------------------------------------------------------------------------
# Cloud Storage bucket for the healthy-pipeline baseline
# ---------------------------------------------------------------------------
resource "google_storage_bucket" "baseline" {
  name     = var.baseline_bucket_name
  location = var.region

  uniform_bucket_level_access = true
}

resource "google_storage_bucket_iam_member" "baseline_sa" {
  bucket = google_storage_bucket.baseline.name
  role   = "roles/storage.objectAdmin"
  member = "serviceAccount:${google_service_account.drift_check.email}"
}

# ---------------------------------------------------------------------------
# Pub/Sub topic for drift alerts
# ---------------------------------------------------------------------------
resource "google_pubsub_topic" "drift_alerts" {
  name = var.pubsub_topic_name
}

resource "google_pubsub_topic_iam_member" "drift_alerts_publisher" {
  project = google_pubsub_topic.drift_alerts.project
  topic   = google_pubsub_topic.drift_alerts.name
  role    = "roles/pubsub.publisher"
  member  = "serviceAccount:${google_service_account.drift_check.email}"
}

# ---------------------------------------------------------------------------
# Cloud Run service
# ---------------------------------------------------------------------------
resource "google_cloud_run_v2_service" "drift_check" {
  name     = var.service_name
  location = var.region

  template {
    containers = [
      {
        image = var.image
        env = [
          { name = "GCP_PROJECT", value = var.project },
          { name = "GCP_REGION", value = var.region },
          { name = "SERVICE_NAME", value = var.service_name },
          { name = "AGENT_MODEL", value = "gemini-2.5-pro" },
          { name = "AGENT_LOCATION", value = var.region },
          { name = "DRIFT_THRESHOLD", value = var.drift_threshold.to_string() },
          { name = "BASELINE_BUCKET", value = google_storage_bucket.baseline.name },
          { name = "BASELINE_OBJECT", value = "ocean-baseline.json" },
          { name = "PUBSUB_TOPIC_ID", value = var.pubsub_topic_name },
          { name = "SCORER_MODE", value = "heuristic" },
          { name = "DUMMY_AGENT", value = "0" },
        ]
        resources = {
          limits = {
            cpu    = "1"
            memory = "512Mi"
          }
        }
      }
    ]

    service_account_name = google_service_account.drift_check.email
  }

  ingress = "INGRESS_TRAFFIC_ALL"

  # Allow Cloud Scheduler to invoke this service.
  # The actual invoker binding is on the service IAM below.
}

# Cloud Run invoker binding for Cloud Scheduler
resource "google_cloud_run_v2_service_iam_member" "scheduler_invoker" {
  location = google_cloud_run_v2_service.drift_check.location
  project  = google_cloud_run_v2_service.drift_check.project
  service  = google_cloud_run_v2_service.drift_check.name
  role     = "roles/run.invoker"
  member   = "serviceAccount:${google_service_account.drift_check.email}"
}

# Cloud Run URL -> derived value used by Scheduler + Monitoring alert labels
locals {
  service_url = "https://${google_cloud_run_v2_service.drift_check.uri[0]}"
}

# ---------------------------------------------------------------------------
# Cloud Scheduler: daily OIDC-triggered drift check
# ---------------------------------------------------------------------------
resource "google_cloud_scheduler_job" "daily_drift_check" {
  name        = "ocean-drift-daily-check"
  region      = var.region
  schedule    = var.scheduler_schedule
  time_zone   = "UTC"
  attempt_deadline = "300s"

  oauth_token {
    service_account_email = google_service_account.drift_check.email
    audience              = local.service_url
  }

  target {
    http_target {
      uri      = "${local.service_url}/run-check"
      http_method = "POST"
      oauth_token {
        service_account_email = google_service_account.drift_check.email
        audience              = local.service_url
      }
    }
  }
}

# Scheduler needs to act as the service account (to mint the OIDC token)
resource "google_service_account_iam_member" "scheduler_token_creator" {
  service_account_id = google_service_account.drift_check.name
  role               = "roles/iam.serviceAccountTokenCreator"
  member             = "serviceAccount:${google_service_account.drift_check.email}"
}

# Cloud Scheduler service agent needs invoker on the run service
resource "google_cloud_run_v2_service_iam_member" "scheduler_agent_invoker" {
  location = google_cloud_run_v2_service.drift_check.location
  project  = google_cloud_run_v2_service.drift_check.project
  service  = google_cloud_run_v2_service.drift_check.name
  role     = "roles/run.invoker"
  member   = "serviceAccount:${var.project}-scheduler@system.gserviceaccount.com"
}

# ---------------------------------------------------------------------------
# Cloud Monitoring custom-metric permissions for the service account
# ---------------------------------------------------------------------------
resource "google_service_account_iam_member" "monitoring_writer" {
  service_account_id = google_service_account.drift_check.name
  role               = "roles/monitoring.metricWriter"
  member             = "serviceAccount:${google_service_account.drift_check.email}"
}

resource "google_service_account_iam_member" "pubsub_publisher" {
  service_account_id = google_service_account.drift_check.name
  role               = "roles/pubsub.publisher"
  member             = "serviceAccount:${google_service_account.drift_check.email}"
}

# ---------------------------------------------------------------------------
# Alert policy: fire when any trait drift exceeds threshold
# ---------------------------------------------------------------------------
resource "google_monitoring_alert_policy" "ocean_drift_alert" {
  display_name = "OCEAN behavioral drift detected"
  combiner     = "OR"
  conditions {
    display_name = "Trait drift exceeds threshold"
    condition_threshold {
      filter     = 'metric.type="custom.googleapis.com/ocean_drift/delta"'
      comparison = "COMPARISON_GT"
      threshold  = var.drift_threshold
      duration   = "60s"
      aggregations {
        alignment_period   = "60s"
        per_series_aligner = "ALIGN_MAX"
        cross_series_reducer = "REDUCE_MAX"
        group_by_fields    = ["metric.labels.trait"]
      }
    }
  }
  notification_channels = []
  alert_strategy {
    notification_rate_limit {
      period = "3600s"
    }
    auto_close = "3600s"
  }
}

# ---------------------------------------------------------------------------
# Outputs
# ---------------------------------------------------------------------------
