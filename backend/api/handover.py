"""Opt-in translation of one operator-written English handover note."""

import os
import time
from typing import Annotated, Literal

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field, field_validator

from .workspace import Form, session, throttle

router = APIRouter(prefix="/api/work")


class Note(Form):
    target: Literal["hi-IN", "ta-IN"]
    text: str = Field(min_length=1, max_length=500)

    @field_validator("text")
    @classmethod
    def validate_note(cls, text):
        text = text.strip()
        if (
            not text
            or "@" in text
            or "://" in text
            or any(ord(c) < 32 and c not in "\n\r\t" for c in text)
        ):
            raise ValueError("Remove addresses and control characters.")
        return text


@router.post("/handover/translate")
def translate(note: Note, u: Annotated[dict, Depends(session)]):
    key = os.getenv("SARVAM_API_KEY", "").strip()
    if not key:
        raise HTTPException(
            503, "Translation is not configured. Keep the original note."
        )
    throttle(("handover", u["id"]), 6, 3600)
    throttle("handover-site", 100, 86400)
    start = time.monotonic()
    try:
        response = httpx.post(
            "https://api.sarvam.ai/translate",
            headers={"api-subscription-key": key},
            json={
                "input": note.text,
                "source_language_code": "en-IN",
                "target_language_code": note.target,
                "model": "sarvam-translate:v1",
            },
            timeout=10.0,
            follow_redirects=False,
        )
        response.raise_for_status()
        value = response.json()
        result = value.get("translated_text") if isinstance(value, dict) else None
        if not isinstance(result, str) or not result.strip() or len(result) > 4000:
            raise ValueError("Invalid response")
    except (httpx.HTTPError, ValueError):
        raise HTTPException(
            502, "Translation unavailable. Use the original note or retry later."
        ) from None
    return {
        "text": result.strip(),
        "target": note.target,
        "characters": len(note.text),
        "elapsed_ms": round((time.monotonic() - start) * 1000),
    }
