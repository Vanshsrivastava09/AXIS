import json
import re
from typing import Any, Optional, Tuple, TypeVar

T = TypeVar("T")


class JsonParsingError(Exception):
    pass


_JSON_FENCE_RE = re.compile(r"```(?:json)?\s*([\s\S]*?)\s*```", re.IGNORECASE)
_JSON_BRACE_RE = re.compile(r"\{[\s\S]*\}|\[[\s\S]*\]")


def safe_json_loads(text: str) -> Any:
    """
    Strict JSON parse.
    Raises json.JSONDecodeError if invalid.
    """
    return json.loads(text)


def extract_json_from_text(text: str) -> str:
    """
    Extract a JSON object/array from a text blob.

    Supports:
    - 
```json ... 
``` fences
    - first {...} or [...] span in the text
    """
    if not text or not text.strip():
        raise JsonParsingError("Empty text; cannot extract JSON")

    fenced = _JSON_FENCE_RE.search(text)
    if fenced:
        candidate = fenced.group(1).strip()
        if not candidate:
            raise JsonParsingError("Found JSON fence but content was empty")
        return candidate

    # Try to extract the first likely JSON payload.
    # This is heuristic; Gemini sometimes wraps JSON in extra text.
    brace = _JSON_BRACE_RE.search(text)
    if brace:
        candidate = brace.group(0).strip()
        if not candidate:
            raise JsonParsingError("Extracted JSON candidate was empty")
        return candidate

    raise JsonParsingError("Could not find JSON object/array in text")


def parse_json_output(text: str) -> Any:
    """
    Parse JSON from a model output string.
    Handles code fences and wrapped JSON.
    """
    try:
        # First attempt: direct JSON
        return safe_json_loads(text)
    except Exception:
        pass

    candidate = extract_json_from_text(text)
    try:
        return safe_json_loads(candidate)
    except Exception as e:
        raise JsonParsingError(f"JSON extraction succeeded but parse failed: {e}") from e
