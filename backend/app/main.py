from contextlib import asynccontextmanager
from datetime import date, timedelta

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, select, text
from sqlalchemy.orm import Session

from app.config import settings
from app.core.logging import setup_logging, logger
from app.database import Base, engine, get_db
from app.middleware.csrf_middleware import CSRFMiddleware
from app.middleware.rate_limit_middleware import BruteForceProtectionMiddleware, RateLimitMiddleware
from app.models import Dependency, FocusSession, SessionOutcome, Task, TaskStatus, User
from app.planning import first_action, mission, serialize_task
from app.schemas import ProfileUpdate, SessionCreate, TaskCreate, TaskOut
from app.routers import health as health_router
from app.routers import intake as intake_router
from app.routers import auth as auth_router
from app.routers import users as users_router
from app.routers import tasks as tasks_router
from app.routers import workspace as workspace_router


@asynccontextmanager
async def lifespan(_: FastAPI):
    setup_logging()
    logger.info("Starting AXIS API")
    Base.metadata.create_all(bind=engine)
    ensure_runtime_schema()
    yield
    logger.info("Shutting down AXIS API")


def ensure_runtime_schema():
    columns = {column["name"] for column in inspect(engine).get_columns("tasks")}
    if "dependencies_note" not in columns:
        with engine.begin() as connection:
            connection.execute(text("ALTER TABLE tasks ADD COLUMN dependencies_note TEXT DEFAULT ''"))



app = FastAPI(title="AXIS API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o for o in settings.cors_origins.split(",") if o],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(RateLimitMiddleware, requests_per_minute=60, requests_per_hour=1000, burst_limit=10)
app.add_middleware(BruteForceProtectionMiddleware, max_attempts=5, lockout_minutes=15)
app.add_middleware(CSRFMiddleware)

# include modular routers
app.include_router(health_router.router)
app.include_router(auth_router.router)
app.include_router(users_router.router)
app.include_router(tasks_router.router)
app.include_router(intake_router.router)
app.include_router(workspace_router.router)


def current_user(db: Session = Depends(get_db)) -> User:
    """Temporary local identity; replace this dependency with Supabase/JWT verification in deployment."""
    user = db.scalar(select(User).where(User.email == "demo@axis.local"))
    if not user:
        user = User(email="demo@axis.local", name="Commander")
        db.add(user); db.commit(); db.refresh(user)
    return user


@app.get("/health")
def health(): return {"status": "ok", "service": "axis-api"}


@app.get("/api/v1/profile")
def get_profile(user: User = Depends(current_user)):
    return {"name": user.name, "role": user.role, "hours_per_day": user.hours_per_day, "peak_focus": user.peak_focus, "drift_check_time": user.drift_check_time}


@app.put("/api/v1/profile")
def update_profile(payload: ProfileUpdate, db: Session = Depends(get_db), user: User = Depends(current_user)):
    for field, value in payload.model_dump().items(): setattr(user, field, value)
    db.commit(); return get_profile(user)


@app.get("/api/v1/tasks", response_model=list[TaskOut])
def list_tasks(db: Session = Depends(get_db), user: User = Depends(current_user)):
    tasks = db.scalars(select(Task).where(Task.user_id == user.id).order_by(Task.deadline)).all()
    return [serialize_task(db, task) for task in tasks]


@app.post("/api/v1/tasks", response_model=TaskOut, status_code=status.HTTP_201_CREATED)
def create_task(payload: TaskCreate, db: Session = Depends(get_db), user: User = Depends(current_user)):
    if payload.deadline < date.today(): raise HTTPException(422, "A new commitment cannot have a past deadline.")
    valid_ids = set(db.scalars(select(Task.id).where(Task.id.in_(payload.dependency_ids), Task.user_id == user.id)).all())
    if valid_ids != set(payload.dependency_ids): raise HTTPException(422, "A dependency was not found in your workspace.")
    task = Task(user_id=user.id, **payload.model_dump(exclude={"dependency_ids"}), first_action=first_action(payload.title, payload.outcome))
    db.add(task); db.flush()
    for parent_id in valid_ids: db.add(Dependency(task_id=task.id, depends_on_id=parent_id))
    db.commit(); db.refresh(task)
    return serialize_task(db, task)


@app.delete("/api/v1/tasks/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(task_id: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    task = db.scalar(select(Task).where(Task.id == task_id, Task.user_id == user.id))
    if not task: raise HTTPException(404, "Commitment not found.")
    db.delete(task); db.commit()


@app.get("/api/v1/mission")
def get_mission(db: Session = Depends(get_db), user: User = Depends(current_user)):
    plan = mission(db, user.id)
    capacity = user.hours_per_day * 60
    due = [task for task in plan["tasks"] if (task["deadline"] - date.today()).days <= 2]
    required = sum(task["estimate_minutes"] for task in due)
    return {**plan, "capacity_minutes": capacity, "conflict_minutes": max(0, required - capacity * 3), "generated_for": date.today()}


@app.post("/api/v1/tasks/{task_id}/sessions")
def log_focus_session(task_id: int, payload: SessionCreate, db: Session = Depends(get_db), user: User = Depends(current_user)):
    task = db.scalar(select(Task).where(Task.id == task_id, Task.user_id == user.id))
    if not task: raise HTTPException(404, "Commitment not found.")
    try: outcome = SessionOutcome(payload.outcome)
    except ValueError: raise HTTPException(422, "Invalid session outcome.")
    db.add(FocusSession(task_id=task.id, outcome=outcome, minutes=payload.minutes, note=payload.note))
    task.status = TaskStatus.done if outcome == SessionOutcome.completed else TaskStatus.in_progress if outcome == SessionOutcome.partial else task.status
    db.commit()
    return {"message":"Session logged", "replan": mission(db, user.id) if outcome in {SessionOutcome.blocked, SessionOutcome.drifted, SessionOutcome.emergency} else None}


@app.get("/api/v1/insights")
def insights(db: Session = Depends(get_db), user: User = Depends(current_user)):
    week = date.today() - timedelta(days=7)
    sessions = db.scalars(select(FocusSession).join(Task).where(Task.user_id == user.id, FocusSession.created_at >= week)).all()
    completed = sum(item.outcome == SessionOutcome.completed for item in sessions)
    recovery = sum(item.outcome in {SessionOutcome.blocked, SessionOutcome.drifted, SessionOutcome.emergency} for item in sessions)
    return {"sessions":len(sessions),"completed":completed,"recovery_events":recovery,"completion_rate":round(completed / len(sessions) * 100) if sessions else 0}
