from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.services.workspace_engine import (
    RecoveryRequest,
    dependency_graph,
    mission_briefing,
    notifications,
    recovery_plan,
    start_mission,
    weekly_dashboard,
)

router = APIRouter(prefix="/api/v1/workspace", tags=["workspace"])


class StartMissionRequest(BaseModel):
    task_id: int | None = None


def current_user(db: Session = Depends(get_db)) -> User:
    user = db.scalar(select(User).where(User.email == "demo@axis.local"))
    if not user:
        user = User(email="demo@axis.local", name="Commander")
        db.add(user)
        db.commit()
        db.refresh(user)
    return user


@router.get("/graph")
def get_dependency_graph(db: Session = Depends(get_db), user: User = Depends(current_user)):
    return dependency_graph(db, user)


@router.get("/mission")
async def get_mission_briefing(db: Session = Depends(get_db), user: User = Depends(current_user)):
    return await mission_briefing(db, user)


@router.post("/mission/start")
async def start_daily_mission(payload: StartMissionRequest, db: Session = Depends(get_db), user: User = Depends(current_user)):
    return start_mission(db, user, payload.task_id)


@router.post("/recovery")
async def recover_missed_mission(payload: RecoveryRequest, db: Session = Depends(get_db), user: User = Depends(current_user)):
    return await recovery_plan(db, user, payload)


@router.get("/weekly")
def get_weekly_dashboard(db: Session = Depends(get_db), user: User = Depends(current_user)):
    return weekly_dashboard(db, user)


@router.get("/notifications")
def get_notifications(db: Session = Depends(get_db), user: User = Depends(current_user)):
    return notifications(db, user)
