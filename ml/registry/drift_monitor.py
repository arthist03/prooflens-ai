"""
MLOps Feature & Calibration Drift Monitor.
Computes Population Stability Index (PSI) and Kolmogorov-Smirnov p-values
without storing or logging raw user financial contents.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np
from scipy.stats import ks_2samp


def compute_psi(expected: np.ndarray, actual: np.ndarray, bins: int = 10) -> float:
    """Calculate Population Stability Index between baseline and incoming feature distributions."""
    quantiles = np.linspace(0, 100, bins + 1)
    edges = np.unique(np.percentile(expected, quantiles))
    if len(edges) < 2:
        return 0.0
    exp_counts, _ = np.histogram(expected, bins=edges)
    act_counts, _ = np.histogram(actual, bins=edges)
    exp_pct = np.clip(exp_counts / max(1, exp_counts.sum()), 1e-4, 1.0)
    act_pct = np.clip(act_counts / max(1, act_counts.sum()), 1e-4, 1.0)
    psi = float(np.sum((act_pct - exp_pct) * np.log(act_pct / exp_pct)))
    return round(psi, 5)


def evaluate_batch_drift(
    baseline_features: dict[str, np.ndarray],
    incoming_features: dict[str, np.ndarray],
) -> dict[str, Any]:
    report: dict[str, Any] = {"features": {}, "overall_status": "stable"}
    max_psi = 0.0
    for name, base_vals in baseline_features.items():
        if name not in incoming_features:
            continue
        inc_vals = incoming_features[name]
        psi = compute_psi(base_vals, inc_vals)
        ks_stat, p_val = ks_2samp(base_vals, inc_vals)
        max_psi = max(max_psi, psi)
        status = (
            "significant_drift" if psi >= 0.25 else "moderate_drift" if psi >= 0.10 else "stable"
        )
        report["features"][name] = {
            "psi": psi,
            "ks_statistic": round(float(ks_stat), 4),
            "ks_p_value": round(float(p_val), 5),
            "status": status,
        }
    if max_psi >= 0.25:
        report["overall_status"] = "retrain_recommended"
    elif max_psi >= 0.10:
        report["overall_status"] = "monitor_closely"
    return report


def register_model_manifest(registry_path: Path, model_card: dict[str, Any]) -> None:
    registry_path.parent.mkdir(parents=True, exist_ok=True)
    registry: list[dict[str, Any]] = []
    if registry_path.exists():
        registry = json.loads(registry_path.read_text(encoding="utf-8"))
    registry = [
        r for r in registry if not (r.get("name") == model_card["name"] and r.get("version") == model_card["version"])
    ]
    registry.append(model_card)
    registry_path.write_text(json.dumps(registry, indent=2), encoding="utf-8")
