from sqlalchemy.orm import Session
from sqlalchemy import select

from app.models import Task


def list_user_tasks(db: Session, user_id: int) -> list[Task]:
    return db.scalars(select(Task).where(Task.user_id == user_id).order_by(Task.created_at)).all()
