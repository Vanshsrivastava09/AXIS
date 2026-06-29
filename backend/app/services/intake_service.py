from __future__ import annotations

import json
import re
from datetime import date, datetime, timedelta
from typing import Any, Literal

from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.models import Dependency, Task, User
from app.planning import first_action, serialize_task
from app.services.gemini_service import GeminiError, GeminiService
from app.utils.json_parsing import JsonParsingError, parse_json_output


Role = Literal["user", "assistant"]


class IntakeMessage(BaseModel):
    role: Role
    content: str = Field(min_length=1, max_length=4000)


class IntakeTaskDraft(BaseModel):
    goal: str = ""
    deadline: date | None = None
    priority: int | None = Field(default=None, ge=1, le=5)
    estimated_hours: float | None = Field(default=None, ge=0.25, le=40)
    dependencies: list[str] = []
    possible_blockers: list[str] = []


class IntakeChatRequest(BaseModel):
    messages: list[IntakeMessage] = Field(min_length=1, max_length=16)
    follow_up_count: int = Field(default=0, ge=0, le=5)


class IntakeChatResponse(BaseModel):
    message: str
    follow_up_count: int
    task: dict[str, Any] | None = None
    draft: IntakeTaskDraft


REQUIRED_FIELDS = ("goal", "deadline", "priority", "estimated_hours", "dependencies", "possible_blockers")


def _messages_for_prompt(messages: list[IntakeMessage]) -> str:
    return "\n".join(f"{message.role.upper()}: {message.content}" for message in messages)


def _clean_list(value: Any) -> list[str]:
    if value is None:
        return []
    if isinstance(value, str):
        value = [value]
    if not isinstance(value, list):
        return []
    return [str(item).strip() for item in value if str(item).strip()]


def _safe_date(value: Any) -> date | None:
    if isinstance(value, date):
        return value
    if not value:
        return None
    try:
        parsed = date.fromisoformat(str(value)[:10])
    except ValueError:
        return None
    return parsed


def _normalize_draft(raw: dict[str, Any]) -> IntakeTaskDraft:
    priority = raw.get("priority")
    if isinstance(priority, str):
        priority_map = {"low": 2, "medium": 3, "normal": 3, "high": 4, "urgent": 5, "critical": 5}
        priority = priority_map.get(priority.lower(), None)

    try:
        estimated_hours = float(raw.get("estimated_hours")) if raw.get("estimated_hours") is not None else None
    except (TypeError, ValueError):
        estimated_hours = None

    return IntakeTaskDraft(
        goal=str(raw.get("goal") or "").strip(),
        deadline=_safe_date(raw.get("deadline")),
        priority=priority if isinstance(priority, int) and 1 <= priority <= 5 else None,
        estimated_hours=estimated_hours,
        dependencies=_clean_list(raw.get("dependencies")),
        possible_blockers=_clean_list(raw.get("possible_blockers")),
    )


def _missing_fields(draft: IntakeTaskDraft) -> list[str]:
    missing = []
    if not draft.goal:
        missing.append("goal")
    if not draft.deadline:
        missing.append("deadline")
    if draft.priority is None:
        missing.append("priority")
    if draft.estimated_hours is None:
        missing.append("estimated_hours")
    if not draft.dependencies:
        missing.append("dependencies")
    if not draft.possible_blockers:
        missing.append("possible_blockers")
    return missing


def _fallback_draft(messages: list[IntakeMessage]) -> IntakeTaskDraft:
    text = " ".join(message.content for message in messages if message.role == "user").lower()
    goal = "Submit ML assignment" if "ml assignment" in text else messages[0].content.strip()
    priority_match = re.search(r"priority\s*[:=]?\s*([1-5])", text)
    priority = int(priority_match.group(1)) if priority_match else None
    if priority is None and any(word in text for word in ("urgent", "asap", "tonight", "tomorrow")):
        priority = 4
    estimated_hours = None
    hours_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:hours|hour|hrs|hr|h)\b", text)
    candidates = [hours_match.group(1)] if hours_match else re.findall(r"\d+(?:\.\d+)?", text)
    for token in candidates:
        try:
            number = float(token)
        except ValueError:
            continue
        if 0.25 <= number <= 40:
            estimated_hours = number
            break

    deadline = None
    today = date.today()
    if "tomorrow" in text:
        deadline = today + timedelta(days=1)
    elif "tonight" in text or "today" in text:
        deadline = today

    dependencies = []
    if "rubric" in text:
        dependencies.append("rubric")
    if "dataset" in text:
        dependencies.append("dataset")
    if "assignment" in text and not dependencies:
        dependencies.append("assignment brief or rubric")

    blockers = []
    if "debug" in text:
        blockers.append("debugging the notebook")
    if "assignment" in text and not blockers:
        blockers.append("unclear requirements")
    return IntakeTaskDraft(
        goal=goal,
        deadline=deadline,
        priority=priority,
        estimated_hours=estimated_hours,
        dependencies=dependencies,
        possible_blockers=blockers,
    )


