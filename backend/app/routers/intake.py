import asyncio
import json

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.services.intake_service import IntakeChatRequest, IntakeChatResponse, run_intake

router = APIRouter(prefix="/api/v1/intake", tags=["intake"])


def current_user(db: Session = Depends(get_db)) -> User:
    user = db.scalar(select(User).where(User.email == "demo@axis.local"))
    if not user:
        user = User(email="demo@axis.local", name="Commander")
        db.add(user)
        db.commit()
        db.refresh(user)
    return user


@router.post("/chat", response_model=IntakeChatResponse)
async def intake_chat(
    payload: IntakeChatRequest,
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
):
    return await run_intake(db, user, payload)


@router.post("/chat/stream")
async def intake_chat_stream(
    payload: IntakeChatRequest,
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
):
    async def event_stream():
        response = await run_intake(db, user, payload)
        for char in response.message:
            yield f"event: token\ndata: {json.dumps({'text': char})}\n\n"
            await asyncio.sleep(0.008)
        yield f"event: done\ndata: {response.model_dump_json()}\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")
