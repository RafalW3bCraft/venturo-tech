"""Single-site pilot identity, permissions and short-lived session management."""

import base64
import binascii
import hashlib
import hmac
import os
import re
import secrets
import struct
import threading
import time
import urllib.parse
from contextlib import contextmanager
from typing import Annotated, Literal

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from psycopg.rows import dict_row
from pydantic import BaseModel, ConfigDict, Field, SecretStr, field_validator

from .inspection import nim_key

auth_router = APIRouter(prefix="/api/work")
router = APIRouter(prefix="/api/work")
initialized = False
retention_checked = 0.0
lock = threading.Lock()
costly = threading.BoundedSemaphore(2)
limits = {}
COOKIE = "__Host-venturo"
SCHEMA = """
CREATE TABLE IF NOT EXISTS vt_users (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, email text unique not null,
 verifier text, role text not null check(role in ('admin','operator','viewer')),
 enabled boolean not null default true, verified boolean not null default false,
 alerts boolean not null default false, challenge text, deadline timestamptz,
 last_alert timestamptz, created timestamptz default now());
ALTER TABLE vt_users ADD COLUMN IF NOT EXISTS trial_until timestamptz;
CREATE INDEX IF NOT EXISTS vt_trial_end ON vt_users(trial_until) WHERE trial_until IS NOT NULL;
ALTER TABLE vt_users ADD COLUMN IF NOT EXISTS totp_secret text;
ALTER TABLE vt_users ADD COLUMN IF NOT EXISTS mfa_enabled boolean not null default false;
ALTER TABLE vt_users ADD COLUMN IF NOT EXISTS totp_used bigint;
CREATE TABLE IF NOT EXISTS vt_credit_requests (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, uid bigint NOT NULL REFERENCES vt_users(id) ON DELETE CASCADE,
 amount integer NOT NULL CHECK(amount BETWEEN 1 AND 60), created timestamptz NOT NULL,
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','approved','declined')),
 decided timestamptz, actor bigint REFERENCES vt_users(id));
CREATE UNIQUE INDEX IF NOT EXISTS vt_one_pending ON vt_credit_requests(uid) WHERE state='pending';
CREATE INDEX IF NOT EXISTS vt_credit_owner ON vt_credit_requests(uid,id DESC);
CREATE TABLE IF NOT EXISTS vt_trial_calls (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, uid bigint NOT NULL REFERENCES vt_users(id) ON DELETE CASCADE,
 started timestamptz NOT NULL, finished timestamptz,
 bucket text NOT NULL CHECK(bucket IN ('daily','extra','active')),
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','ok','failed')));
CREATE INDEX IF NOT EXISTS vt_calls_owner ON vt_trial_calls(uid,started);
CREATE INDEX IF NOT EXISTS vt_calls_time ON vt_trial_calls(started);
CREATE TABLE IF NOT EXISTS vt_sessions (
 token text PRIMARY KEY, uid bigint references vt_users(id) on delete cascade,
 created timestamptz default now(), expires timestamptz default now()+interval '12 hours',
 admin_stamp text);
CREATE INDEX IF NOT EXISTS vt_session_owner ON vt_sessions(uid);
CREATE TABLE IF NOT EXISTS vt_audit (
 actor bigint not null, target bigint not null, action text not null, created timestamptz default now());
CREATE TABLE IF NOT EXISTS vt_presets (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, uid bigint not null references vt_users(id) on delete cascade,
 name text not null, source text not null, zone text not null, threshold integer not null,
 unique(uid, name));
CREATE TABLE IF NOT EXISTS vt_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, uid bigint references vt_users(id) on delete cascade,
 source text not null, signal text not null, seconds real, detail text not null, delivery text not null, created timestamptz default now());
CREATE TABLE IF NOT EXISTS vt_shift_costs (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, uid bigint not null references vt_users(id) on delete cascade,
 shift_key text not null, label text not null default '', shift_start timestamptz not null, shift_end timestamptz not null,
 payload jsonb not null, payload_hash text not null, revision integer not null default 1,
 created timestamptz not null default now(), updated timestamptz not null default now(),
 unique(uid, shift_key));
CREATE TABLE IF NOT EXISTS vt_shift_cost_revisions (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 record_id bigint not null references vt_shift_costs(id) on delete cascade,
 revision integer not null, payload jsonb not null, created timestamptz not null default now(),
 unique(record_id, revision));
CREATE INDEX IF NOT EXISTS vt_shift_cost_owner ON vt_shift_costs(uid, updated DESC);
CREATE TABLE IF NOT EXISTS vt_shift_cost_shares (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 record_id bigint not null references vt_shift_costs(id) on delete cascade,
 recipient_uid bigint not null references vt_users(id) on delete cascade,
 created timestamptz not null default now(), unique(record_id, recipient_uid));
CREATE INDEX IF NOT EXISTS vt_shift_cost_share_recipient ON vt_shift_cost_shares(recipient_uid, record_id);
CREATE TABLE IF NOT EXISTS vt_throttle (
 key text primary key, window_end timestamptz not null, count integer not null);
CREATE INDEX IF NOT EXISTS vt_throttle_end ON vt_throttle(window_end);
CREATE TABLE IF NOT EXISTS vt_mfa_recovery (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 uid bigint not null references vt_users(id) on delete cascade,
 code_hash text not null, used timestamptz, created timestamptz not null default now());
CREATE INDEX IF NOT EXISTS vt_mfa_recovery_owner ON vt_mfa_recovery(uid, used);
CREATE TABLE IF NOT EXISTS vt_outbox (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 uid bigint references vt_users(id) on delete cascade,
 address text not null, subject text not null, body text not null,
 created timestamptz not null default now());
CREATE INDEX IF NOT EXISTS vt_outbox_owner ON vt_outbox(uid, id DESC);
CREATE TABLE IF NOT EXISTS vt_admin_state (
 key text primary key, value bigint not null);
"""


