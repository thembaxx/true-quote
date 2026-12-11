output "service_url" {
  value       = google_cloud_run_v2_service.drift_check.uri[0]
  description = "Cloud Run service URL (used as Cloud Scheduler audience)"
}

output "baseline_bucket" {
  value = google_storage_bucket.baseline.name
}

output "drift_alert_topic" {
  value = google_pubsub_topic.drift_alerts.name
}

output "scheduler_job" {
  value = google_cloud_scheduler_job.daily_drift_check.name
}
