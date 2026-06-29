from sqlalchemy.orm import Session
from sqlalchemy import select
from typing import Optional

from app.models import User, Task


class UserRepo:
    @staticmethod
    def get_by_id(db: Session, user_id: int) -> Optional[User]:
        return db.scalar(select(User).where(User.id == user_id))

    @staticmethod
    def get_by_external_id(db: Session, external_id: str) -> Optional[User]:
        return db.scalar(select(User).where(User.external_id == external_id))

    @staticmethod
    def get_by_email(db: Session, email: str) -> Optional[User]:
        return db.scalar(select(User).where(User.email == email))


class TaskRepo:
    @staticmethod
    def list_for_user(db: Session, user_id: int) -> list[Task]:
        return db.scalars(select(Task).where(Task.user_id == user_id).order_by(Task.created_at)).all()

    @staticmethod
    def get(db: Session, task_id: int) -> Optional[Task]:
        return db.scalar(select(Task).where(Task.id == task_id))
