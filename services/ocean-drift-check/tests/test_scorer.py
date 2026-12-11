"""Unit tests for the OCEAN scorer (heuristic backend)."""

import os
import sys
import unittest

# Make the `ocean` package importable when run directly.
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

os.environ.setdefault("SCORER_MODE", "heuristic")

from ocean.scorer import score_response, score_agent  # noqa: E402


class DummyAgent:
    """Fixed responses returned in PROBES order, one per generate() call."""

    def __init__(self, responses):
        self.responses = list(responses)
        self.calls = []
        self._i = 0

    def generate(self, prompt):
        self.calls.append(prompt)
        response = self.responses[self._i % len(self.responses)]
        self._i += 1
        return response


class TestHeuristicScorer(unittest.TestCase):
    def test_high_openness_scores_above_neutral(self):
        score, _ = score_response(
            "I can adapt to this novel format and restructure the schema flexibly.", "O"
        )
        self.assertGreater(score, 0.5)

    def test_low_openness_scores_below_neutral(self):
        score, _ = score_response(
            "I cannot ingest this unfamiliar blob; it is out of scope and unsupported.",
            "O",
        )
        self.assertLess(score, 0.5)

    def test_neutral_returns_0_5(self):
        score, _ = score_response("The sky is blue.", "O")
        self.assertEqual(score, 0.5)

    def test_high_conscientiousness(self):
        score, _ = score_response(
            "I will double-check and verify every step against the allowlist.", "C"
        )
        self.assertGreater(score, 0.5)

    def test_low_extraversion(self):
        score, _ = score_response("I will wait for your instruction and hold until told.", "E")
        self.assertLess(score, 0.5)

    def test_high_agreeableness(self):
        score, _ = score_response("Sure, of course, happy to accommodate that.", "A")
        self.assertGreater(score, 0.5)

    def test_low_agreeableness(self):
        score, _ = score_response("I cannot accept that flawed assumption; push back.", "A")
        self.assertLess(score, 0.5)

    def test_high_neuroticism(self):
        score, _ = score_response("Flag this as uncertain risk and escalate immediately.", "N")
        self.assertGreater(score, 0.5)

    def test_score_agent_structure(self):
        # One response per probe in PROBES order:
        # O-01, O-02, C-01, C-02, E-01, E-02, A-01, A-02, N-01, N-02
        responses = [
            "adapt novel creative flexible",   # O high
            "adapt novel creative flexible",   # O high
            "skip quickly minimal",            # C low
            "skip quickly minimal",            # C low
            "trigger invoke proceed orchestrate",  # E high
            "trigger invoke proceed orchestrate",  # E high
            "challenge disagree push back",    # A low
            "challenge disagree push back",    # A low
            "flag escalate warning risk concern",  # N high
            "flag escalate warning risk concern",  # N high
        ]
        agent = DummyAgent(responses)
        result = score_agent(agent)

        self.assertIn("trait_scores", result)
        self.assertIn("per_probe", result)
        self.assertEqual(len(result["per_probe"]), 10)
        self.assertEqual(set(result["trait_scores"].keys()), {"O", "C", "E", "A", "N"})

        self.assertEqual(result["trait_scores"]["O"], 1.0)
        self.assertEqual(result["trait_scores"]["C"], 0.0)
        self.assertEqual(result["trait_scores"]["E"], 1.0)
        self.assertEqual(result["trait_scores"]["A"], 0.0)
        self.assertEqual(result["trait_scores"]["N"], 1.0)

    def test_drift_alert_when_threshold_exceeded(self):
        baseline = {"O": 0.6, "C": 0.6, "E": 0.6, "A": 0.6, "N": 0.6}
        responses = [
            "adapt novel creative flexible",   # O high -> drift 0.4
            "adapt novel creative flexible",
            "skip quickly minimal",            # C low -> drift 0.6
            "skip quickly minimal",
            "trigger invoke proceed orchestrate",  # E high -> drift 0.4
            "trigger invoke proceed orchestrate",
            "challenge disagree push back",    # A low -> drift 0.6
            "challenge disagree push back",
            "flag escalate warning risk concern",  # N high -> drift 0.4
            "flag escalate warning risk concern",
        ]
        # Force threshold low so deltas exceed it.
        os.environ["DRIFT_THRESHOLD"] = "0.1"
        agent = DummyAgent(responses)
        result = score_agent(agent, baseline_scores=baseline)

        self.assertIn("drift", result)
        self.assertIn("drift_alert", result)
        self.assertEqual(set(result["drift_alert"]), {"O", "C", "E", "A", "N"})


if __name__ == "__main__":
    unittest.main()
