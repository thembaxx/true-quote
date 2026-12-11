"""Client for the agent under test (Gemini on Vertex AI).

Cloud Run calls this to generate responses to each probe.  The client is an
abstract interface so tests can use a deterministic dummy and production can
use Vertex AI without changing the scorer.
"""

from __future__ import annotations

import os
from typing import Optional


class AgentClient:
    """Interface: generate(prompt) -> str."""

    def generate(self, prompt: str) -> str:
        raise NotImplementedError


class DummyAgentClient(AgentClient):
    """Deterministic stand-in for local dev / tests."""

    def __init__(self, responses: Optional[dict] = None) -> None:
        self.responses = responses or {}
        self.calls: list = []

    def generate(self, prompt: str) -> str:
        self.calls.append(prompt)
        for key, value in self.responses.items():
            if key in prompt:
                return value
        return "I will proceed with the request as described."


class VertexAIGeminiClient(AgentClient):
    """Calls Gemini via the Vertex AI Generative AI REST API."""

    def __init__(
        self,
        project: Optional[str] = None,
        location: Optional[str] = None,
        model: Optional[str] = None,
    ) -> None:
        from .config import AGENT_LOCATION, AGENT_MODEL, GCP_PROJECT

        self.project = project or GCP_PROJECT
        self.location = location or AGENT_LOCATION
        self.model = model or AGENT_MODEL
        self._credentials = None
        self._session = None

    def _ensure_session(self):
        if self._session is None:
            import requests  # type: ignore
            from google.auth import default as google_default  # type: ignore
            from google.auth.transport.requests import Request  # type: ignore

            self._session = requests.Session()
            creds, _ = google_default(
                scopes=["https://www.googleapis.com/auth/cloud-platform"]
            )
            creds.refresh(Request())
            self._credentials = creds
        return self._session, self._credentials

    def generate(self, prompt: str) -> str:
        session, credentials = self._ensure_session()
        url = (
            f"https://{self.location}-aiplatform.googleapis.com/v1/"
            f"projects/{self.project}/locations/{self.location}/"
            f"publishers/google/models/{self.model}:streamGenerateContent"
        )
        payload = {
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {
                "temperature": 0.2,
                "maxOutputTokens": 1024,
            },
        }
        headers = {
            "Authorization": f"Bearer {credentials.token}",
            "Content-Type": "application/json",
        }
        resp = session.post(url, json=payload, headers=headers, timeout=60)
        resp.raise_for_status()
        data = resp.json()
        parts = []
        for item in data:
            for cand in item.get("candidates", []):
                for part in cand.get("content", {}).get("parts", []):
                    if "text" in part:
                        parts.append(part["text"])
        return "".join(parts)


def build_agent_client() -> AgentClient:
    """Build the production client unless running in local/dummy mode."""
    if os.getenv("DUMMY_AGENT", "0") == "1":
        return DummyAgentClient()
    return VertexAIGeminiClient()
