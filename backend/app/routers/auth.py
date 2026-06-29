from __future__ import annotations

from collections import defaultdict, deque
from datetime import datetime, timezone
from typing import Deque

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.middleware.jwt_middleware import get_current_user
from app.models import User
from app.schemas import (
    AuthLoginRequest,
    AuthMeResponse,
    AuthMessageResponse,
    AuthPasswordResetRequest,
    AuthProfileResponse,
    AuthSettingsResponse,
    AuthSettingsUpdateRequest,
    AuthSettingsUpdateResponse,
    AuthSignupRequest,
    AuthTokenExchangeRequest,
    ProfileUpdate,
    VerifyEmailRequest,
    ResendOTPRequest,
    ResetPasswordRequest,
)
from app.services.auth_service import (
    cookie_expiry,
    login_with_password,
    refresh_session,
    revoke_session,
    send_password_reset_email,
    signup_with_password,
    validate_access_token,
)
from app.services.otp_service import create_otp, send_otp_email, verify_otp

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


def _require_supabase_config() -> tuple[str, str]:
    if not settings.supabase_url:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Supabase URL is not configured",
        )
    if not settings.supabase_anon_key:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Supabase anon key is not configured",
        )
    return settings.supabase_url.rstrip("/"), settings.supabase_anon_key


def _auth_headers() -> dict[str, str]:
    _, anon_key = _require_supabase_config()
    return {
        "apikey": anon_key,
        "Content-Type": "application/json",
    }


RATE_LIMIT_WINDOW_SECONDS = 60
RATE_LIMIT_MAX_REQUESTS = 8
_rate_limit_store: dict[str, Deque[float]] = defaultdict(deque)


def _now_ts() -> float:
    return datetime.now(timezone.utc).timestamp()


def _enforce_rate_limit(key: str) -> None:
    now = _now_ts()
    bucket = _rate_limit_store[key]
    while bucket and (now - bucket[0]) > RATE_LIMIT_WINDOW_SECONDS:
        bucket.popleft()
    if len(bucket) >= RATE_LIMIT_MAX_REQUESTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many requests. Please try again later.",
        )
    bucket.append(now)


def _set_auth_cookies(response: Response, access_token: str, refresh_token: str) -> None:
    response.set_cookie(
        key=settings.auth_cookie_access_name,
        value=access_token,
        httponly=True,
        secure=settings.auth_cookie_secure,
        samesite=settings.auth_cookie_samesite,
        path="/",
        expires=cookie_expiry(settings.auth_access_token_ttl_seconds),
    )
    response.set_cookie(
        key=settings.auth_cookie_refresh_name,
        value=refresh_token,
        httponly=True,
        secure=settings.auth_cookie_secure,
        samesite=settings.auth_cookie_samesite,
        path="/",
        expires=cookie_expiry(settings.auth_refresh_token_ttl_seconds),
    )


def _clear_auth_cookies(response: Response) -> None:
    response.delete_cookie(key=settings.auth_cookie_access_name, path="/")
    response.delete_cookie(key=settings.auth_cookie_refresh_name, path="/")


@router.post("/signup", response_model=AuthMessageResponse)
async def signup(
    payload: AuthSignupRequest,
    request: Request,
):
    _enforce_rate_limit(
        f"signup:{request.client.host if request.client else 'unknown'}"
    )

    await signup_with_password(
        payload.email,
        payload.password,
    )

    return AuthMessageResponse(
        message="Account created successfully."
    )


@router.post("/login", response_model=AuthMessageResponse)
async def login(payload: AuthLoginRequest, request: Request, response: Response):
    _enforce_rate_limit(f"login:{request.client.host if request.client else 'unknown'}")
    session = await login_with_password(payload.email, payload.password)
    _set_auth_cookies(response, session["access_token"], session["refresh_token"])
    return AuthMessageResponse(message="Login successful.")


@router.post("/google", response_model=AuthMessageResponse)
async def google_auth(payload: AuthTokenExchangeRequest, response: Response):
    validate_access_token(payload.access_token)
    _set_auth_cookies(response, payload.access_token, payload.refresh_token)
    return AuthMessageResponse(message="Google authentication successful.")


@router.post("/password-reset", response_model=AuthMessageResponse)
async def password_reset(payload: AuthPasswordResetRequest, request: Request):
    _enforce_rate_limit(f"password-reset:{request.client.host if request.client else 'unknown'}")
    await send_password_reset_email(payload.email)
    return AuthMessageResponse(message="Password reset email sent.")


@router.post("/github", response_model=AuthMessageResponse)
async def github_auth(payload: AuthTokenExchangeRequest, response: Response):
    validate_access_token(payload.access_token)
    _set_auth_cookies(response, payload.access_token, payload.refresh_token)
    return AuthMessageResponse(message="GitHub authentication successful.")


@router.post("/refresh", response_model=AuthMessageResponse)
async def refresh(response: Response, request: Request):
    refresh_token = request.cookies.get(settings.auth_cookie_refresh_name)
    if not refresh_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing refresh token")
    refreshed = await refresh_session(refresh_token)
    _set_auth_cookies(response, refreshed["access_token"], refreshed["refresh_token"])
    return AuthMessageResponse(message="Session refreshed.")


