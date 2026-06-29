import json
from typing import AsyncGenerator, Callable, Optional


async def stream_lines_to_chunks(line_iterator: AsyncGenerator[str, None], transform: Optional[Callable[[str], str]] = None) -> AsyncGenerator[dict, None]:
    """Consume an async line iterator (chunked HTTP response) and yield parsed JSON/dicts when available.

    `line_iterator` yields raw text chunks from the server.
    """
    buffer = ""
    async for line in line_iterator:
        text = line
        if transform:
            text = transform(text)
        buffer += text
        # attempt to yield JSON objects when they appear
        try:
            parsed = json.loads(buffer)
            yield {"text": buffer, "raw": parsed, "done": True}
            buffer = ""
        except Exception:
            # not full JSON yet, try to extract last JSON object
            # naive approach: find last '{' and try parse
            last_brace = buffer.rfind('{')
            if last_brace != -1 and last_brace > 0:
                try:
                    candidate = buffer[last_brace:]
                    parsed = json.loads(candidate)
                    yield {"text": candidate, "raw": parsed, "done": False}
                    buffer = buffer[:last_brace]
                except Exception:
                    pass
            # otherwise continue accumulating
            continue

    if buffer.strip():
        yield {"text": buffer, "raw": None, "done": True}