@contextmanager
def database():
    global initialized, retention_checked
    if not os.getenv("DATABASE_URL"):
        raise HTTPException(503, "Account storage is offline. Try again shortly.")
    try:
        with psycopg.connect(
            os.environ["DATABASE_URL"], connect_timeout=5, row_factory=dict_row
        ) as db:
            if not initialized:
                with lock:
                    if not initialized:
                        db.execute(SCHEMA)
                        apply_retention(db)
                        db.commit()
                        initialized = True
                        retention_checked = time.monotonic()
            elif not retention_checked or time.monotonic() - retention_checked >= 3600:
                with lock:
                    if (
                        not retention_checked
                        or time.monotonic() - retention_checked >= 3600
                    ):
                        apply_retention(db)
                        db.commit()
                        retention_checked = time.monotonic()
            yield db
    except psycopg.Error:
        raise HTTPException(
            503, "Account storage is unavailable. Try again shortly."
        ) from None


def apply_retention(db):
    """Prune operational rows past the configured retention window.

    VENTURO_RETENTION_DAYS (positive integer) enables pruning of saved
    observations, audit history and expired throttle counters. Shift cost
    records and revisions are business evidence and are never pruned here.
    """
    days = os.getenv("VENTURO_RETENTION_DAYS", "")
    if not (days.isascii() and days.isdigit()) or int(days) <= 0:
        return
    span = str(int(days)) + " days"
    for table, column in (("vt_events", "created"), ("vt_throttle", "window_end")):
        db.execute(
            f"delete from {table} where {column} < now() - %s::interval",
            (span,),
        )
    # Security audit history keeps at least a 90-day floor and can use its
    # own window via VENTURO_AUDIT_RETENTION_DAYS.
    audit_days = os.getenv("VENTURO_AUDIT_RETENTION_DAYS", "")
    if audit_days.isascii() and audit_days.isdigit() and int(audit_days) > 0:
        audit_span = max(90, int(audit_days))
    else:
        audit_span = max(90, int(days))
    db.execute(
        "delete from vt_audit where created < now() - %s::interval",
        (str(audit_span) + " days",),
    )


