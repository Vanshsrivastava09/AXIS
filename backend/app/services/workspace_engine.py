from __future__ import annotations

import json
from collections import defaultdict, deque
from datetime import date, datetime, timedelta
from typing import Any

from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.models import Dependency, FocusSession, SessionOutcome, Task, TaskStatus, User
from app.planning import first_action, serialize_task
from app.services.gemini_service import GeminiError, GeminiService
from app.utils.json_parsing import JsonParsingError, parse_json_output


class RecoveryRequest(BaseModel):
    reason: str = Field(min_length=1, max_length=40)
    detail: str = Field(default="", max_length=1200)


class NotificationPreference(BaseModel):
    email: bool = True
    push: bool = True
    mission_reminders: bool = True
    daily_briefing: bool = True
    weekly_review: bool = True


def _open_tasks(db: Session, user_id: int) -> list[Task]:
    return db.scalars(
        select(Task)
        .where(Task.user_id == user_id, Task.status != TaskStatus.done)
        .order_by(Task.deadline, Task.importance.desc())
    ).all()


def _task_keywords(task: Task) -> set[str]:
    text = f"{task.title} {task.outcome} {task.dependencies_note}".lower()
    return {word.strip(".,:;!?()[]") for word in text.split() if len(word.strip(".,:;!?()[]")) >= 4}


def _infer_edges(tasks: list[Task]) -> list[dict[str, Any]]:
    existing_ids = {task.id for task in tasks}
    edges: dict[tuple[int, int], dict[str, Any]] = {}

    title_index = {task.id: _task_keywords(task) for task in tasks}
    for task in tasks:
        note = (task.dependencies_note or "").lower()
        for parent in tasks:
            if parent.id == task.id or parent.id not in existing_ids:
                continue
            parent_title = parent.title.lower()
            shared = title_index[parent.id] & set(note.replace(",", " ").split())
            if parent_title in note or len(shared) >= 2:
                edges[(parent.id, task.id)] = {
                    "source": parent.id,
                    "target": task.id,
                    "kind": "explicit",
                    "reason": "Dependency note references this task.",
                }

    phase_rules = [
        (("dataset", "data", "collect", "clean"), ("model", "train", "notebook", "analysis"), "Data must be ready before modeling or analysis."),
        (("research", "read", "notes", "rubric"), ("write", "report", "submit", "assignment"), "Source material should be settled before submission work."),
        (("design", "plan", "outline"), ("build", "code", "implement"), "Planning should precede implementation."),
        (("test", "debug", "review"), ("submit", "deploy", "present"), "Validation should happen before final delivery."),
    ]
    for parent in tasks:
        parent_text = f"{parent.title} {parent.outcome}".lower()
        for child in tasks:
            if parent.id == child.id:
                continue
            child_text = f"{child.title} {child.outcome}".lower()
            for before, after, reason in phase_rules:
                if any(word in parent_text for word in before) and any(word in child_text for word in after):
                    edges.setdefault(
                        (parent.id, child.id),
                        {"source": parent.id, "target": child.id, "kind": "inferred", "reason": reason},
                    )

    return list(edges.values())


def _persisted_edges(db: Session, tasks: list[Task]) -> list[dict[str, Any]]:
    task_ids = {task.id for task in tasks}
    rows = db.scalars(select(Dependency).where(Dependency.task_id.in_(task_ids))).all()
    return [
        {
            "source": row.depends_on_id,
            "target": row.task_id,
            "kind": "saved",
            "reason": "Saved task dependency.",
        }
        for row in rows
        if row.depends_on_id in task_ids
    ]


def _merge_edges(saved: list[dict[str, Any]], inferred: list[dict[str, Any]]) -> list[dict[str, Any]]:
    merged: dict[tuple[int, int], dict[str, Any]] = {}
    for edge in inferred + saved:
        merged[(edge["source"], edge["target"])] = edge
    return list(merged.values())


def _critical_path(tasks: list[Task], edges: list[dict[str, Any]]) -> list[int]:
    task_map = {task.id: task for task in tasks}
    incoming = defaultdict(int)
    outgoing = defaultdict(list)
    for edge in edges:
        if edge["source"] in task_map and edge["target"] in task_map:
            outgoing[edge["source"]].append(edge["target"])
            incoming[edge["target"]] += 1
            incoming.setdefault(edge["source"], 0)

    queue = deque([task.id for task in tasks if incoming[task.id] == 0])
    distance = {task.id: task.estimate_minutes for task in tasks}
    previous: dict[int, int | None] = {task.id: None for task in tasks}

    while queue:
        node = queue.popleft()
        for target in outgoing[node]:
            candidate = distance[node] + task_map[target].estimate_minutes
            if candidate > distance[target]:
                distance[target] = candidate
                previous[target] = node
            incoming[target] -= 1
            if incoming[target] == 0:
                queue.append(target)

    if not distance:
        return []
    end = max(distance, key=distance.get)
    path = []
    while end is not None:
        path.append(end)
        end = previous[end]
    return list(reversed(path))