def _fallback_question(draft: IntakeTaskDraft, follow_up_count: int) -> str:
    missing = _missing_fields(draft)
    if not missing:
        return "I have enough to create this task. I will structure it now."
    if follow_up_count >= 4:
        return "Last check before I create it: what deadline, priority, time estimate, dependencies, or blocker should I correct?"
    field = missing[0]
    questions = {
        "goal": "What should the finished ML assignment look like when it is ready to submit?",
        "deadline": "When is it due? A date or phrase like tomorrow evening works.",
        "priority": "How important is this from 1 to 5?",
        "estimated_hours": "How many focused hours do you think it will take?",
        "dependencies": "What do you need before you can submit it, such as a rubric, dataset, notes, code, or portal access?",
        "possible_blockers": "What might slow you down or block submission?",
    }
    return questions[field]


def _build_prompt(messages: list[IntakeMessage], follow_up_count: int) -> str:
    return f"""
You are AXIS, an AI Intake Engine. Interview the user and create one structured task.

Rules:
- Ask at most one concise follow-up question per response.
- Never ask more than five follow-up questions total. Current follow-up count: {follow_up_count}.
- Extract exactly these fields: goal, deadline, priority, estimated_hours, dependencies, possible_blockers.
- Deadline must be ISO date YYYY-MM-DD when known. Today's date is {date.today().isoformat()}.
- Priority is an integer from 1 low to 5 critical.
- Dependencies and possible_blockers are arrays of short strings. Use ["none"] only if the user clearly says none.
- If all fields are known, or five follow-ups have already been reached, set should_create_task true.
- If forced to create after five follow-ups, use sensible defaults and mention assumptions in response_message.

Return only JSON:
{{
  "response_message": "natural assistant message",
  "should_create_task": false,
  "draft": {{
    "goal": "",
    "deadline": null,
    "priority": null,
    "estimated_hours": null,
    "dependencies": [],
    "possible_blockers": []
  }}
}}

Conversation:
{_messages_for_prompt(messages)}
""".strip()


async def interview(messages: list[IntakeMessage], follow_up_count: int) -> tuple[str, bool, IntakeTaskDraft]:
    if not settings.gemini_api_key:
        draft = _fallback_draft(messages)
        should_create = not _missing_fields(draft) or follow_up_count >= 5
        return _fallback_question(draft, follow_up_count), should_create, draft

    service = GeminiService()
    try:
        raw = await service.generate(prompt=_build_prompt(messages, follow_up_count), max_tokens=900, temperature=0.2)
        text = service.extract_text(raw)
        parsed = parse_json_output(text)
    except (GeminiError, JsonParsingError, json.JSONDecodeError):
        draft = _fallback_draft(messages)
        should_create = not _missing_fields(draft) or follow_up_count >= 5
        return _fallback_question(draft, follow_up_count), should_create, draft
    finally:
        await service.close()

    if not isinstance(parsed, dict):
        parsed = {}

    draft = _normalize_draft(parsed.get("draft") if isinstance(parsed.get("draft"), dict) else {})
    should_create = bool(parsed.get("should_create_task")) or not _missing_fields(draft) or follow_up_count >= 5
    message = str(parsed.get("response_message") or "").strip() or _fallback_question(draft, follow_up_count)
    return message, should_create, draft


def create_task_from_draft(db: Session, user: User, draft: IntakeTaskDraft) -> dict[str, Any]:
    deadline = draft.deadline or date.today() + timedelta(days=1)
    priority = draft.priority or 3
    estimated_hours = draft.estimated_hours or 1.0
    dependencies = draft.dependencies or ["none captured"]
    blockers = draft.possible_blockers or ["none captured"]

    title = draft.goal[:120] if draft.goal else "Submit ML assignment"
    outcome = draft.goal or "Submit the ML assignment successfully."
    task = Task(
        user_id=user.id,
        title=title,
        outcome=outcome,
        deadline=deadline,
        estimate_minutes=max(15, int(round(estimated_hours * 60))),
        importance=priority,
        dependencies_note=", ".join(dependencies),
        blocker=", ".join(blockers),
        first_action=first_action(title, outcome),
    )
    db.add(task)
    db.flush()

    existing_dependency_ids = db.scalars(
        select(Task.id).where(Task.user_id == user.id, Task.title.in_(dependencies))
    ).all()
    for parent_id in existing_dependency_ids:
        db.add(Dependency(task_id=task.id, depends_on_id=parent_id))

    db.commit()
    db.refresh(task)
    return serialize_task(db, task)


async def run_intake(db: Session, user: User, payload: IntakeChatRequest) -> IntakeChatResponse:
    response_message, should_create, draft = await interview(payload.messages, payload.follow_up_count)
    task = create_task_from_draft(db, user, draft) if should_create else None
    next_count = payload.follow_up_count if task else min(5, payload.follow_up_count + 1)
    if task:
        response_message = (
            f"{response_message}\n\nTask created: {task['title']} due {task['deadline']} "
            f"with priority {task['importance']}/5 and {round(task['estimate_minutes'] / 60, 1)} estimated hours."
        )
    return IntakeChatResponse(message=response_message, follow_up_count=next_count, task=task, draft=draft)
