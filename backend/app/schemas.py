from datetime import date
from typing import Literal
from pydantic import BaseModel, EmailStr, Field, model_validator


class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=240)
    outcome: str = ""
    deadline: date
    estimate_minutes: int = Field(default=60, ge=15, le=2400)
    importance: int = Field(default=3, ge=1, le=5)
    dependencies_note: str = ""
    blocker: str = ""
    dependency_ids: list[int] = []


class TaskOut(BaseModel):
    id: int; title: str; outcome: str; deadline: date; estimate_minutes: int; importance: int; dependencies_note: str; first_action: str; blocker: str; status: str
    blocked: bool = False; score: float = 0; dependencies: list[int] = []
    class Config: from_attributes = True


class SessionCreate(BaseModel):
    outcome: str
    minutes: int = Field(default=0, ge=0, le=720)
    note: str = ""


class ProfileUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    avatar_url: str | None = Field(default=None, max_length=500)
    role: str = Field(min_length=1, max_length=80)
    timezone: str = Field(min_length=1, max_length=64)
    working_hours: str = Field(min_length=3, max_length=60)
    focus_time: str = Field(min_length=3, max_length=60)


class AuthEmailRequest(BaseModel):
    email: EmailStr


class AuthSignupRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=256)


class AuthLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=256)


class AuthPasswordResetRequest(BaseModel):
    email: EmailStr


class AuthTokenExchangeRequest(BaseModel):
    access_token: str = Field(min_length=10)
    refresh_token: str = Field(min_length=10)


class AuthMessageResponse(BaseModel):
    message: str


class AuthMeResponse(BaseModel):
    id: int
    email: str
    name: str


class AuthProfileResponse(BaseModel):
    name: str
    avatar_url: str | None
    role: str
    timezone: str
    working_hours: str
    focus_time: str


class AuthSettingsResponse(BaseModel):
    theme: Literal["light", "dark", "system"]
    notifications_enabled: bool
    security_alerts: bool
    language: str
    ai_voice_enabled: bool
    email_notifications: bool
    reminder_preferences: str


class OnboardingUpdateRequest(BaseModel):
    role: str = Field(min_length=1, max_length=80)
    working_hours_start: str = Field(pattern=r"^\d{2}:\d{2}$")
    working_hours_end: str = Field(pattern=r"^\d{2}:\d{2}$")
    peak_focus_start: str = Field(pattern=r"^\d{2}:\d{2}$")
    peak_focus_end: str = Field(pattern=r"^\d{2}:\d{2}$")
    sleep_time: str = Field(pattern=r"^\d{2}:\d{2}$")
    timezone: str = Field(min_length=1, max_length=80)
    goals: str = Field(min_length=10, max_length=2000)

    @model_validator(mode="after")
    def validate_ranges(self):
        if self.working_hours_start >= self.working_hours_end:
            raise ValueError("working_hours_start must be earlier than working_hours_end")
        if self.peak_focus_start >= self.peak_focus_end:
            raise ValueError("peak_focus_start must be earlier than peak_focus_end")
        return self


class OnboardingUpdateResponse(BaseModel):
    status: str


class AuthSettingsUpdateRequest(BaseModel):
    theme: Literal["light", "dark", "system"]
    notifications_enabled: bool
    security_alerts: bool
    language: str = Field(min_length=2, max_length=20)
    ai_voice_enabled: bool
    email_notifications: bool
    reminder_preferences: str = Field(min_length=1, max_length=120)


class AuthSettingsUpdateResponse(BaseModel):
    status: str


class VerifyEmailRequest(BaseModel):
    email: EmailStr
    otp_code: str = Field(min_length=6, max_length=6)


class ResendOTPRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    otp_code: str = Field(min_length=6, max_length=6)
    new_password: str = Field(min_length=8, max_length=256)
