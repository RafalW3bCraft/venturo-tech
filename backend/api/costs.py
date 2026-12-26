"""Confirmed interruption duration and direct cost estimates.

Only operator-confirmed intervals inside the selected shift count. Planned
breaks are excluded, suspected or dismissed intervals stay separate, and a
missing rate leaves the cost unknown rather than inventing a value. All
duration arithmetic uses whole seconds and integer minor currency units.
"""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from .workspace import Form, database, session, throttle

router = APIRouter(prefix="/api/work/costs")
MAX_SPAN_SECONDS = 48 * 3600


def seconds(value: datetime) -> int:
    stamp = value.astimezone(timezone.utc)
    if stamp.microsecond:
        raise ValueError("Use whole seconds for shift times.")
    return int(stamp.timestamp())


def iso(value: datetime) -> str:
    return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def merge(spans: list[tuple[int, int]]) -> list[tuple[int, int]]:
    ordered = sorted(spans)
    out: list[list[int]] = []
    for start, end in ordered:
        if out and start <= out[-1][1]:
            out[-1][1] = max(out[-1][1], end)
        else:
            out.append([start, end])
    return [(start, end) for start, end in out]


def subtract(
    spans: list[tuple[int, int]], cuts: list[tuple[int, int]]
) -> list[tuple[int, int]]:
    out = list(spans)
    for cut_start, cut_end in cuts:
        next_out: list[tuple[int, int]] = []
        for start, end in out:
            if cut_end <= start or cut_start >= end:
                next_out.append((start, end))
                continue
            if cut_start > start:
                next_out.append((start, cut_start))
            if cut_end < end:
                next_out.append((cut_end, end))
        out = next_out
    return out


def total(spans: list[tuple[int, int]]) -> int:
    return sum(end - start for start, end in spans)


def cost_minor(eligible_seconds: int, rate_minor: int | None) -> int | None:
    if rate_minor is None:
        return None
    # Round half up in integer minor units: eligible_seconds * rate / 60.
    return (2 * eligible_seconds * rate_minor + 60) // 120


def clip(spans: list[tuple[int, int]], start: int, end: int) -> list[tuple[int, int]]:
    clipped = [(max(start, s), min(end, e)) for s, e in spans]
    return merge([(s, e) for s, e in clipped if e > s])


