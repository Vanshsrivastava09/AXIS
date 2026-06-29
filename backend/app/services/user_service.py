from sqlalchemy.orm import Session
from sqlalchemy import select

from app.models import User


def get_or_create_user_from_auth(db: Session, id: str, email: str | None = None) -> User:
    user = db.scalar(select(User).where(User.id == id))
    if user:
        return user
    user = User(id=id, email=email or f"{id}@users.local")
    db.add(user)
    db.commit()
    db.refresh(user)
    return user
