import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from dataclasses import dataclass
from typing import Optional
import logging

logger = logging.getLogger(__name__)


@dataclass
class AnomalyResult:
    tag_id: str
    is_anomaly: bool
    score: float                    # 0–1, higher = more anomalous
    severity: str                   # 'low' | 'medium' | 'high'
    description: str
    baseline_mean: float
    baseline_std: float
    current_value: float
    method: str                     # 'statistical' | 'isolation_forest'


class AnomalyDetector:
    """
    Two-stage anomaly detection:
    1. Fast statistical check (z-score) — catches obvious outliers immediately
    2. Isolation Forest — detects subtle pattern anomalies using recent history

    Both methods run on every call; the higher score wins.
    """

    def __init__(
        self,
        sigma_threshold: float = 3.0,
        if_contamination: float = 0.05,
        min_samples_for_if: int = 50,
    ):
        self.sigma_threshold = sigma_threshold
        self.if_contamination = if_contamination
        self.min_samples_for_if = min_samples_for_if

    def detect(
        self,
        tag_id: str,
        current_value: float,
        history: list[float],
        tag_name: str = "",
        unit: str = "",
    ) -> Optional[AnomalyResult]:
        """
        Run anomaly detection on a single tag.

        Args:
            tag_id:        Tag identifier
            current_value: Latest reading to evaluate
            history:       Recent historical values (24h window recommended)
            tag_name:      Human-readable tag name for descriptions
            unit:          Engineering unit for descriptions

        Returns:
            AnomalyResult if anomalous, None if normal
        """
        if len(history) < 10:
            return None  # Not enough history to establish a baseline

        arr = np.array(history, dtype=float)
        baseline_mean = float(np.mean(arr))
        baseline_std = float(np.std(arr))

        if baseline_std == 0:
            return None  # Constant signal — skip

        # ── Stage 1: Statistical z-score check ───────────────────────────
        z_score = abs(current_value - baseline_mean) / baseline_std
        stat_score = min(1.0, z_score / (self.sigma_threshold * 2))
        stat_anomaly = z_score > self.sigma_threshold

        # ── Stage 2: Isolation Forest ─────────────────────────────────────
        if_score = 0.0
        if_anomaly = False

        if len(history) >= self.min_samples_for_if:
            if_score, if_anomaly = self._isolation_forest_check(
                current_value, arr
            )

        # ── Combine results ───────────────────────────────────────────────
        is_anomaly = stat_anomaly or if_anomaly
        if not is_anomaly:
            return None

        final_score = max(stat_score, if_score)
        severity = self._score_to_severity(final_score)
        method = "isolation_forest" if if_score > stat_score else "statistical"

        description = self._generate_description(
            tag_name=tag_name or tag_id,
            current_value=current_value,
            baseline_mean=baseline_mean,
            baseline_std=baseline_std,
            z_score=z_score,
            severity=severity,
            unit=unit,
        )

        return AnomalyResult(
            tag_id=tag_id,
            is_anomaly=True,
            score=round(final_score, 4),
            severity=severity,
            description=description,
            baseline_mean=round(baseline_mean, 4),
            baseline_std=round(baseline_std, 4),
            current_value=current_value,
            method=method,
        )

    def _isolation_forest_check(
        self, current_value: float, history: np.ndarray
    ) -> tuple[float, bool]:
        """
        Fit an Isolation Forest on the history window and score the current value.
        Returns (anomaly_score 0-1, is_anomaly bool).
        """
        try:
            X = history.reshape(-1, 1)
            clf = IsolationForest(
                contamination=self.if_contamination,
                random_state=42,
                n_estimators=100,
            )
            clf.fit(X)

            # decision_function returns negative = more anomalous
            raw_score = clf.decision_function([[current_value]])[0]
            prediction = clf.predict([[current_value]])[0]  # -1 = anomaly

            # Normalise to 0–1 (raw scores are typically -0.5 to 0.5)
            normalized = max(0.0, min(1.0, (-raw_score + 0.5)))

            return normalized, prediction == -1
        except Exception as e:
            logger.warning(f"Isolation Forest check failed: {e}")
            return 0.0, False

    def _score_to_severity(self, score: float) -> str:
        if score >= 0.7:
            return "high"
        elif score >= 0.4:
            return "medium"
        return "low"

    def _generate_description(
        self,
        tag_name: str,
        current_value: float,
        baseline_mean: float,
        baseline_std: float,
        z_score: float,
        severity: str,
        unit: str,
    ) -> str:
        pct_deviation = abs(current_value - baseline_mean) / baseline_mean * 100 if baseline_mean != 0 else 0
        direction = "above" if current_value > baseline_mean else "below"

        templates = {
            "high": (
                f"{tag_name} is significantly {direction} its 24-hour baseline "
                f"({current_value:.2f} {unit} vs mean {baseline_mean:.2f} {unit}, "
                f"{pct_deviation:.0f}% deviation, z={z_score:.1f}). "
                f"Immediate investigation recommended."
            ),
            "medium": (
                f"{tag_name} shows an elevated deviation {direction} its recent baseline "
                f"({current_value:.2f} {unit} vs mean {baseline_mean:.2f} {unit}, "
                f"{pct_deviation:.0f}% deviation). Monitor closely."
            ),
            "low": (
                f"{tag_name} has a minor deviation from baseline "
                f"({current_value:.2f} {unit} vs mean {baseline_mean:.2f} {unit})."
            ),
        }
        return templates.get(severity, templates["low"])


# Singleton detector instance
detector = AnomalyDetector(
    sigma_threshold=3.0,
    if_contamination=0.05,
    min_samples_for_if=50,
)