class Span(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    id: str = Field(default="", max_length=64)
    start: datetime
    end: datetime
    status: Literal["confirmed", "suspected", "dismissed"] = "confirmed"
    label: str = Field(default="", max_length=120)

    @field_validator("start", "end")
    @classmethod
    def aware(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("Use a timezone-aware timestamp.")
        seconds(value)
        return value

    @model_validator(mode="after")
    def ordered(self) -> Span:
        if seconds(self.end) <= seconds(self.start):
            raise ValueError("Each interval must end after it starts.")
        return self


class BreakSpan(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    id: str = Field(default="", max_length=64)
    start: datetime
    end: datetime

    @field_validator("start", "end")
    @classmethod
    def aware(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("Use a timezone-aware timestamp.")
        seconds(value)
        return value

    @model_validator(mode="after")
    def ordered(self) -> BreakSpan:
        if seconds(self.end) <= seconds(self.start):
            raise ValueError("Each planned break must end after it starts.")
        return self


class CostInput(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    shift_start: datetime
    shift_end: datetime
    intervals: list[Span] = Field(default_factory=list, max_length=200)
    breaks: list[BreakSpan] = Field(default_factory=list, max_length=50)
    rate_minor: int | None = Field(default=None, ge=0, le=10**12)
    currency: str = Field(default="INR", pattern=r"^[A-Z]{3}$")
    basis: str = Field(default="", max_length=300)

    @field_validator("shift_start", "shift_end")
    @classmethod
    def aware(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("Use a timezone-aware timestamp.")
        seconds(value)
        return value

    @model_validator(mode="after")
    def window(self) -> CostInput:
        span = seconds(self.shift_end) - seconds(self.shift_start)
        if span <= 0:
            raise ValueError("The shift must end after it starts.")
        if span > MAX_SPAN_SECONDS:
            raise ValueError("Keep each shift record within 48 hours.")
        if self.rate_minor is not None and not self.basis.strip():
            raise ValueError("Enter a basis for the supplied rate.")
        return self


class SavedShift(CostInput):
    expected_revision: int = Field(default=0, ge=0, strict=True)
    shift_key: str = Field(pattern=r"^[A-Za-z0-9_-]{8,64}$")
    label: str = Field(default="", max_length=80)


def normalize(data: CostInput) -> dict:
    return {
        "shift_start": iso(data.shift_start),
        "shift_end": iso(data.shift_end),
        "intervals": [
            {
                "id": item.id,
                "start": iso(item.start),
                "end": iso(item.end),
                "status": item.status,
                "label": item.label,
            }
            for item in data.intervals
        ],
        "breaks": [
            {"id": item.id, "start": iso(item.start), "end": iso(item.end)}
            for item in data.breaks
        ],
        "rate_minor": data.rate_minor,
        "currency": data.currency,
        "basis": data.basis.strip(),
    }


def compute(payload: dict) -> dict:
    shift_start = seconds(datetime.fromisoformat(payload["shift_start"]))
    shift_end = seconds(datetime.fromisoformat(payload["shift_end"]))
    confirmed: list[tuple[int, int]] = []
    suspected: list[tuple[int, int]] = []
    for item in payload["intervals"]:
        start = seconds(datetime.fromisoformat(item["start"]))
        end = seconds(datetime.fromisoformat(item["end"]))
        if item["status"] == "confirmed":
            confirmed.append((start, end))
        elif item["status"] == "suspected":
            suspected.append((start, end))
    breaks = [
        (
            seconds(datetime.fromisoformat(item["start"])),
            seconds(datetime.fromisoformat(item["end"])),
        )
        for item in payload["breaks"]
    ]
    union = clip(confirmed, shift_start, shift_end)
    planned = clip(breaks, shift_start, shift_end)
    eligible_spans = subtract(union, planned)
    confirmed_seconds = total(union)
    eligible_seconds = total(eligible_spans)
    suspected_seconds = total(clip(suspected, shift_start, shift_end))
    return {
        **payload,
        "confirmed_seconds": confirmed_seconds,
        "planned_excluded_seconds": confirmed_seconds - eligible_seconds,
        "eligible_seconds": eligible_seconds,
        "suspected_seconds": suspected_seconds,
        "estimated_cost_minor": cost_minor(eligible_seconds, payload["rate_minor"]),
    }


def canonical(payload: dict) -> str:
    return json.dumps(payload, sort_keys=True, separators=(",", ":"))


def digest(payload: dict) -> str:
    return hashlib.sha256(canonical(payload).encode()).hexdigest()


def load(row: dict, shared_by: str | None = None) -> dict:
    payload = row["payload"]
    if isinstance(payload, str):
        payload = json.loads(payload)
    result = compute(payload)
    result.update(
        {
            "id": row["id"],
            "shift_key": row["shift_key"],
            "label": row["label"],
            "revision": row["revision"],
            "saved_at": row["updated"],
            "read_only": shared_by is not None,
        }
    )
    if shared_by is not None:
        result["shared_by"] = shared_by
    return result


@router.post("/calculate")
def calculate(data: SavedShift, u: Annotated[dict, Depends(session)]):
    throttle(("cost-calc", u["id"]), 120)
    return compute(normalize(data))


@router.post("/shifts")
def save_shift(data: SavedShift, u: Annotated[dict, Depends(session)]):
    if u.get("trial_until"):
        throttle(("trial-save", u["id"]), 12, 1800)
        if len(data.intervals) > 12 or len(data.breaks) > 6:
            raise HTTPException(
                422,
                "Temporary workspaces allow 12 interruptions and 6 breaks per record.",
            )
    throttle(("cost-save", u["id"]), 60)
    payload = normalize(data)
    # The label is part of the fingerprint so renaming a saved record is a
    # real revision instead of a silently dropped edit.
    fingerprint = digest(canonical({**payload, "label": data.label.strip()}))
    with database() as db:
        db.execute("select id from vt_users where id=%s for update", (u["id"],))
        existing = db.execute(
            "select * from vt_shift_costs where uid=%s and shift_key=%s for update",
            (u["id"], data.shift_key),
        ).fetchone()
        if existing and existing["payload_hash"] == fingerprint:
            row = existing
        # Compare under the same row locks as the write. An identical retry
        # above is safe even if the previous response never reached the client.
        elif data.expected_revision != (existing["revision"] if existing else 0):
            raise HTTPException(
                409,
                "The saved shift changed. Your draft was not saved. "
                "Review the latest record before editing it again.",
                headers={"X-Venturo-Conflict": "shift-revision"},
            )
        elif existing:
            revision = existing["revision"] + 1
            row = db.execute(
                """update vt_shift_costs set label=%s,shift_start=%s,shift_end=%s,
                payload=%s::jsonb,payload_hash=%s,revision=%s,updated=now()
                where id=%s returning *""",
                (
                    data.label.strip(),
                    data.shift_start,
                    data.shift_end,
                    json.dumps(payload),
                    fingerprint,
                    revision,
                    existing["id"],
                ),
            ).fetchone()
            db.execute(
                "insert into vt_shift_cost_revisions(record_id,revision,payload) values(%s,%s,%s::jsonb)",
                (row["id"], revision, json.dumps(payload)),
            )
        else:
            row = db.execute(
                """insert into vt_shift_costs
                (uid,shift_key,label,shift_start,shift_end,payload,payload_hash)
                values(%s,%s,%s,%s,%s,%s::jsonb,%s) returning *""",
                (
                    u["id"],
                    data.shift_key,
                    data.label.strip(),
                    data.shift_start,
                    data.shift_end,
                    json.dumps(payload),
                    fingerprint,
                ),
            ).fetchone()
            db.execute(
                "insert into vt_shift_cost_revisions(record_id,revision,payload) values(%s,1,%s::jsonb)",
                (row["id"], json.dumps(payload)),
            )
    return load(row)


class ShiftPage(BaseModel):
    limit: int = Field(default=50, ge=1, le=50)
    before: datetime | None = None
    before_id: int | None = Field(default=None, ge=1, le=2**63 - 1)

    @model_validator(mode="after")
    def valid_boundary(self) -> ShiftPage:
        if (self.before is None) != (self.before_id is None):
            raise ValueError("Use both saved timestamp and record ID.")
        if self.before is not None and self.before.utcoffset() is None:
            raise ValueError("Use a timezone-aware saved timestamp.")
        return self

    def params(self, user_id: int) -> tuple:
        return user_id, self.before, self.before, self.before_id, self.limit


@router.get("/shifts")
def list_shifts(u: Annotated[dict, Depends(session)], page: Annotated[ShiftPage, Query()]):
    with database() as db:
        rows = db.execute(
            """select * from vt_shift_costs where uid=%s
            and (%s::timestamptz is null or (updated,id) < (%s,%s))
            order by updated desc, id desc limit %s""",
            page.params(u["id"]),
        ).fetchall()
    return [load(row) for row in rows]


class ShareRequest(Form):
    expected_revision: int = Field(default=0, ge=0, strict=True)
    email: str = Field(max_length=254)

    @field_validator("email")
    @classmethod
    def valid_email(cls, value: str) -> str:
        import re

        value = value.strip().lower()
        if (
            not re.fullmatch(r"[a-z0-9_.+%-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+", value)
            or ".." in value
        ):
            raise ValueError("Enter a valid account email.")
        return value


def owned(db, rid: int, uid: int):
    return db.execute(
        "select id from vt_shift_costs where id=%s and uid=%s", (rid, uid)
    ).fetchone()


@router.get("/shifts/shared")
def list_shared_shifts(
    u: Annotated[dict, Depends(session)], page: Annotated[ShiftPage, Query()]
):
    with database() as db:
        rows = db.execute(
            """select c.*, o.email as owner_email from vt_shift_cost_shares s
            join vt_shift_costs c on c.id=s.record_id
            join vt_users o on o.id=c.uid
            where s.recipient_uid=%s
            and (%s::timestamptz is null or (c.updated,c.id) < (%s,%s))
            order by c.updated desc, c.id desc limit %s""",
            page.params(u["id"]),
        ).fetchall()
    return [load(row, shared_by=row["owner_email"]) for row in rows]


@router.get("/shifts/{rid}")
def get_shift(rid: int, u: Annotated[dict, Depends(session)]):
    with database() as db:
        row = db.execute(
            "select * from vt_shift_costs where id=%s and uid=%s", (rid, u["id"])
        ).fetchone()
        if row:
            return load(row)
        shared = db.execute(
            """select c.*, o.email as owner_email from vt_shift_cost_shares s
            join vt_shift_costs c on c.id=s.record_id
            join vt_users o on o.id=c.uid
            where s.record_id=%s and s.recipient_uid=%s""",
            (rid, u["id"]),
        ).fetchone()
    if not shared:
        raise HTTPException(404, "Shift record unavailable.")
    return load(shared, shared_by=shared["owner_email"])


@router.post("/shifts/{rid}/share")
def share_shift(rid: int, data: ShareRequest, u: Annotated[dict, Depends(session)]):
    throttle(("cost-share", u["id"]), 60)
    with database() as db:
        # Serialize the grant with saves so the reviewed revision is still
        # current when access starts. Existing grants follow later revisions.
        record = db.execute(
            "select revision from vt_shift_costs where id=%s and uid=%s for update",
            (rid, u["id"]),
        ).fetchone()
        if not record:
            raise HTTPException(404, "Shift record unavailable.")
        if record["revision"] != data.expected_revision:
            raise HTTPException(
                409,
                "Sharing stopped. Reopen the latest shift and review it before sharing.",
                headers={"X-Venturo-Conflict": "shift-revision"},
            )
        recipient = db.execute(
            "select id,email,enabled from vt_users where email=%s and trial_until is null",
            (data.email,),
        ).fetchone()
        if not recipient:
            raise HTTPException(404, "Sharing is unavailable for that address.")
        if recipient["id"] == u["id"]:
            raise HTTPException(422, "You already own this record.")
        if not recipient["enabled"]:
            raise HTTPException(409, "That account is suspended.")
        db.execute(
            """insert into vt_shift_cost_shares(record_id,recipient_uid) values(%s,%s)
            on conflict(record_id,recipient_uid) do nothing""",
            (rid, recipient["id"]),
        )
    return {"ok": True, "email": recipient["email"]}


@router.get("/shifts/{rid}/shares")
def list_shares(rid: int, u: Annotated[dict, Depends(session)]):
    with database() as db:
        if not owned(db, rid, u["id"]):
            raise HTTPException(404, "Shift record unavailable.")
        return db.execute(
            """select s.recipient_uid, r.email, s.created from vt_shift_cost_shares s
            join vt_users r on r.id=s.recipient_uid
            where s.record_id=%s order by s.created, s.recipient_uid""",
            (rid,),
        ).fetchall()


@router.post("/shifts/{rid}/shares/{recipient}/remove")
def revoke_share(rid: int, recipient: int, u: Annotated[dict, Depends(session)]):
    throttle(("cost-share", u["id"]), 60)
    with database() as db:
        if not owned(db, rid, u["id"]):
            raise HTTPException(404, "Shift record unavailable.")
        db.execute(
            "delete from vt_shift_cost_shares where record_id=%s and recipient_uid=%s",
            (rid, recipient),
        )
    return {"ok": True}