def throttle(key, maximum, period=60):
    if os.getenv("DATABASE_URL"):
        # Shared counters survive restarts and work across multiple processes.
        name = digest("throttle:" + repr(key))
        with database() as db:
            row = db.execute(
                """insert into vt_throttle(key,window_end,count)
                values(%s,now()+(%s*interval '1 second'),1)
                on conflict(key) do update set
                  count=case when vt_throttle.window_end<=now() then 1 else vt_throttle.count+1 end,
                  window_end=case when vt_throttle.window_end<=now()
                    then now()+(%s*interval '1 second') else vt_throttle.window_end end
                returning count""",
                (name, period, period),
            ).fetchone()
            if row["count"] > maximum:
                raise HTTPException(429, "Rate limit reached. Try again later.")
            if row["count"] % 100 == 1:
                db.execute(
                    "delete from vt_throttle where window_end < now() - interval '1 hour'"
                )
        return
    now = time.monotonic()
    with lock:
        if len(limits) > 3000:
            for k in list(limits):
                if limits[k][0] < now:
                    del limits[k]
            if len(limits) > 3000:
                raise HTTPException(429, "Busy. Try again shortly.")
        end, n = limits.get(key, (0, 0))
        if end <= now:
            end, n = now + period, 0
        if n >= maximum:
            raise HTTPException(429, "Rate limit reached. Try again later.")
        limits[key] = (end, n + 1)


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def derive(password, salt):
    with costly:
        return hashlib.scrypt(
            password.encode(),
            salt=bytes.fromhex(salt),
            n=32768,
            r=8,
            p=3,
            maxmem=64 * 1024**2,
        ).hex()


def mail_ready():
    if os.getenv("VENTURO_MAIL_PROVIDER") == "local":
        # Local capture is a development/test provider; deployments must set
        # both variables explicitly and never in production.
        return os.getenv("VENTURO_ALLOW_LOCAL_MAIL") == "1"
    if os.getenv("VENTURO_MAIL_PROVIDER") == "gmail":
        return all(
            os.getenv(k)
            for k in (
                "GMAIL_CLIENT_ID",
                "GMAIL_CLIENT_SECRET",
                "GMAIL_REFRESH_TOKEN",
                "VENTURO_MAIL_FROM",
            )
        )
    return bool(os.getenv("RESEND_API_KEY") and os.getenv("VENTURO_MAIL_FROM"))


def owner():
    return os.getenv("VENTURO_ADMIN_EMAIL", "admin@venturo.cv").strip().lower()


def stamp():
    return digest(owner() + "|" + os.getenv("VENTURO_ADMIN_PASSWORD", ""))


class Form(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)


class Login(Form):
    email: str = Field(max_length=254)
    password: SecretStr = Field(min_length=15, max_length=128)
    code: str | None = Field(default=None, max_length=16)

    @field_validator("email")
    @classmethod
    def validate_email(cls, value):
        import re

        value = value.strip().lower()
        if (
            not re.fullmatch(r"[a-z0-9_.+%-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+", value)
            or ".." in value
        ):
            raise ValueError("Enter a valid email")
        return value


