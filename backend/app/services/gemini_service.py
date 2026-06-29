import json
from typing import Any, AsyncGenerator, Dict, Optional, Tuple

import httpx

from app.config import settings
from app.utils.json_parsing import JsonParsingError, parse_json_output
from app.utils.rate_limiter import AsyncRateLimiter
from app.utils.retry import async_retry
from app.utils.streaming import stream_lines_to_chunks


class GeminiError(Exception):
    pass


class GeminiConfigurationError(GeminiError):
    pass


class GeminiRequestError(GeminiError):
    pass


class GeminiResponseError(GeminiError):
    pass


class GeminiJSONParseError(GeminiError):
    pass


class GeminiService:
    def __init__(
        self,
        api_key: Optional[str] = None,
        model: Optional[str] = None,
        endpoint: Optional[str] = None,
    ):
        self.api_key = api_key or settings.gemini_api_key
        self.model = model or settings.gemini_model
        self.endpoint = endpoint or settings.gemini_endpoint or "https://api.generativeai.googleapis.com/v1"

        self._rate_limiter = AsyncRateLimiter(qps=settings.gemini_rate_limit_qps)
        self._client = httpx.AsyncClient(timeout=60.0)

    def _headers(self) -> Dict[str, str]:
        if not self.api_key:
            raise GeminiConfigurationError("Gemini API key is not configured")
        return {"Authorization": f"Bearer {self.api_key}", "Content-Type": "application/json"}

    def _url(self, stream: bool = False) -> str:
        # Current implementation uses the same endpoint; streaming may rely on chunked HTTP.
        # AI Studio variants may change this; keep configurable at the router layer if needed.
        return f"{self.endpoint}/{self.model}:generate"

    def _build_payload(
        self,
        prompt: str,
        max_tokens: int,
        temperature: float,
        top_p: Optional[float],
        stop: Optional[Any],
    ) -> Dict[str, Any]:
        if settings.gemini_request_format == "contents_parts":
            # Common AI Studio variant: contents.parts.text
            return {
                "contents": [{"parts": [{"text": prompt}]}],
                "temperature": temperature,
                "maxOutputTokens": max_tokens,
                **({"topP": top_p} if top_p is not None else {}),
                **({"stopSequences": stop} if stop is not None else {}),
            }

        # Default "text" format: prompt-based
        return {
            "prompt": prompt,
            "temperature": temperature,
            "maxOutputTokens": max_tokens,
            **({"topP": top_p} if top_p is not None else {}),
            **({"stopSequences": stop} if stop is not None else {}),
        }

    def _truncate_for_error(self, text: Optional[str]) -> str:
        if not text:
            return ""
        max_chars = max(0, settings.gemini_json_max_capture_chars)
        return text[:max_chars]

    def extract_text(self, payload: Dict[str, Any]) -> str:
        for key in ("text", "output", "content"):
            if isinstance(payload.get(key), str):
                return payload[key]

        candidates = payload.get("candidates")
        if isinstance(candidates, list):
            parts: list[str] = []
            for candidate in candidates:
                content = candidate.get("content") if isinstance(candidate, dict) else None
                content_parts = content.get("parts") if isinstance(content, dict) else None
                if isinstance(content_parts, list):
                    for part in content_parts:
                        if isinstance(part, dict) and isinstance(part.get("text"), str):
                            parts.append(part["text"])
                elif isinstance(candidate, dict) and isinstance(candidate.get("output"), str):
                    parts.append(candidate["output"])
            if parts:
                return "\n".join(parts)

        return json.dumps(payload)

    @async_retry(
        retries=settings.gemini_retries,
        base_delay=settings.gemini_retry_base_delay,
        jitter=settings.gemini_retry_jitter,
        exceptions=(httpx.HTTPError,),
    )
    async def generate(
        self,
        prompt: str,
        max_tokens: int = None,
        temperature: float = None,
        top_p: Optional[float] = None,
        stop: Optional[Any] = None,
        stream: bool = False,
    ) -> Dict[str, Any]:
        if max_tokens is None:
            max_tokens = settings.gemini_max_tokens
        if temperature is None:
            temperature = settings.gemini_temperature

        url = self._url(stream=stream)
        payload = self._build_payload(prompt, max_tokens, temperature, top_p, stop)

        async with self._rate_limiter:
            if stream:
                # For compatibility, non-JSON endpoints may not return a normal dict.
                # The router should call generate_stream for streaming.
                raise GeminiRequestError("Use generate_stream() for stream=True")

            try:
                resp = await self._client.post(url, headers=self._headers(), json=payload)
            except httpx.HTTPError as e:
                raise GeminiRequestError(f"Gemini request failed: {e}") from e

            if resp.status_code >= 400:
                raise GeminiResponseError(f"Gemini error {resp.status_code}: {resp.text}")

            try:
                return resp.json()
            except Exception as e:
                raise GeminiResponseError(f"Gemini response was not valid JSON: {e}") from e

    async def generate_stream(
        self,
        prompt: str,
        max_tokens: int = None,
        temperature: float = None,
        top_p: Optional[float] = None,
        stop: Optional[Any] = None,
    ) -> AsyncGenerator[Dict[str, Any], None]:
        if max_tokens is None:
            max_tokens = settings.gemini_max_tokens
        if temperature is None:
            temperature = settings.gemini_temperature

        url = self._url(stream=True)
        payload = self._build_payload(prompt, max_tokens, temperature, top_p, stop)

        async with self._rate_limiter:
            async with self._client.stream("POST", url, headers=self._headers(), json=payload) as r:
                if r.status_code >= 400:
                    text = await r.aread()
                    raise GeminiResponseError(f"Gemini error {r.status_code}: {text!r}")

                buffer_text = ""
                # We consume text chunks and attempt to parse JSON objects in a streaming-friendly way.
                async for chunk in stream_lines_to_chunks(r.aiter_text()):
                    # streaming util yields {"text": ..., "raw": ..., "done": ...}
                    raw = chunk.get("raw")
                    txt = chunk.get("text", "")

                    if raw is not None and isinstance(raw, dict):
                        buffer_text += str(raw.get("text", "") or "")
                    else:
                        buffer_text += str(txt or "")

                    # If configured, try JSON parse when we believe it's done
                    done = bool(chunk.get("done"))
                    if done and settings.gemini_stream_json_parsing and settings.gemini_stream_json_parsing:
                        try:
                            parsed_json = parse_json_output(buffer_text)
                            yield {"text": buffer_text, "raw": parsed_json, "done": True}
                            continue
                        except JsonParsingError:
                            # fall back to text-only chunk payload
                            pass

                    yield {"text": buffer_text, "raw": raw, "done": done}

    async def generate_json(
        self,
        prompt: str,
        max_tokens: int = None,
        temperature: float = None,
        top_p: Optional[float] = None,
        stop: Optional[Any] = None,
    ) -> Dict[str, Any]:
        out = await self.generate(
            prompt=prompt,
            max_tokens=max_tokens,
            temperature=temperature,
            top_p=top_p,
            stop=stop,
            stream=False,
        )

        text_blob = self.extract_text(out)

        try:
            parsed = parse_json_output(text_blob)
        except JsonParsingError as e:
            raise GeminiJSONParseError(
                f"Failed to parse JSON from Gemini output: {e}. Output (truncated): {self._truncate_for_error(text_blob)}"
            ) from e

        if isinstance(parsed, dict):
            return parsed
        # Wrap non-object JSON
        return {"value": parsed}

    async def close(self):
        await self._client.aclose()
