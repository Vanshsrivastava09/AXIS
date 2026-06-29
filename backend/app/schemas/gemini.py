from pydantic import BaseModel
from typing import Any, Dict, Optional


class GeminiGenerateRequest(BaseModel):
    prompt: str
    max_tokens: Optional[int] = 1024
    temperature: Optional[float] = 0.0
    stream: Optional[bool] = False
    stop: Optional[Any] = None
    top_p: Optional[float] = None


class GeminiGenerateResponse(BaseModel):
    text: str
    raw: Dict[str, Any]


class GeminiStreamChunk(BaseModel):
    text: str
    done: bool = False
    raw: Optional[Dict[str, Any]] = None
