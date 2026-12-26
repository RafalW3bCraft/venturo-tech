"""Opt-in translation of one operator-written English handover note."""

import os
import re
import time
import unicodedata
from typing import Annotated, Literal

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field, field_validator

from .workspace import Form, session, throttle

router = APIRouter(prefix="/api/work")


def numeric_tokens(text: str) -> list[str]:
    """Compare written digits conservatively, including Hindi and Tamil numerals."""
    normalized = "".join(
        str(unicodedata.decimal(ch)) if ch.isdecimal() else ch
        for ch in text.replace("−", "-")
    )
    return re.findall(r"[+-]?[0-9]+(?:[.,:/][0-9]+)*%?", normalized)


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
    return translate_note(note, key)


def translate_note(note: Note, key: str) -> dict:
    """Shared provider call for member requests and the fixed diagnostic."""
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
    # Never replace an operator's figures with a model's changed quantities.
    # This cannot check units, negation, or numbers written entirely in words.
    if numeric_tokens(note.text) != numeric_tokens(result):
        raise HTTPException(
            502,
            "The numbers in the translation differ from the original. "
            "Use the English note and ask a fluent colleague to review it.",
        )
    return {
        "text": result.strip(),
        "target": note.target,
        "characters": len(note.text),
        "elapsed_ms": round((time.monotonic() - start) * 1000),
    }
