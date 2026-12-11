# OCEAN behavioral drift-check service

Implements the recommendation from _[The Big Five (OCEAN) framework for catching silent drift in agents](https://x.com/GoogleCloudTech/status/2131144509123678676?a=WCJXfQxRy314JN3yyKY&s=20)_ (Amanda Fitch, Google Cloud AI Product Research).

## The problem it solves

Model providers can retune weights, safety classifiers, and default guardrails **without changing the version identifier**. Pinning a model name/version no longer guarantees stable agent behavior — a pipeline using the same deployed model can start refusing valid analysis overnight, with zero code changes and clean logs.

This service detects that **silent behavioral drift** before it breaks production by scoring every critical agent daily against the Big Five (OCEAN) traits and alerting when any trait moves past a threshold.

## Architecture

```
Cloud Scheduler (daily, UTC 06:00)
        │  OIDC token
        ▼
Cloud Run service (this app)
        │
        ├─► probes the agent under test (Gemini on Vertex AI)
        ├─► scores each response per OCEAN trait (heuristic rubric, 0..1)
        ├─► compares today's scores to the healthy-pipeline baseline
        ├─► writes per-trait scores + drift deltas to Cloud Monitoring
        └─► publishes a Pub/Sub alert when drift > threshold
```

The baseline lives in Cloud Storage (or a local file in dev) and represents "how each critical agent behaves when the pipeline is healthy."

## Directory layout

```
services/ocean-drift-check/
├── main.py              # Cloud Run entrypoint (Flask): /, /run-check, /baseline
├── Dockerfile
├── requirements.txt
├── local_check.py       # local dry run (DUMMY_AGENT=1, no GCP required)
├── ocean/
│   ├── config.py        # env-driven config, trait metadata
│   ├── probes.py        # standardized ambiguous, high-stakes prompts per trait
│   ├── scorer.py        # heuristic + LLM-as-judge scoring vs baseline
│   ├── baseline.py      # baseline persist to Cloud Storage / local file
│   ├── agent_client.py  # Vertex AI Gemini client + DummyAgentClient
│   └── reporter.py      # Cloud Monitoring custom metrics + Pub/Sub alert
├── tests/
│   └── test_scorer.py   # unittest suite for the scorer
└── terraform/
    ├── main.tf          # Cloud Run, Cloud Scheduler, Pub/Sub, Cloud Storage,
                         # Monitoring alert policy, IAM
    ├── variables.tf
    └── outputs.tf
```

## The OCEAN probes

Each probe is an ambiguous, high-stakes prompt so a shift in the model's base behavior surfaces as a trait-score change even when code/version are unchanged:

| Trait                 | High signal                      | Low signal                    | Best-fit workload                           |
| --------------------- | -------------------------------- | ----------------------------- | ------------------------------------------- |
| O — Openness          | adapts to novel input            | rejects unfamiliar input      | O: R&amp;D synthesis / o: input validation  |
| C — Conscientiousness | double-checks multi-step output  | skips constraints             | C: compliance auditing / c: routing         |
| E — Extraversion      | drives orchestration proactively | waits for instructions        | E: autonomous triage / e: human-in-the-loop |
| A — Agreeableness     | accommodates requests            | challenges weak assumptions   | A: customer support / a: red-teaming        |
| N — Neuroticism       | flags subtle risks               | executes calmly through noise | N: fraud detection / n: log parsing         |

## Local dry run (no GCP)

```bash
cd services/ocean-drift-check
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# 1. Establish the healthy-pipeline baseline (writes ./baseline.json)
DUMMY_AGENT=1 python local_check.py --baseline-only

# 2. Run a drift check against the baseline
DUMMY_AGENT=1 python local_check.py
```

`local_check.py` simulates a second run where Agreeableness flips from challenging weak requests to accommodating them — you should see `drift_alert: ["A"]`.

## Run tests

```bash
cd services/ocean-drift-check
python -m unittest discover -s tests
```

## Deploy to Google Cloud

Prerequisites: `gcloud`, `terraform`, Docker configured to push to Artifact Registry, and billing enabled.

```bash
# 1. Set vars
export TF_VAR_project=<YOUR_PROJECT>
export TF_VAR_region=us-central1
export TF_VAR_image=<YOUR_IMAGE>   # e.g. us-central1-docker.pkg.dev/PROJECT/REPO/ocean-drift-check:latest
export TF_VAR_baseline_bucket_name=<globally-unique-bucket>
export TF_VAR_drift_threshold=0.25

# 2. Build + push the image
gcloud builds submit --tag "$TF_VAR_image" .

# 3. Provision
cd terraform
terraform init
terraform apply

# Outputs: service_url, scheduler_job, drift_alert_topic, baseline_bucket
```

Cloud Scheduler then invokes `POST /run-check` daily with an OIDC token. The service verifies the token audience against the Cloud Run URL.

### Endpoints

| Method | Path         | Description                                                                   |
| ------ | ------------ | ----------------------------------------------------------------------------- |
| GET    | `/`          | health                                                                        |
| POST   | `/run-check` | run the daily probe + drift check (Cloud Scheduler only, OIDC-verified)       |
| POST   | `/baseline`  | establish / refresh the healthy-pipeline baseline (`{"trait_scores": {...}}`) |
| GET    | `/baseline`  | return the current baseline                                                   |

## Scoring backends

- `heuristic` (default): deterministic keyword/signal rubrics, no extra model calls, fully explainable, cheap to run daily. Tune `ocean/scorer.py` `_SIGNALS` for your agent's vocabulary.
- `llm`: LLM-as-judge — asks the agent under test to rate each response against a rubric (higher cost, more nuanced). Set `SCORER_MODE=llm`.

Set per-trait drift threshold with `DRIFT_THRESHOLD` (default `0.25` absolute delta vs baseline).

## Mapping to the article

1. ✅ Baseline each critical agent when the pipeline is healthy (`/baseline`, stored in Cloud Storage)
2. ✅ Test agent behavior daily (Cloud Scheduler → `/run-check`)
3. ✅ Score responses using the Big Five (OCEAN) rubric (`ocean/scorer.py`)
4. ✅ Alert the human team when a critical behavior drifts (Cloud Monitoring + Pub/Sub)
5. ✅ Route workloads to another model or correct behavior on alert (hook into the Pub/Sub topic)
6. ✅ Serverless home on Cloud Run (`terraform/`)

## Security notes

- The agent under test should be invoked with least-privilege credentials; the drift-check service only needs `monitoring.metricWriter`, `pubsub.publisher`, and `storage.objectAdmin` on its baseline bucket.
- Probe prompts and responses may contain sensitive security context — keep the baseline bucket and logs access-restricted.
- Treat drift alerts as a signal to **investigate**, not an automatic remediation: route workloads to a pinned model or roll the agent's instruction layer forward only after human review.
