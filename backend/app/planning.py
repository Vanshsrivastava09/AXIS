from datetime import date
from math import exp
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models import Dependency, Task, TaskStatus


def first_action(title: str, outcome: str) -> str:
    text = f"{title} {outcome}".lower()
    if "assignment" in text:
        return "Open the assignment brief, confirm the submission requirements, and list the remaining deliverables."
    if any(word in text for word in ("write", "essay", "report", "sop")):
        return "Open a blank document and draft a rough 150-word outline for the first section."
    if any(word in text for word in ("study", "learn", "exam", "practice")):
        return "Open the relevant material, choose one small concept, and complete one 20-minute practice block."
    if any(word in text for word in ("build", "code", "project", "feature")):
        return "Open the project, define the smallest shippable slice, then work on it for 20 minutes."
    return f"Set a 20-minute timer and write the first three concrete steps for: {outcome or title}."


def serialize_task(db: Session, task: Task) -> dict:
    parent_ids = list(db.scalars(select(Dependency.depends_on_id).where(Dependency.task_id == task.id)))
    incomplete = db.scalar(select(Task.id).where(Task.id.in_(parent_ids), Task.status != TaskStatus.done).limit(1)) is not None
    children = db.scalar(select(Dependency.task_id).where(Dependency.depends_on_id == task.id).count()) if False else len(list(db.scalars(select(Dependency.task_id).where(Dependency.depends_on_id == task.id))))
    days = (task.deadline - date.today()).days
    score = 40 * exp(-max(days, 0) / 2) + (25 if days < 0 else 0) + 12 * children + task.importance * 4 + (15 if task.estimate_minutes <= 60 else 0)
    return {"id":task.id,"title":task.title,"outcome":task.outcome,"deadline":task.deadline,"estimate_minutes":task.estimate_minutes,"importance":task.importance,"dependencies_note":task.dependencies_note,"first_action":task.first_action,"blocker":task.blocker,"status":task.status.value,"blocked":incomplete,"score":round(score,1),"dependencies":parent_ids}


def mission(db: Session, user_id: int) -> dict:
    tasks = [serialize_task(db, task) for task in db.scalars(select(Task).where(Task.user_id == user_id, Task.status != TaskStatus.done)).all()]
    tasks.sort(key=lambda task: task["score"] if not task["blocked"] else -1, reverse=True)
    return {"primary":next((task for task in tasks if not task["blocked"]), None),"secondary":next((task for task in tasks[1:] if not task["blocked"]), None),"deferred":tasks[2:5],"tasks":tasks}