def totp_code(secret: str, moment: float | None = None, step: int = 30) -> str:
    key = base64.b32decode(secret + "=" * ((8 - len(secret) % 8) % 8))
    counter = int((time.time() if moment is None else moment) // step)
    digest = hmac.new(key, struct.pack(">Q", counter), hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    value = struct.unpack(">I", digest[offset : offset + 4])[0] & 0x7FFFFFFF
    return str(value % 1_000_000).zfill(6)


def totp_valid(secret: str, code: str, window: int = 1) -> bool:
    if not secret or not re.fullmatch(r"[0-9]{6}", code or ""):
        return False
    now = time.time()
    return any(
        secrets.compare_digest(totp_code(secret, now + offset * 30), code)
        for offset in range(-window, window + 1)
    )


def totp_match(secret: str, code: str, window: int = 1) -> int | None:
    if not secret or not re.fullmatch(r"[0-9]{6}", code or ""):
        return None
    now = time.time()
    for offset in range(-window, window + 1):
        step = int((now + offset * 30) // 30)
        if secrets.compare_digest(totp_code(secret, step * 30), code):
            return step
    return None


def profile(u):
    return {
        **{k: u[k] for k in ("id", "email", "role", "verified", "alerts")},
        "trial": bool(u.get("trial_until")),
        "sarvam": bool(os.getenv("SARVAM_API_KEY", "").strip())
        and not u.get("trial_until"),
        "mfa": bool(u.get("mfa_enabled")),
        "mail": mail_ready(),
        "voice": bool(os.getenv("ASSEMBLYAI_API_KEY")),
        "dictation": bool(
            os.getenv("ASSEMBLYAI_API_KEY")
            and os.getenv("VENTURO_DICTATION") == "1"
            and u["role"] in ("operator", "admin")
        ),
        "nim": bool(nim_key()),
    }


TRIAL_ACCESS = {
    ("GET", "/"),
    ("GET", "/dashboard"),
    ("GET", "/inspect"),
    ("GET", "/api/work/session"),
    ("POST", "/api/work/logout"),
    ("GET", "/api/work/costs/shifts"),
    ("POST", "/api/work/costs/shifts"),
}


def session(request: Request):
    token = digest(request.cookies.get(COOKIE, ""))
    if COOKIE in request.cookies:
        with database() as db:
            u = db.execute(
                """SELECT u.id,u.email,u.role,u.verified,u.alerts,u.mfa_enabled,u.totp_used,u.trial_until,s.admin_stamp FROM vt_users u
            JOIN vt_sessions s ON s.uid=u.id WHERE token=%s AND expires>now() AND enabled AND (u.trial_until IS NULL OR u.trial_until>now())""",
                (token,),
            ).fetchone()
            if u and (
                u["role"] != "admin"
                or (u["email"] == owner() and u["admin_stamp"] == stamp())
            ):
                if (
                    u["trial_until"]
                    and (request.method, request.url.path) not in TRIAL_ACCESS
                ):
                    raise HTTPException(
                        403, "This temporary account is for shift calculations only."
                    )
                subject = request.headers.get("x-venturo-user")
                if subject is not None and subject != str(u["id"]):
                    raise HTTPException(409, "Account changed. Reopen the desk.")
                if (
                    os.getenv("VENTURO_REQUIRE_MFA") == "1"
                    and u["role"] != "admin"
                    and not u["mfa_enabled"]
                    and not request.url.path.startswith("/api/work/mfa")
                    and request.url.path
                    not in (
                        "/api/work/session",
                        "/api/work/me",
                        "/api/work/logout",
                        "/api/work/sessions",
                        "/api/work/end-others",
                        "/api/work/password",
                    )
                ):
                    raise HTTPException(
                        403,
                        "Enable two-factor authentication in your workspace "
                        "before continuing.",
                    )
                return u
    raise HTTPException(401, "Sign in to continue.")


def admin(u: Annotated[dict, Depends(session)]):
    if u["role"] != "admin":
        raise HTTPException(403, "Administrator access required.")
    return u


def operator(u: Annotated[dict, Depends(session)]):
    if u["role"] not in ("operator", "admin"):
        raise HTTPException(403, "Ask an administrator for operator access.")
    return u


@auth_router.post("/trial")
def start_trial(request: Request, response: Response):
    """A new isolated viewer for a single 30-minute cost exercise. No passwords or cloud access."""
    if (
        os.getenv("VENTURO_REQUIRE_MFA") == "1"
        or os.getenv("VENTURO_DISABLE_TRIAL") == "1"
    ):
        raise HTTPException(
            403, "Temporary workspaces are disabled. Sign in to continue."
        )
    if COOKIE in request.cookies:
        try:
            session(request)
        except HTTPException as exc:
            if exc.status_code != 401:
                raise
        else:
            raise HTTPException(409, "Sign out of your current workspace first.")
    throttle("shift-trials", 40, 3600)
    with database() as db:
        db.execute("delete from vt_users where trial_until<=now()")
        user = db.execute(
            """insert into vt_users(email,role,trial_until)
            values(%s,'viewer',now()+interval '30 minutes') returning *""",
            ("trial-" + secrets.token_hex(16) + "@example.invalid",),
        ).fetchone()
        return issue(db, user, response)


def issue(db, u, response):
    token = secrets.token_urlsafe(32)
    db.execute("delete from vt_sessions where expires<=now()")
    db.execute(
        "insert into vt_sessions(token,uid,admin_stamp) values (%s,%s,%s)",
        (digest(token), u["id"], stamp() if u["role"] == "admin" else None),
    )
    db.execute(
        """delete from vt_sessions where token in
       (select token from vt_sessions where uid=%s order by created desc offset 5)""",
        (u["id"],),
    )
    response.set_cookie(
        COOKIE,
        token,
        max_age=1800 if u.get("trial_until") else 43200,
        secure=True,
        httponly=True,
        samesite="strict",
        path="/",
    )
    return profile(u)


@auth_router.post("/register")
def register(data: Login, response: Response):
    throttle("registration", 200)
    if data.email != owner():
        salt = secrets.token_hex(16)
        verifier = salt + ":" + derive(data.password.get_secret_value(), salt)
        with database() as db:
            u = db.execute(
                "insert into vt_users(email,verifier,role) values(%s,%s,'viewer') on conflict do nothing returning *",
                (data.email, verifier),
            ).fetchone()
            if u:
                return issue(db, u, response)
    raise HTTPException(409, "Address unavailable. Sign in or use another email.")


@auth_router.post("/login")
def login(data: Login, response: Response):
    throttle("logins", 2000)
    throttle(("auth", digest(data.email)), 8)
    secret = data.password.get_secret_value()
    with database() as db:
        if data.email == owner():
            expected = os.getenv("VENTURO_ADMIN_PASSWORD", "")
            admin_totp = os.getenv("VENTURO_ADMIN_TOTP_SECRET", "")
            if len(expected) >= 24 and secrets.compare_digest(
                secret.encode(), expected.encode()
            ):
                if admin_totp:
                    try:
                        step = totp_match(admin_totp, (data.code or "").strip())
                    except (binascii.Error, ValueError):
                        raise HTTPException(
                            503, "Administrator two-factor is misconfigured."
                        ) from None
                    if step is None:
                        raise HTTPException(
                            401, "Authenticator code required or invalid."
                        )
                    fresh = db.execute(
                        """insert into vt_admin_state(key,value) values('totp_step',%s)
                        on conflict(key) do update set value=excluded.value
                        where vt_admin_state.value < excluded.value
                        returning value""",
                        (step,),
                    ).fetchone()
                    if not fresh:
                        raise HTTPException(
                            401, "Authenticator code required or invalid."
                        )
                u = db.execute(
                    """insert into vt_users(email,role) values (%s,'admin')
                  on conflict (email) do update set role='admin',verifier=NULL,enabled=true
                  where vt_users.role='admin' returning *""",
                    (owner(),),
                ).fetchone()
                if u:
                    return issue(db, u, response)
        else:
            u = db.execute(
                "select * from vt_users where email=%s and role!='admin' and trial_until is null for update",
                (data.email,),
            ).fetchone()
            salt, expected = u["verifier"].split(":") if u else ("00" * 16, "00" * 64)
            if (
                secrets.compare_digest(derive(secret, salt), expected)
                and u
                and u["enabled"]
            ):
                if u["mfa_enabled"]:
                    supplied = (data.code or "").strip()
                    step = totp_match(u["totp_secret"] or "", supplied)
                    if step is not None and step > (u["totp_used"] or -1):
                        db.execute(
                            "update vt_users set totp_used=%s where id=%s",
                            (step, u["id"]),
                        )
                    elif not consume_recovery_code(db, u["id"], supplied):
                        raise HTTPException(
                            401, "Authenticator code required or invalid."
                        )
                return issue(db, u, response)
    raise HTTPException(
        401, "Sign-in failed. Check credentials or contact your administrator."
    )


@router.get("/me")
def me(u: Annotated[dict, Depends(session)]):
    return profile(u)


@router.post("/logout")
def logout(request: Request, response: Response):
    with database() as db:
        row = db.execute(
            "delete from vt_sessions where token=%s returning uid",
            (digest(request.cookies.get(COOKIE, "")),),
        ).fetchone()
        if row:
            db.execute(
                "delete from vt_users where id=%s and trial_until is not null",
                (row["uid"],),
            )
    response.delete_cookie(COOKIE, secure=True, httponly=True, samesite="strict")
    return {"ok": True}


@router.get("/sessions")
def sessions(request: Request, u: Annotated[dict, Depends(session)]):
    with database() as db:
        return db.execute(
            "select created,expires,token=%s as current_session from vt_sessions where uid=%s and expires>now() order by created desc",
            (digest(request.cookies[COOKIE]), u["id"]),
        ).fetchall()


@router.post("/end-others")
def revoke(request: Request, u: Annotated[dict, Depends(session)]):
    with database() as db:
        db.execute(
            "delete from vt_sessions where uid=%s and token!=%s",
            (u["id"], digest(request.cookies[COOKIE])),
        )
    return {"ok": True}


@router.get("/users")
def members(u: Annotated[dict, Depends(admin)]):
    with database() as db:
        return db.execute(
            "select id,email,role,enabled,verified,created from vt_users where role!='admin' and trial_until is null order by id desc limit 500"
        ).fetchall()


class Grant(Form):
    role: Literal["viewer", "operator"]
    enabled: bool


@router.post("/users/{uid}")
def grant(uid: int, data: Grant, u: Annotated[dict, Depends(admin)]):
    with database() as db:
        if not db.execute(
            "update vt_users set role=%s,enabled=%s where id=%s and role!='admin' and trial_until is null",
            (data.role, data.enabled, uid),
        ).rowcount:
            raise HTTPException(404, "Member unavailable.")
        db.execute("delete from vt_sessions where uid=%s", (uid,))
        db.execute(
            "insert into vt_audit(actor,target,action) values(%s,%s,%s)",
            (u["id"], uid, data.role if data.enabled else "disabled"),
        )
    return {"ok": True}


@router.get("/audit")
def audit(u: Annotated[dict, Depends(admin)]):
    with database() as db:
        return db.execute(
            "select actor,target,action,created from vt_audit order by created desc limit 30"
        ).fetchall()


class Preset(Form):
    name: str = Field(pattern=r"^[a-zA-Z0-9][a-zA-Z0-9 _-]{0,31}$")
    source: Literal["gateway", "camera", "file"]
    zone: Literal["centre", "full"]
    threshold: int = Field(ge=1, le=100)


@router.get("/presets")
def presets(u: Annotated[dict, Depends(session)]):
    with database() as db:
        return db.execute(
            "select id,name,source,zone,threshold from vt_presets where uid=%s order by name",
            (u["id"],),
        ).fetchall()


@router.post("/presets")
def save_preset(data: Preset, u: Annotated[dict, Depends(session)]):
    throttle(("presets", u["id"]), 30)
    uid, name = u["id"], data.name.strip()
    with database() as db:
        db.execute("select id from vt_users where id=%s for update", (uid,))
        count = db.execute(
            "select count(*) as total from vt_presets where uid=%s and name<>%s",
            (uid, name),
        ).fetchone()
        if count["total"] >= 12:
            raise HTTPException(
                409, "Remove one of your 12 presets before adding another."
            )
        db.execute(
            """insert into vt_presets (uid,name,source,zone,threshold) values (%s,%s,%s,%s,%s)
            on conflict(uid,name) do update set source=excluded.source,zone=excluded.zone,threshold=excluded.threshold""",
            (uid, name, data.source, data.zone, data.threshold),
        )
    return {"ok": True}


@router.post("/presets/{pid}/remove")
def remove_preset(pid: int, u: Annotated[dict, Depends(session)]):
    with database() as db:
        if not db.execute(
            "delete from vt_presets where id=%s and uid=%s", (pid, u["id"])
        ).rowcount:
            raise HTTPException(404, "Preset unavailable.")
    return {"ok": True}


@router.post("/events/clear")
def clear_events(u: Annotated[dict, Depends(session)]):
    with database() as db:
        db.execute("delete from vt_events where uid=%s", (u["id"],))
    return {"ok": True}


class NewPassword(Form):
    current: SecretStr = Field(min_length=15, max_length=128)
    replacement: SecretStr = Field(min_length=15, max_length=128)


@router.post("/password")
def change_password(
    data: NewPassword,
    request: Request,
    response: Response,
    u: Annotated[dict, Depends(session)],
):
    if u["role"] == "admin":
        raise HTTPException(
            403, "Rotate the administrator password in hosting settings."
        )
    throttle(("password", u["id"]), 5, 600)
    old, new = data.current.get_secret_value(), data.replacement.get_secret_value()
    with database() as db:
        user = db.execute(
            """select * from vt_users where id=%s and enabled and role!='admin' for update""",
            (u["id"],),
        ).fetchone()
        if (
            not user
            or not db.execute(
                "select 1 from vt_sessions where uid=%s and token=%s and expires>now()",
                (u["id"], digest(request.cookies[COOKIE])),
            ).fetchone()
        ):
            raise HTTPException(401, "Sign in again.")
        salt, expected = user["verifier"].split(":")
        if not secrets.compare_digest(derive(old, salt), expected):
            raise HTTPException(403, "Check your current password.")
        if old == new:
            raise HTTPException(422, "Choose a different password.")
        salt = secrets.token_hex(16)
        db.execute(
            "update vt_users set verifier=%s where id=%s",
            (salt + ":" + derive(new, salt), u["id"]),
        )
        db.execute("delete from vt_sessions where uid=%s", (u["id"],))
        return issue(db, user, response)


@router.get("/mfa")
def mfa_status(u: Annotated[dict, Depends(session)]):
    return {"enabled": bool(u.get("mfa_enabled"))}


class MfaSetup(Form):
    password: SecretStr | None = Field(default=None, min_length=15, max_length=128)
    code: str | None = Field(default=None, min_length=6, max_length=16)


@router.post("/mfa/setup")
def mfa_setup(data: MfaSetup, u: Annotated[dict, Depends(session)]):
    if u["role"] == "admin":
        raise HTTPException(
            403, "Rotate the administrator password in hosting settings."
        )
    throttle(("mfa", u["id"]), 10, 600)
    secret = base64.b32encode(secrets.token_bytes(20)).decode().rstrip("=")
    codes: list[str] | None = None
    with database() as db:
        row = db.execute(
            "select * from vt_users where id=%s and role!='admin' for update",
            (u["id"],),
        ).fetchone()
        if not row:
            raise HTTPException(409, "Member account unavailable.")
        enabled = bool(row["mfa_enabled"])
        if enabled:
            # Rotating an active secret must not be possible from a bare
            # session: require the current password plus a valid code.
            if not data.password or not data.code:
                raise HTTPException(
                    422,
                    "Enter your current password and a valid code to change two-factor.",
                )
            salt, expected = row["verifier"].split(":")
            if not secrets.compare_digest(
                derive(data.password.get_secret_value(), salt), expected
            ):
                raise HTTPException(403, "Check your current password.")
            supplied = data.code.strip()
            if not totp_valid(
                row["totp_secret"] or "", supplied
            ) and not consume_recovery_code(db, u["id"], supplied):
                raise HTTPException(400, "Check the 6-digit code and try again.")
        db.execute(
            "update vt_users set totp_secret=%s, mfa_enabled=%s where id=%s",
            (secret, enabled, u["id"]),
        )
        if enabled:
            codes = issue_recovery_codes(db, u["id"])
        else:
            db.execute("delete from vt_mfa_recovery where uid=%s", (u["id"],))
    label = urllib.parse.quote("Venturo Tech:" + u["email"])
    result = {
        "secret": secret,
        "uri": "otpauth://totp/"
        + label
        + "?secret="
        + secret
        + "&issuer=Venturo%20Tech&digits=6&period=30",
    }
    if codes is not None:
        result["recovery_codes"] = codes
    return result


RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def recovery_digest(raw: str) -> str:
    pepper = os.getenv("VENTURO_MFA_PEPPER", "").encode()
    return hashlib.scrypt(
        raw.encode(),
        salt=b"venturo-recovery-v1" + pepper,
        n=16384,
        r=8,
        p=1,
        maxmem=64 * 1024**2,
    ).hex()


def issue_recovery_codes(db, uid: int) -> list[str]:
    db.execute("delete from vt_mfa_recovery where uid=%s", (uid,))
    codes = []
    for _ in range(8):
        raw = "".join(secrets.choice(RECOVERY_ALPHABET) for _ in range(8))
        code = raw[:4] + "-" + raw[4:]
        db.execute(
            "insert into vt_mfa_recovery(uid,code_hash) values(%s,%s)",
            (uid, recovery_digest(raw)),
        )
        codes.append(code)
    return codes


def consume_recovery_code(db, uid: int, supplied: str) -> bool:
    normalized = supplied.replace("-", "").replace(" ", "").upper()
    if len(normalized) != 8:
        return False
    return bool(
        db.execute(
            """update vt_mfa_recovery set used=now()
            where uid=%s and code_hash=%s and used is null returning id""",
            (uid, recovery_digest(normalized)),
        ).fetchone()
    )


class MfaCode(Form):
    code: str = Field(min_length=6, max_length=6)


@router.post("/mfa/enable")
def mfa_enable(data: MfaCode, u: Annotated[dict, Depends(session)]):
    if u["role"] == "admin":
        raise HTTPException(
            403, "Rotate the administrator password in hosting settings."
        )
    throttle(("mfa", u["id"]), 10, 600)
    with database() as db:
        row = db.execute(
            "select totp_secret from vt_users where id=%s and role!='admin' for update",
            (u["id"],),
        ).fetchone()
        if not row or not row["totp_secret"]:
            raise HTTPException(409, "Start two-factor setup first.")
        if not totp_valid(row["totp_secret"], data.code):
            raise HTTPException(400, "Check the 6-digit code and try again.")
        db.execute("update vt_users set mfa_enabled=true where id=%s", (u["id"],))
        codes = issue_recovery_codes(db, u["id"])
    return {"ok": True, "enabled": True, "recovery_codes": codes}


class MfaDisable(Form):
    password: SecretStr = Field(min_length=15, max_length=128)
    code: str = Field(min_length=6, max_length=6)


@router.post("/mfa/disable")
def mfa_disable(data: MfaDisable, u: Annotated[dict, Depends(session)]):
    if u["role"] == "admin":
        raise HTTPException(
            403, "Rotate the administrator password in hosting settings."
        )
    throttle(("mfa", u["id"]), 10, 600)
    with database() as db:
        row = db.execute(
            "select * from vt_users where id=%s and role!='admin' for update",
            (u["id"],),
        ).fetchone()
        if not row or not row["mfa_enabled"]:
            raise HTTPException(409, "Two-factor authentication is not enabled.")
        salt, expected = row["verifier"].split(":")
        if not secrets.compare_digest(
            derive(data.password.get_secret_value(), salt), expected
        ):
            raise HTTPException(403, "Check your current password.")
        if not totp_valid(row["totp_secret"] or "", data.code):
            raise HTTPException(400, "Check the 6-digit code and try again.")
        db.execute(
            "update vt_users set mfa_enabled=false, totp_secret=null where id=%s",
            (u["id"],),
        )
        db.execute("delete from vt_mfa_recovery where uid=%s", (u["id"],))
    return {"ok": True, "enabled": False}


class MfaRecovery(Form):
    password: SecretStr = Field(min_length=15, max_length=128)
    code: str = Field(min_length=6, max_length=16)


@router.post("/mfa/recovery")
def mfa_recovery(data: MfaRecovery, u: Annotated[dict, Depends(session)]):
    if u["role"] == "admin":
        raise HTTPException(
            403, "Rotate the administrator password in hosting settings."
        )
    throttle(("mfa", u["id"]), 10, 600)
    with database() as db:
        row = db.execute(
            "select * from vt_users where id=%s and role!='admin' for update",
            (u["id"],),
        ).fetchone()
        if not row or not row["mfa_enabled"]:
            raise HTTPException(409, "Two-factor authentication is not enabled.")
        salt, expected = row["verifier"].split(":")
        if not secrets.compare_digest(
            derive(data.password.get_secret_value(), salt), expected
        ):
            raise HTTPException(403, "Check your current password.")
        supplied = data.code.strip()
        if not totp_valid(
            row["totp_secret"] or "", supplied
        ) and not consume_recovery_code(db, u["id"], supplied):
            raise HTTPException(400, "Check the 6-digit code and try again.")
        codes = issue_recovery_codes(db, u["id"])
    return {"ok": True, "recovery_codes": codes}
