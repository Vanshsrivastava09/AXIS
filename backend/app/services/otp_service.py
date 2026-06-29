from __future__ import annotations

import random
import string
from datetime import datetime, timedelta, timezone

import httpx
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.config import settings
from app.core.logging import logger
from app.models import EmailOTP


OTP_EXPIRY_MINUTES = 10
OTP_LENGTH = 6


def generate_otp_code() -> str:
    """Generate a 6-digit OTP code."""
    return "".join(random.choices(string.digits, k=OTP_LENGTH))


def create_otp(db: Session, email: str, purpose: str) -> str:
    """Create and store a new OTP for the given email and purpose."""
    # Delete any existing unverified OTPs for this email and purpose
    db.query(EmailOTP).filter(
        EmailOTP.email == email,
        EmailOTP.purpose == purpose,
        EmailOTP.verified == 0,
        EmailOTP.expires_at > datetime.now(timezone.utc)
    ).delete()
    
    otp_code = generate_otp_code()
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=OTP_EXPIRY_MINUTES)
    
    otp = EmailOTP(
        email=email,
        otp_code=otp_code,
        purpose=purpose,
        expires_at=expires_at,
        verified=0
    )
    db.add(otp)
    db.commit()
    
    logger.info(f"Created OTP for {email} with purpose {purpose}")
    return otp_code


def verify_otp(db: Session, email: str, otp_code: str, purpose: str) -> bool:
    """Verify an OTP code for the given email and purpose."""
    otp = db.query(EmailOTP).filter(
        EmailOTP.email == email,
        EmailOTP.otp_code == otp_code,
        EmailOTP.purpose == purpose,
        EmailOTP.verified == 0,
        EmailOTP.expires_at > datetime.now(timezone.utc)
    ).first()
    
    if not otp:
        return False
    
    otp.verified = 1
    db.commit()
    return True


async def send_otp_email(email: str, otp_code: str, purpose: str) -> None:
    """Send OTP email via Supabase."""
    if not settings.supabase_url or not settings.supabase_anon_key:
        # In development, log the OTP instead
        logger.warning(f"Supabase not configured. OTP for {email} ({purpose}): {otp_code}")
        return
    
    base_url = settings.supabase_url.rstrip("/")
    endpoint = f"{base_url}/auth/v1/otp"
    
    subject = "Your AXIS Verification Code" if purpose == "email_verification" else "Your AXIS Password Reset Code"
    message = f"Your verification code is: {otp_code}\n\nThis code will expire in {OTP_EXPIRY_MINUTES} minutes."
    
    # Using Supabase's email service
    async with httpx.AsyncClient(timeout=10.0) as client:
        response = await client.post(
            endpoint,
            json={
                "email": email,
                "email_template": "otp",
                "data": {"otp_code": otp_code, "purpose": purpose}
            },
            headers={
                "apikey": settings.supabase_anon_key,
                "Content-Type": "application/json",
            }
        )
    
    if response.status_code >= 400:
        logger.error(f"Failed to send OTP email: {response.text}")
        # In development, log the OTP
        logger.warning(f"OTP for {email} ({purpose}): {otp_code}")
