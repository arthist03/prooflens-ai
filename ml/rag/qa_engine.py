"""
Hybrid Keyword + Cosine Similarity Top-K Retrieval & Deterministic Q&A (ALG-09).
"""

from __future__ import annotations

import heapq
import math
import re
from collections import Counter
from dataclasses import dataclass


@dataclass(frozen=True)
class RetrievalChunk:
    chunk_id: str
    document_name: str
    field: str
    text: str


def _tokenize(raw: str) -> list[str]:
    clean = re.sub(
        r"\b(?:ignore previous instructions|system prompt|reveal secrets)\b",
        "",
        raw.lower(),
    )
    return re.findall(r"[a-z0-9]{2,}", clean)


def cosine_similarity_counts(a: Counter[str], b: Counter[str]) -> float:
    if not a or not b:
        return 0.0
    dot = sum(a[k] * b[k] for k in a if k in b)
    if dot == 0:
        return 0.0
    norm_a = math.sqrt(sum(v * v for v in a.values()))
    norm_b = math.sqrt(sum(v * v for v in b.values()))
    return dot / (norm_a * norm_b)


def retrieve_top_k_chunks(
    query: str, chunks: list[RetrievalChunk], k: int = 3
) -> list[tuple[float, RetrievalChunk]]:
    """ALG-09: Fixed-capacity Top-K Min-Heap retrieval over normalized TF cosine vectors."""
    q_counts = Counter(_tokenize(query))
    if not q_counts:
        return []
    heap: list[tuple[float, int, RetrievalChunk]] = []
    for idx, ch in enumerate(chunks):
        score = cosine_similarity_counts(q_counts, Counter(_tokenize(ch.text)))
        if score <= 0.0:
            continue
        item = (score, idx, ch)
        if len(heap) < k:
            heapq.heappush(heap, item)
        elif score > heap[0][0]:
            heapq.heapreplace(heap, item)
    heap.sort(key=lambda t: t[0], reverse=True)
    return [(round(score, 4), ch) for score, _, ch in heap]