@router.post("/logout", response_model=AuthMessageResponse)
async def logout(response: Response, request: Request):
    access_token = request.cookies.get(settings.auth_cookie_access_name)
    if access_token:
        await revoke_session(access_token)
    _clear_auth_cookies(response)
    return AuthMessageResponse(message="Logged out successfully.")


@router.get("/me", response_model=AuthMeResponse)
def me(user: User = Depends(get_current_user)):
    return AuthMeResponse(id=user.id, email=user.email, name=user.name)


@router.get("/profile", response_model=AuthProfileResponse)
def get_profile(user: User = Depends(get_current_user)):
    return AuthProfileResponse(
        name=user.name,
        avatar_url=user.avatar_url,
        role=user.role,
        timezone=user.timezone,
        working_hours=user.working_hours,
        focus_time=user.focus_time,
    )


@router.put("/profile", response_model=AuthMessageResponse)
def update_profile(payload: ProfileUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    user.name = payload.name
    user.avatar_url = payload.avatar_url
    user.role = payload.role
    user.timezone = payload.timezone
    user.working_hours = payload.working_hours
    user.focus_time = payload.focus_time
    db.commit()
    return AuthMessageResponse(message="Profile updated successfully.")


@router.get("/settings", response_model=AuthSettingsResponse)
def get_settings(user: User = Depends(get_current_user)):
    return AuthSettingsResponse(
        theme=user.theme if user.theme in {"light", "dark", "system"} else "dark",
        notifications_enabled=bool(user.notifications_enabled),
        security_alerts=bool(user.security_alerts),
        language=user.language,
        ai_voice_enabled=bool(user.ai_voice_enabled),
        email_notifications=bool(user.email_notifications),
        reminder_preferences=user.reminder_preferences,
    )

@router.put("/settings", response_model=AuthSettingsUpdateResponse)
def update_settings(
    payload: AuthSettingsUpdateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    user.theme = payload.theme
    user.notifications_enabled = 1 if payload.notifications_enabled else 0
    user.security_alerts = 1 if payload.security_alerts else 0
    user.language = payload.language
    user.ai_voice_enabled = 1 if payload.ai_voice_enabled else 0
    user.email_notifications = 1 if payload.email_notifications else 0
    user.reminder_preferences = payload.reminder_preferences
    db.commit()

    return AuthSettingsUpdateResponse(status="ok")


@router.post("/verify-email", response_model=AuthMessageResponse)
async def verify_email(payload: VerifyEmailRequest, db: Session = Depends(get_db)):
    is_valid = verify_otp(db, payload.email, payload.otp_code, "email_verification")
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired verification code"
        )
    return AuthMessageResponse(message="Email verified successfully. Please login to continue.")


@router.post("/resend-otp", response_model=AuthMessageResponse)
async def resend_otp(payload: ResendOTPRequest, request: Request, db: Session = Depends(get_db)):
    _enforce_rate_limit(f"resend-otp:{request.client.host if request.client else 'unknown'}")
    otp_code = create_otp(db, payload.email, "email_verification")
    await send_otp_email(payload.email, otp_code, "email_verification")
    return AuthMessageResponse(message="Verification code sent")


@router.post("/reset-password", response_model=AuthMessageResponse)
async def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    is_valid = verify_otp(db, payload.email, payload.otp_code, "password_reset")
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired reset code"
        )
    
    # Update user password via Supabase
    base_url, _ = _require_supabase_config()
    endpoint = f"{base_url}/auth/v1/user"
    
    async with httpx.AsyncClient(timeout=10.0) as client:
        # First, get the user by email
        response = await client.get(
            f"{base_url}/auth/v1/admin/users",
            params={"email": payload.email},
            headers=_auth_headers()
        )
        
        if response.status_code >= 400 or not response.json():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found"
            )
        
        users = response.json().get("users", [])
        if not users:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found"
            )
        
        user_id = users[0]["id"]
        
        # Update password using admin API
        update_response = await client.put(
            f"{base_url}/auth/v1/admin/users/{user_id}",
            json={"password": payload.new_password},
            headers=_auth_headers()
        )
        
        if update_response.status_code >= 400:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Failed to update password"
            )
    
    return AuthMessageResponse(message="Password reset successfully")


@router.delete("/account", response_model=AuthMessageResponse)
async def delete_account(
    response: Response,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    # Delete user via Supabase
    base_url, _ = _require_supabase_config()
    endpoint = f"{base_url}/auth/v1/admin/users/{user.external_id}"
    
    async with httpx.AsyncClient(timeout=10.0) as client:
        delete_response = await client.delete(
            endpoint,
            headers=_auth_headers()
        )
        
        if delete_response.status_code >= 400:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Failed to delete account"
            )
    
    # Clear cookies
    _clear_auth_cookies(response)
    
    return AuthMessageResponse(message="Account deleted successfully")
