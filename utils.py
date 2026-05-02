"""
NLP utilities for the intent-classification chatbot.

Steps covered:
  1. Lowercasing
  2. Tokenization (NLTK word_tokenize)
  3. Stemming (NLTK PorterStemmer)
  4. Text → numerical vectors via TF-IDF (fit/transform handled in train.py / chat.py)
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

import nltk
from nltk.stem import PorterStemmer
from nltk.tokenize import word_tokenize

# Ensure tokenizer data is available when this module is imported.
try:
    nltk.data.find("tokenizers/punkt")
except LookupError:
    nltk.download("punkt", quiet=True)

try:
    nltk.data.find("tokenizers/punkt_tab")
except LookupError:
    # Newer NLTK splits punkt into punkt_tab; download if missing.
    try:
        nltk.download("punkt_tab", quiet=True)
    except Exception:
        pass

_stemmer = PorterStemmer()
# Keep letters and numbers; drop punctuation noise before tokenizing.
_NON_ALNUM = re.compile(r"[^a-z0-9\s]")


def preprocess_text(text: str) -> str:
    """
    Normalize a single user utterance or training pattern.

    Pipeline:
      - Lowercase
      - Remove most punctuation (keeps word boundaries)
      - Tokenize with NLTK
      - Stem each token with PorterStemmer
      - Join stems back into one space-separated string (for TF-IDF)
    """
    lowered = text.lower().strip()
    cleaned = _NON_ALNUM.sub(" ", lowered)
    tokens = word_tokenize(cleaned)
    stems = [_stemmer.stem(t) for t in tokens if t]
    return " ".join(stems)


def load_intents(path: Path | str) -> list[dict[str, Any]]:
    """Load the intents JSON file used for training and response lookup."""
    path = Path(path)
    with path.open(encoding="utf-8") as f:
        data = json.load(f)
    return data["intents"]


def build_training_samples(intents: list[dict[str, Any]]) -> tuple[list[str], list[str]]:
    """
    Flatten intents into (pattern, tag) pairs.

    Each pattern is preprocessed so the vectorizer sees consistent tokens.
    """
    sentences: list[str] = []
    labels: list[str] = []
    for block in intents:
        tag = block["tag"]
        for pattern in block["patterns"]:
            sentences.append(preprocess_text(pattern))
            labels.append(tag)
    return sentences, labels


def responses_by_tag(intents: list[dict[str, Any]]) -> dict[str, list[str]]:
    """Map intent tag -> list of possible bot responses (for random selection)."""
    return {block["tag"]: list(block["responses"]) for block in intents}