def _conflicts(tasks: list[Task], edges: list[dict[str, Any]], user: User) -> list[dict[str, Any]]:
    conflicts = []
    by_day: dict[date, int] = defaultdict(int)
    for task in tasks:
        by_day[task.deadline] += task.estimate_minutes
        if task.deadline < date.today():
            conflicts.append({"type": "overdue", "task_id": task.id, "message": f"{task.title} is past deadline."})
    capacity = max(1, user.hours_per_day) * 60
    for deadline, minutes in by_day.items():
        if minutes > capacity:
            conflicts.append(
                {
                    "type": "capacity",
                    "date": deadline.isoformat(),
                    "message": f"{round(minutes / 60, 1)}h due on {deadline.isoformat()} exceeds your {user.hours_per_day}h capacity.",
                }
            )

    deadline_map = {task.id: task.deadline for task in tasks}
    title_map = {task.id: task.title for task in tasks}
    for edge in edges:
        if deadline_map.get(edge["source"]) and deadline_map.get(edge["target"]):
            if deadline_map[edge["source"]] > deadline_map[edge["target"]]:
                conflicts.append(
                    {
                        "type": "dependency_order",
                        "source": edge["source"],
                        "target": edge["target"],
                        "message": f"{title_map[edge['source']]} is due after {title_map[edge['target']]}.",
                    }
                )
    return conflicts


