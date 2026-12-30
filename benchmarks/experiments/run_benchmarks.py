"""
Reproducible ML & Benchmark Runner.
Generates the merchant-disjoint optical corpus, computes EDA stats, runs Experiments A-F,
and exports verified measured outputs to benchmarks/results/latest_benchmark.json
and frontend/public/benchmarks/latest.json.
"""

from __future__ import annotations

import json
import platform
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[2]
ML_DIR = ROOT_DIR / "ml"
if str(ML_DIR) not in sys.path:
    sys.path.insert(0, str(ML_DIR))

from datasets.receipt_corpus import build_benchmark_corpus  # noqa: E402
from training.train_calibration import train_and_evaluate_classical_models  # noqa: E402
from training.train_cnn import train_and_export_cnn  # noqa: E402


def main() -> None:
    corpus_dir = ROOT_DIR / "benchmarks" / "datasets" / "optical_corpus_v1"
    artifact_dir = ROOT_DIR / "ml" / "artifacts"
    results_path = ROOT_DIR / "benchmarks" / "results" / "latest_benchmark.json"
    public_frontend_path = ROOT_DIR / "frontend" / "public" / "benchmarks" / "latest.json"

    df, manifest = build_benchmark_corpus(corpus_dir)

    eda_summary = {
        "missing_values_total": int(df.isna().sum().sum()),
        "blur_levels": [float(x) for x in sorted(df["blur_sigma"].unique().tolist())],
        "mean_brightness": round(float(df["mean_brightness"].mean()), 2),
        "mean_laplacian_sharpness": round(float(df["laplacian_sharpness"].mean()), 2),
        "reliable_class_ratio": round(float(df["extracted_correct"].mean()), 4),
    }

    classical_out = train_and_evaluate_classical_models(df, artifact_dir)
    cnn_out = train_and_export_cnn(df, artifact_dir, epochs=8)

    all_experiments = [*classical_out["experiments"], cnn_out]

    report = {
        "schema_version": "1.0",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "environment": {
            "python": platform.python_version(),
            "platform": platform.platform(),
        },
        "research_question": (
            "Can deterministic verification, image quality features, and calibrated confidence "
            "reduce incorrectly accepted extracted document fields without requiring a substantially larger AI model?"
        ),
        "dataset": {**manifest, "eda": eda_summary},
        "experiments": all_experiments,
        "calibrated_model_card": classical_out["calibrated_model_card"],
        "limitations": [
            "Corpus uses Pillow-rendered grayscale receipt scans across 36 disjoint merchant templates rather than proprietary scanned receipts.",
            "External real-world lighting/wrinkled paper artifacts require further validation against public SROIE/CORD captures.",
            "Confidence calibration guides human review prioritization and never certifies legal validity or fraud absence.",
        ],
    }

    results_path.parent.mkdir(parents=True, exist_ok=True)
    public_frontend_path.parent.mkdir(parents=True, exist_ok=True)
    serialized = json.dumps(report, indent=2)
    results_path.write_text(serialized, encoding="utf-8")
    public_frontend_path.write_text(serialized, encoding="utf-8")
    print(f"Benchmark complete -> {results_path} ({len(all_experiments)} experiments)")


if __name__ == "__main__":
    main()
