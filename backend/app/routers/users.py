from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.schemas import OnboardingUpdateRequest, OnboardingUpdateResponse, ProfileUpdate

router = APIRouter(prefix="/api/v1/users", tags=["users"])


@router.get("/{user_id}")
def get_user(user_id: int, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.id == user_id))
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return {"id": user.id, "email": user.email, "name": user.name}


@router.put("/{user_id}")
def update_user(user_id: int, payload: ProfileUpdate, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.id == user_id))
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    for field, value in payload.model_dump().items():
        setattr(user, field, value)
    db.commit()
    return {"status": "ok"}


@router.put("/{user_id}/onboarding", response_model=OnboardingUpdateResponse)
def update_user_onboarding(user_id: int, payload: OnboardingUpdateRequest, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.id == user_id))
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    # Map onboarding payload into current user profile model safely.
    work_start_h, work_start_m = map(int, payload.working_hours_start.split(":"))
    work_end_h, work_end_m = map(int, payload.working_hours_end.split(":"))
    total_minutes = max(60, (work_end_h * 60 + work_end_m) - (work_start_h * 60 + work_start_m))
    hours_per_day = max(1, min(16, total_minutes // 60))

    user.role = payload.role
    user.hours_per_day = hours_per_day
    user.peak_focus = f"{payload.peak_focus_start}-{payload.peak_focus_end}"
    user.drift_check_time = payload.sleep_time

    db.commit()
    return {"status": "ok"}
