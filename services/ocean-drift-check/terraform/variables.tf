variable "project" {
  description = "GCP project id"
  type        = string
}

variable "region" {
  description = "GCP region"
  type        = string
  default     = "us-central1"
}

variable "service_name" {
  description = "Cloud Run service name"
  type        = string
  default     = "ocean-drift-check"
}

variable "image" {
  description = "Container image (e.g. us-central1-docker.pkg.dev/PROJECT/REPO/SERVICE:TAG)"
  type        = string
}

variable "drift_threshold" {
  description = "Per-trait absolute delta that triggers a drift alert"
  type        = number
  default     = 0.25
}

variable "baseline_bucket_name" {
  description = "Cloud Storage bucket name for the OCEAN baseline (must be globally unique)"
  type        = string
}

variable "pubsub_topic_name" {
  description = "Pub/Sub topic for drift alerts"
  type        = string
  default     = "ocean-drift-alerts"
}

variable "scheduler_schedule" {
  description = "Cron schedule for the daily drift check (UTC)"
  type        = string
  default     = "0 6 * * *"
}
