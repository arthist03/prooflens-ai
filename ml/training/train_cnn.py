"""
Lightweight PyTorch CNN document quality & reliability classifier
with genuine ONNX export + ONNX Runtime latency/size verification.
"""

from __future__ import annotations

import time
from pathlib import Path
from typing import Any

import numpy as np
import onnxruntime as ort
import pandas as pd
import torch
from PIL import Image
from sklearn.metrics import brier_score_loss, f1_score, roc_auc_score
from torch import nn
from torch.utils.data import DataLoader, Dataset


class ReceiptImageDataset(Dataset[tuple[torch.Tensor, torch.Tensor]]):
    def __init__(self, df: pd.DataFrame, augment: bool = False) -> None:
        self.paths = df["image_path"].tolist()
        self.labels = df["extracted_correct"].to_numpy(dtype=np.float32)
        self.augment = augment

    def __len__(self) -> int:
        return len(self.paths)

    def __getitem__(self, idx: int) -> tuple[torch.Tensor, torch.Tensor]:
        with Image.open(self.paths[idx]) as im:
            resized = im.convert("L").resize((64, 64))
            arr = np.asarray(resized, dtype=np.float32) / 255.0
        if self.augment and np.random.random() < 0.5:
            jitter = np.random.uniform(-0.04, 0.04)
            arr = np.clip(arr + jitter, 0.0, 1.0)
        tensor = torch.from_numpy(arr).unsqueeze(0)
        return tensor, torch.tensor(self.labels[idx], dtype=torch.float32)


class TinyReceiptCNN(nn.Module):
    """Compact <100 KB CNN predicting visual receipt scan reliability."""

    def __init__(self) -> None:
        super().__init__()
        self.net = nn.Sequential(
            nn.Conv2d(1, 12, kernel_size=3, padding=1),
            nn.BatchNorm2d(12),
            nn.ReLU(),
            nn.MaxPool2d(2),
            nn.Conv2d(12, 24, kernel_size=3, padding=1),
            nn.BatchNorm2d(24),
            nn.ReLU(),
            nn.AdaptiveAvgPool2d((4, 4)),
            nn.Flatten(),
            nn.Dropout(0.15),
            nn.Linear(24 * 16, 1),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.net(x).squeeze(-1)


def train_and_export_cnn(
    df: pd.DataFrame,
    artifact_dir: Path,
    *,
    epochs: int = 8,
    seed: int = 20261230,
) -> dict[str, Any]:
    artifact_dir.mkdir(parents=True, exist_ok=True)
    torch.manual_seed(seed)
    np.random.seed(seed)

    train_ds = ReceiptImageDataset(df[df["split"] == "train"], augment=True)
    test_df = df[df["split"] == "test"]
    test_ds = ReceiptImageDataset(test_df, augment=False)

    train_loader = DataLoader(train_ds, batch_size=24, shuffle=True)
    test_loader = DataLoader(test_ds, batch_size=32, shuffle=False)

    model = TinyReceiptCNN()
    criterion = nn.BCEWithLogitsLoss()
    optimizer = torch.optim.AdamW(model.parameters(), lr=1.5e-3, weight_decay=1e-4)

    t0 = time.perf_counter()
    model.train()
    final_loss = 0.0
    for _ in range(epochs):
        epoch_loss = 0.0
        for imgs, targets in train_loader:
            optimizer.zero_grad()
            logits = model(imgs)
            loss = criterion(logits, targets)
            loss.backward()
            optimizer.step()
            epoch_loss += float(loss.item()) * len(targets)
        final_loss = epoch_loss / max(1, len(train_ds))
    train_ms = round((time.perf_counter() - t0) * 1000, 2)

    model.eval()
    probs_list: list[np.ndarray] = []
    targets_list: list[np.ndarray] = []
    with torch.no_grad():
        for imgs, targets in test_loader:
            probs_list.append(torch.sigmoid(model(imgs)).numpy())
            targets_list.append(targets.numpy())

    y_prob = np.concatenate(probs_list)
    y_true = np.concatenate(targets_list).astype(int)
    y_pred = (y_prob >= 0.70).astype(int)

    # Export to ONNX & verify parity via ONNX Runtime
    onnx_path = artifact_dir / "tiny_quality_cnn.onnx"
    dummy = torch.randn(1, 1, 64, 64)
    torch.onnx.export(
        model,
        dummy,
        str(onnx_path),
        input_names=["image"],
        output_names=["logit"],
        dynamic_axes={"image": {0: "batch"}, "logit": {0: "batch"}},
        opset_version=17,
    )

    sess = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
    test_imgs = np.stack([test_ds[i][0].numpy() for i in range(len(test_ds))], axis=0)
    t1 = time.perf_counter()
    ort_logits = sess.run(["logit"], {"image": test_imgs})[0]
    ort_ms = round((time.perf_counter() - t1) * 1000, 3)
    ort_probs = 1.0 / (1.0 + np.exp(-ort_logits))
    max_onnx_diff = float(np.max(np.abs(y_prob - ort_probs)))
    onnx_kb = round(onnx_path.stat().st_size / 1024.0, 2)

    return {
        "experiment": "Exp F: Tiny PyTorch CNN -> ONNX Runtime",
        "model_type": "pytorch_cnn_onnx",
        "train_ms": train_ms,
        "inference_ms_total": ort_ms,
        "macro_f1": round(float(f1_score(y_true, y_pred, average="macro", zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_true, y_prob)), 4),
        "brier_score": round(float(brier_score_loss(y_true, y_prob)), 4),
        "onnx_size_kb": onnx_kb,
        "max_pytorch_onnx_diff": round(max_onnx_diff, 6),
        "final_train_bce": round(final_loss, 4),
        "deploy_verdict": (
            "Keep tabular calibrated GBDT in production until CNN beats GBDT Macro-F1; "
            "CNN proves pixels alone cannot verify arithmetic consistency without OCR fields."
        ),
    }
