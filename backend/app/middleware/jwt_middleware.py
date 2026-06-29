from __future__ import annotations

from fastapi import Depends, HTTPException, Request, Security, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.core.jwks import verify_jwt
from app.database import get_db
from app.models import User

security = HTTPBearer(auto_error=False)


def _extract_token(request: Request, credentials: HTTPAuthorizationCredentials | None) -> str:
    if credentials is not None and credentials.scheme.lower() == "bearer":
        return credentials.credentials
    cookie_token = request.cookies.get(settings.auth_cookie_access_name)
    if cookie_token:
        return cookie_token
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Missing authentication token",
    )


def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Security(security),
    db: Session = Depends(get_db),
) -> User:
    token = _extract_token(request, credentials)
    try:
        payload = verify_jwt(token, audience=settings.supabase_audience)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid access token: {exc}",
        )

    sub = payload.get("sub")
    email = payload.get("email")
    if not sub and not email:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token claims")

    user = None
    if sub:
        user = db.scalar(select(User).where(User.external_id == sub))
    if not user and email:
        user = db.scalar(select(User).where(User.email == email))

    if user:
        if sub and user.external_id != sub:
            user.external_id = sub
            db.add(user)
            db.commit()
            db.refresh(user)
        return user

    user = User(email=email or f"{sub}@users.local")
    if sub:
        user.external_id = sub
    db.add(user)
    db.commit()
    db.refresh(user)
    return user
