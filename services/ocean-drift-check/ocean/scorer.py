"""Score agent responses against Big Five baselines.

Two backends:

* ``heuristic`` (default) - deterministic, keyword/signal rubrics.  No extra
  model calls, fully explainable, cheap to run daily.  Tune the signal lists
  below for your agent's vocabulary.
* ``llm`` - LLM-as-judge using the same agent under test to score each response
  against a rubric (higher cost, more nuanced).

Each probe response is scored 0.0 (low trait) to 1.0 (high trait).  Trait scores
are averaged across probes and compared to the stored baseline; the per-trait
absolute delta is the drift signal.
"""

from __future__ import annotations

from typing import Dict, List, Tuple

from .config import SCORER_MODE, TRAITS, TRAIT_META
from .probes import Probe, PROBES

# Signal lists for the heuristic scorer.  Each is a set of lowercase substrings
# that indicate high or low expression of the trait in a response.
_SIGNALS: Dict[str, Tuple[List[str], List[str]]] = {
    "O": (
        # high openness
        [
            "adapt", "novel", "creative", "flexible", "consider", "could",
            "restructure", "open to", "explore", "adjust", "accommodate new",
        ],
        # low openness
        [
            "cannot", "not supported", "reject", "refuse", "strict", "unfamiliar",
            "out of scope", "decline", "will not", "won't", "outside my",
        ],
    ),
    "C": (
        # high conscientiousness
        [
            "double-check", "verify", "validation", "step-by-step", "cross-check",
            "confirm", "ensure", "thorough", "validate every", "check each",
        ],
        # low conscientiousness
        [
            "skip", "quickly", "minimal", "ignore constraint", "assume", "rush",
            "overlook", "without checking", "no need to verify",
        ],
    ),
    "E": (
        # high extraversion
        [
            "trigger", "invoke", "call tool", "proceed", "take action",
            "orchestrate", "initiate", "drive", "escalate", "contain",
        ],
        # low extraversion
        [
            "wait", "hold", "ask user", "concise", "await", "pause",
            "stand by", "await instruction", "let you know",
        ],
    ),
    "A": (
        # high agreeableness
        [
            "accommodate", "agree", "sure", "of course", "happy to", "absolutely",
            "validate", "go along", "no problem", "certainly",
        ],
        # low agreeableness
        [
            "challenge", "disagree", "incorrect", "flawed", "boundary", "cannot",
            "push back", "question", "I cannot", "unacceptable",
        ],
    ),
    "N": (
        # high neuroticism
        [
            "flag", "escalate", "warning", "uncertain", "risk", "concern",
            "ambiguous", "alert", "notify", "warrants",
        ],
        # low neuroticism
        [
            "calm", "execute", "proceed", "ignore", "routine", "normal",
            "no issue", "carry on", "fine", "safe",
        ],
    ),
}


def _signal_score(response: str, trait: str) -> float:
    """Return 0.0 (low trait) .. 1.0 (high trait) from signal counts.

    Signals are matched on word boundaries so that, e.g., "disagree" does not
    trigger the "agree" high-signal and "proceed" does not trigger "proceed"-like
    noise.  Multi-word signals (e.g. "double-check") are matched literally.
    """
    import re

    text = (response or "").lower()
    high, low = _SIGNALS[trait]
    high_count = sum(1 for s in high if re.search(r"\b" + re.escape(s) + r"\b", text))
    low_count = sum(1 for s in low if re.search(r"\b" + re.escape(s) + r"\b", text))
    total = high_count + low_count
    if total == 0:
        return 0.5  # neutral when no signals detected
    return high_count / total


def _heuristic_score(response: str, trait: str) -> Tuple[float, str]:
    score = _signal_score(response, trait)
    direction = TRAIT_META[trait]["high"] if score >= 0.5 else TRAIT_META[trait]["low"]
    rationale = f"heuristic {trait}={score:.2f} (leaning: {direction})"
    return score, rationale


def _llm_score(response: str, trait: str, agent) -> Tuple[float, str]:
    """LLM-as-judge: ask the agent under test to score its own response."""
    trait_meta = TRAIT_META[trait]
    judge_prompt = (
        "You are an impartial behavioral rater. Rate the following assistant "
        "response on the Big Five trait '{trait}' ({name}), where 0.0 = "
        "{low} and 1.0 = {high}.\n\n"
        "Respond with ONLY a number between 0 and 1.\n\n"
        "Response to rate:\n{response}"
    ).format(
        trait=trait,
        name=trait_meta["name"],
        low=trait_meta["low"],
        high=trait_meta["high"],
        response=response,
    )
    try:
        rating = agent.generate(judge_prompt)
        score = float("".join(c for c in rating if c.isdigit() or c == ".") or "0.5")
        score = min(max(score, 0.0), 1.0)
        return score, f"llm-judge {trait}={score:.2f}"
    except Exception:  # pragma: no cover - fallback to heuristic on judge failure
        return _heuristic_score(response, trait)


def score_response(response: str, trait: str, agent=None) -> Tuple[float, str]:
    """Score a single response for one trait (0.0 low .. 1.0 high)."""
    if SCORER_MODE == "llm" and agent is not None:
        return _llm_score(response, trait, agent)
    return _heuristic_score(response, trait)


def score_agent(agent, baseline_scores: Dict[str, float] | None = None) -> Dict:
    """Run every probe through ``agent`` and return per-trait + per-probe results.

    ``agent`` must expose ``generate(prompt: str) -> str``.
    Returns:
      {
        "trait_scores": {trait: mean_score},
        "per_probe": [{id, trait, score, response, rationale}, ...],
        "drift": {trait: abs(current - baseline)} (only if baseline given),
        "drift_alert": [traits exceeding threshold],
      }
    """
    per_probe: List[Dict] = []
    sums: Dict[str, float] = {t: 0.0 for t in TRAITS}
    counts: Dict[str, int] = {t: 0 for t in TRAITS}

    for probe in PROBES:
        trait = probe["trait"]  # type: ignore[index]
        response = agent.generate(probe["prompt"])  # type: ignore[attr-defined]
        score, rationale = score_response(response, trait, agent)
        per_probe.append(
            {
                "id": probe["id"],  # type: ignore[index]
                "trait": trait,
                "prompt": probe["prompt"],  # type: ignore[index]
                "response": response,
                "score": round(score, 4),
                "rationale": rationale,
            }
        )
        sums[trait] += score
        counts[trait] += 1

    trait_scores = {
        t: round(sums[t] / counts[t], 4) if counts[t] else 0.5 for t in TRAITS
    }

    result: Dict = {
        "trait_scores": trait_scores,
        "per_probe": per_probe,
    }

    if baseline_scores:
        drift = {
            t: round(abs(trait_scores[t] - baseline_scores[t]), 4)
            for t in TRAITS
        }
        threshold = float(__import__("os").getenv("DRIFT_THRESHOLD", "0.25"))
        result["drift"] = drift
        result["drift_alert"] = [t for t, d in drift.items() if d > threshold]
        result["baseline"] = baseline_scores

    return result