def dependency_graph(db: Session, user: User) -> dict[str, Any]:
    tasks = _open_tasks(db, user.id)
    saved = _persisted_edges(db, tasks)
    inferred = _infer_edges(tasks)
    edges = _merge_edges(saved, inferred)
    critical = _critical_path(tasks, edges)
    nodes = []
    for index, task in enumerate(tasks):
        serialized = serialize_task(db, task)
        nodes.append(
            {
                **serialized,
                "x": 110 + (index % 3) * 230,
                "y": 90 + (index // 3) * 160,
                "critical": task.id in critical,
            }
        )
    return {
        "nodes": nodes,
        "edges": edges,
        "critical_path": critical,
        "conflicts": _conflicts(tasks, edges, user),
    }


def _mission_fallback(db: Session, user: User) -> dict[str, Any]:
    graph = dependency_graph(db, user)
    candidates = sorted(graph["nodes"], key=lambda item: (item["blocked"], -item["score"]))
    primary = candidates[0] if candidates else None
    due_text = primary["deadline"] if primary else date.today().isoformat()
    risk = "Dependency or capacity conflict" if graph["conflicts"] else "Normal execution risk"
    primary_title = _display_title(primary["title"]) if primary else "Define one meaningful objective"
    return {
        "primary_objective": primary_title,
        "why_today": f"It is due on {due_text} and has the highest current mission score." if primary else "A clear objective prevents the day from drifting.",
        "what_to_ignore": "Low-score tasks, inbox noise, and anything not required for the primary objective.",
        "first_physical_action": first_action(primary_title, primary["outcome"]) if primary else "Open your task list and choose the smallest useful next action.",
        "estimated_completion": f"{round(primary['estimate_minutes'] / 60, 1)} hours" if primary else "30 minutes",
        "risk": risk,
        "motivational_insight": "Make the next action visible, physical, and small enough to start before doubt can negotiate.",
        "task_id": primary["id"] if primary else None,
    }


def _display_title(title: str) -> str:
    lowered = title.lower()
    if "ml assignment" in lowered:
        return "Submit ML assignment"
    if len(title) > 90:
        return f"{title[:87].rstrip()}..."
    return title


async def mission_briefing(db: Session, user: User) -> dict[str, Any]:
    fallback = _mission_fallback(db, user)
    if not settings.gemini_api_key:
        return fallback

    prompt = f"""
Create a concise daily mission briefing for a productivity app.
Return only JSON with keys:
primary_objective, why_today, what_to_ignore, first_physical_action,
estimated_completion, risk, motivational_insight, task_id.
Use this computed context: {json.dumps(fallback, default=str)}
Today is {date.today().isoformat()}.
""".strip()
    service = GeminiService()
    try:
        raw = await service.generate(prompt=prompt, max_tokens=700, temperature=0.35)
        parsed = parse_json_output(service.extract_text(raw))
        if isinstance(parsed, dict):
            return {**fallback, **parsed}
    except (GeminiError, JsonParsingError):
        return fallback
    finally:
        await service.close()
    return fallback


def start_mission(db: Session, user: User, task_id: int | None) -> dict[str, Any]:
    if task_id is None:
        return {"started": False, "message": "No task is available to start."}
    task = db.scalar(select(Task).where(Task.id == task_id, Task.user_id == user.id))
    if not task:
        return {"started": False, "message": "Mission task was not found."}
    task.status = TaskStatus.in_progress
    db.commit()
    return {"started": True, "task": serialize_task(db, task), "started_at": datetime.utcnow().isoformat()}


async def recovery_plan(db: Session, user: User, payload: RecoveryRequest) -> dict[str, Any]:
    tasks = [serialize_task(db, task) for task in _open_tasks(db, user.id)]
    reason = payload.reason.lower()
    for task in _open_tasks(db, user.id):
        if reason == "blocked":
            task.importance = min(5, task.importance + 1)
            if payload.detail and payload.detail.lower() not in task.blocker.lower():
                task.blocker = f"{task.blocker}, {payload.detail}".strip(", ")
        elif reason == "emergency":
            task.deadline = max(task.deadline, date.today() + timedelta(days=1))
        elif reason == "drifted":
            task.importance = max(1, task.importance - 1 if task.deadline > date.today() + timedelta(days=2) else task.importance)
    db.commit()

    updated_graph = dependency_graph(db, user)
    plan = {
        "recovery_type": payload.reason,
        "question": "What caused the mission miss?",
        "new_48_hour_plan": [
            {"window": "Next 2 hours", "action": "Stabilize the blocker and restart the smallest available action."},
            {"window": "Tonight", "action": "Complete the highest-risk dependency or reduce scope deliberately."},
            {"window": "Tomorrow", "action": "Finish the primary deliverable and leave a review buffer."},
        ],
        "updated_priorities": updated_graph["nodes"][:5],
        "dependency_updates": updated_graph["edges"],
        "mission_updates": _mission_fallback(db, user),
        "animation": "recovery-wave",
    }

    if settings.gemini_api_key:
        service = GeminiService()
        try:
            prompt = f"Return JSON recovery plan for reason {payload.reason}, detail {payload.detail}, tasks {json.dumps(tasks, default=str)}. Keys: new_48_hour_plan, updated_priorities, dependency_updates, mission_updates."
            raw = await service.generate(prompt=prompt, max_tokens=1000, temperature=0.35)
            parsed = parse_json_output(service.extract_text(raw))
            if isinstance(parsed, dict):
                plan.update(parsed)
        except (GeminiError, JsonParsingError):
            pass
        finally:
            await service.close()
    return plan


def weekly_dashboard(db: Session, user: User) -> dict[str, Any]:
    start = date.today() - timedelta(days=6)
    tasks = db.scalars(select(Task).where(Task.user_id == user.id)).all()
    sessions = db.scalars(
        select(FocusSession).join(Task).where(Task.user_id == user.id, FocusSession.created_at >= datetime.combine(start, datetime.min.time()))
    ).all()
    days = []
    for offset in range(7):
        day = start + timedelta(days=offset)
        completed = sum(1 for task in tasks if task.status == TaskStatus.done and task.created_at.date() <= day)
        minutes = sum(session.minutes for session in sessions if session.created_at.date() == day)
        drift = sum(1 for session in sessions if session.created_at.date() == day and session.outcome in {SessionOutcome.drifted, SessionOutcome.blocked, SessionOutcome.emergency})
        days.append({"day": day.strftime("%a"), "completion": completed, "focus_hours": round(minutes / 60, 1), "drift": drift})
    total_focus = round(sum(session.minutes for session in sessions) / 60, 1)
    completion_rate = round(sum(task.status == TaskStatus.done for task in tasks) / len(tasks) * 100) if tasks else 0
    drift_events = sum(session.outcome in {SessionOutcome.drifted, SessionOutcome.blocked, SessionOutcome.emergency} for session in sessions)
    prediction = "On track" if completion_rate >= 50 and drift_events <= 2 else "Needs recovery buffer"
    return {
        "summary": {
            "completion_rate": completion_rate,
            "focus_hours": total_focus,
            "drift_events": drift_events,
            "prediction": prediction,
        },
        "series": days,
    }


def notifications(db: Session, user: User) -> dict[str, Any]:
    graph = dependency_graph(db, user)
    mission = _mission_fallback(db, user)
    today = date.today()
    items = [
        {
            "id": "daily-briefing",
            "channel": "email + push",
            "title": "Daily briefing ready",
            "body": mission["primary_objective"],
            "scheduled_for": "08:00",
            "enabled": True,
        },
        {
            "id": "weekly-review",
            "channel": "email",
            "title": "Weekly review",
            "body": "Completion, focus hours, drift patterns, and next-week prediction.",
            "scheduled_for": "Sunday 18:00",
            "enabled": True,
        },
    ]
    for node in graph["nodes"]:
        if date.fromisoformat(str(node["deadline"])) <= today + timedelta(days=1):
            items.append(
                {
                    "id": f"task-{node['id']}",
                    "channel": "push",
                    "title": "Mission reminder",
                    "body": node["title"],
                    "scheduled_for": "Today",
                    "enabled": True,
                }
            )
    return {"preferences": NotificationPreference().model_dump(), "items": items}
