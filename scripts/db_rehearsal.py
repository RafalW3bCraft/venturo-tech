#!/usr/bin/env python3
"""Backup/restore rehearsal on disposable PostgreSQL schemas.

Creates a source schema with representative data (member, session, preset,
saved observation, shift cost record with revisions and a share), takes a
logical dump, restores it into a separate empty schema and verifies that the
restored data supports sign-in and returns identical values. Never touches a
production database: both schemas live in the disposable TEST_DATABASE_URL.
"""

from __future__ import annotations

import json
import os
import secrets
import sys
import uuid
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from fastapi.testclient import TestClient

from backend.api import workspace as ws
from backend.api.hosted import app

TABLES = [
    "vt_users",
    "vt_sessions",
    "vt_audit",
    "vt_presets",
    "vt_events",
    "vt_credit_requests",
    "vt_trial_calls",
    "vt_shift_costs",
    "vt_shift_cost_revisions",
    "vt_shift_cost_shares",
    "vt_mfa_recovery",
    "vt_throttle",
    "vt_outbox",
    "vt_admin_state",
]
IDENTITY = {
    "vt_users",
    "vt_presets",
    "vt_events",
    "vt_credit_requests",
    "vt_trial_calls",
    "vt_shift_costs",
    "vt_shift_cost_revisions",
    "vt_shift_cost_shares",
    "vt_mfa_recovery",
    "vt_outbox",
}
CASTS = {"timestamptz": "::timestamptz", "timestamp": "::timestamp", "jsonb": "::jsonb"}


def assert_schema(db, schema: str) -> None:
    current = db.execute("select current_schema() as name").fetchone()["name"]
    if current != schema:
        raise RuntimeError(
            "Refusing to continue: active schema " + str(current) + " != " + schema
        )


def dump_schema(url: str, schema: str) -> dict:
    with psycopg.connect(
        url, row_factory=dict_row, options="-c search_path=" + schema
    ) as db:
        assert_schema(db, schema)
        tables = {row["tablename"] for row in db.execute(
            "select tablename from pg_tables where schemaname=%s", (schema,)
        )}
        if tables != set(TABLES):
            raise RuntimeError("Rehearsal table manifest differs from the workspace schema")
        return {
            table: [
                {k: (v.isoformat() if hasattr(v, "isoformat") else v) for k, v in row.items()}
                for row in db.execute(f"select * from {table}").fetchall()
            ]
            for table in TABLES
        }


def restore_schema(url: str, schema: str, dump: dict) -> None:
    if set(dump) != set(TABLES):
        raise RuntimeError("Incomplete table manifest")
    with psycopg.connect(
        url, row_factory=dict_row, options="-c search_path=" + schema
    ) as db:
        assert_schema(db, schema)
        db.execute(ws.SCHEMA)
        types = {
            (row["table_name"], row["column_name"]): row["data_type"]
            for row in db.execute(
                """select table_name, column_name, data_type
                from information_schema.columns where table_schema=%s""",
                (schema,),
            ).fetchall()
        }
        for table in TABLES:
            rows = dump.get(table, [])
            if not rows:
                continue
            db.execute(f"delete from {table}")
            columns = list(rows[0].keys())
            if table in IDENTITY:
                prefix = f"insert into {table} ({', '.join(columns)}) overriding system value values "
            else:
                prefix = f"insert into {table} ({', '.join(columns)}) values "
            for row in rows:
                placeholders = []
                values = []
                for column in columns:
                    cast = CASTS.get(types.get((table, column), ""), "")
                    value = row[column]
                    if cast == "::jsonb" and isinstance(value, (dict, list)):
                        value = json.dumps(value)
                    placeholders.append("%s" + cast)
                    values.append(value)
                db.execute(
                    prefix + "(" + ", ".join(placeholders) + ")",
                    values,
                )
            if table in IDENTITY:
                db.execute(
                    f"""select setval(pg_get_serial_sequence('{schema}.{table}','id'),
                    greatest(coalesce((select max(id) from {table}), 1), 1))"""
                )
        db.commit()


def check_app_schema(url: str, schema: str) -> None:
    with psycopg.connect(url, row_factory=dict_row) as db:
        assert_schema(db, schema)


def build_source(url: str, schema: str) -> tuple[str, str]:
    os.environ["DATABASE_URL"] = url
    os.environ["PGOPTIONS"] = "-c search_path=" + schema
    check_app_schema(url, schema)
    os.environ.pop("VENTURO_PROVIDER_CHECK", None)
    os.environ["VENTURO_ORIGIN"] = "https://testserver"
    os.environ["VENTURO_ADMIN_EMAIL"] = "owner@example.invalid"
    os.environ["VENTURO_ADMIN_PASSWORD"] = secrets.token_hex(24)
    ws.initialized = False
    ws.limits = {}
    email = "rehearsal-" + uuid.uuid4().hex[:8] + "@example.invalid"
    password = "rehearsal passphrase long enough"
    with TestClient(app, base_url="https://testserver", headers={"origin": "https://testserver"}) as client:
        assert client.post(
            "/api/work/register", json={"email": email, "password": password}
        ).status_code == 200
        assert client.post(
            "/api/work/presets",
            json={"name": "Line 2", "source": "file", "zone": "centre", "threshold": 18},
        ).status_code == 200
        payload = {
            "shift_key": "rehearsal-" + uuid.uuid4().hex[:12],
            "label": "Line 2 Shift A",
            "shift_start": "2026-12-20T00:00:00Z",
            "shift_end": "2026-12-20T00:02:00Z",
            "intervals": [
                {
                    "id": "a",
                    "start": "2026-12-20T00:00:10Z",
                    "end": "2026-12-20T00:00:40Z",
                    "status": "confirmed",
                    "label": "Jam",
                },
                {
                    "id": "b",
                    "start": "2026-12-20T00:00:30Z",
                    "end": "2026-12-20T00:01:10Z",
                    "status": "confirmed",
                    "label": "Overlap",
                },
            ],
            "breaks": [
                {"id": "br", "start": "2026-12-20T00:00:50Z", "end": "2026-12-20T00:01:00Z"}
            ],
            "rate_minor": 60000,
            "currency": "INR",
            "basis": "Supervisor estimate",
        }
        saved = client.post("/api/work/costs/shifts", json=payload).json()
        assert saved["eligible_seconds"] == 50 and saved["estimated_cost_minor"] == 50000
        revised = client.post(
            "/api/work/costs/shifts",
            json={**payload, "rate_minor": 70000, "expected_revision": saved["revision"]},
        ).json()
        assert revised["revision"] == 2
        with TestClient(
            app, base_url="https://testserver", headers={"origin": "https://testserver"}
        ) as reader:
            recipient = "reader-" + email
            assert reader.post(
                "/api/work/register", json={"email": recipient, "password": password}
            ).is_success
            assert client.post(
                f"/api/work/costs/shifts/{saved['id']}/share",
                json={"email": recipient, "expected_revision": revised["revision"]},
            ).is_success
        event = {
            "decision_id": str(uuid.uuid4()),
            "agent": "shift-a",
            "zone": "centre",
            "source": "file",
            "samples": 5,
            "threshold": 18,
            "time": 7.3,
            "change": 3,
            "light": 6,
            "detail": 2,
        }
        assert client.post("/api/work/event", json=event).status_code == 200
    return email, password


def verify_target(url: str, schema: str, email: str, password: str) -> dict:
    os.environ["DATABASE_URL"] = url
    os.environ["PGOPTIONS"] = "-c search_path=" + schema
    check_app_schema(url, schema)
    ws.initialized = False
    ws.limits = {}
    with TestClient(app, base_url="https://testserver", headers={"origin": "https://testserver"}) as client:
        login = client.post(
            "/api/work/login", json={"email": email, "password": password}
        )
        assert login.status_code == 200, login.text
        records = client.get("/api/work/costs/shifts").json()
        assert len(records) == 1
        record = records[0]
        assert record["revision"] == 2
        assert record["eligible_seconds"] == 50
        assert record["estimated_cost_minor"] == 58333
        presets = client.get("/api/work/presets").json()
        assert [p["name"] for p in presets] == ["Line 2"]
        events = client.get("/api/work/events").json()
        assert len(events) == 1
        path = f"/api/work/costs/shifts/{record['id']}"
        with ws.database() as db:
            history = db.execute(
                "select revision, payload from vt_shift_cost_revisions "
                "where record_id=%s order by revision", (record["id"],)
            ).fetchall()
        assert [(row["revision"], row["payload"]["rate_minor"]) for row in history] == [
            (1, 60000), (2, 70000)
        ]
        with TestClient(
            app, base_url="https://testserver", headers={"origin": "https://testserver"}
        ) as reader:
            recipient = "reader-" + email
            assert reader.post(
                "/api/work/login", json={"email": recipient, "password": password}
            ).is_success
            assert reader.get("/api/work/costs/shifts").json() == []
            shared = reader.get(path).json()
            assert shared["read_only"] and shared["shared_by"] == email
            assert shared["revision"] == 2 and shared["estimated_cost_minor"] == 58333
            grants = client.get(path + "/shares").json()
            assert len(grants) == 1 and grants[0]["email"] == recipient
            assert client.post(f"{path}/shares/{grants[0]['recipient_uid']}/remove", json={}).is_success
            assert reader.get(path).status_code == 404
            assert reader.get("/api/work/costs/shifts/shared").json() == []
            # A new grant must still work after restoring generated identities.
            assert client.post(
                path + "/share", json={"email": recipient, "expected_revision": 2}
            ).is_success
            assert reader.get(path).json()["read_only"]
        return {
            "login": "ok",
            "revision_history": len(history),
            "reader": "read-only, revoked, restored",
            "records": len(records),
            "revision": record["revision"],
            "eligible_seconds": record["eligible_seconds"],
            "estimated_cost_minor": record["estimated_cost_minor"],
            "presets": len(presets),
            "events": len(events),
        }


def main() -> int:
    url = os.getenv("TEST_DATABASE_URL", "")
    if not url:
        print("Set TEST_DATABASE_URL to a disposable PostgreSQL instance.")
        return 2
    if not __debug__:
        raise RuntimeError("Verification requires Python assertions")
    if "options=" in url:
        print("Refusing a TEST_DATABASE_URL that carries its own options parameter.")
        return 2
    source = "vt_rehearsal_src_" + uuid.uuid4().hex[:8]
    target = "vt_rehearsal_dst_" + uuid.uuid4().hex[:8]
    with psycopg.connect(url, autocommit=True) as c:
        c.execute("create schema " + source)
        c.execute("create schema " + target)
    try:
        email, password = build_source(url, source)
        dump = dump_schema(url, source)
        print(
            "dumped rows:",
            {t: len(rows) for t, rows in dump.items() if rows},
        )
        restore_schema(url, target, dump)
        report = verify_target(url, target, email, password)
        print("restore verification:", json.dumps(report, sort_keys=True))
        print("REHEARSAL OK: backup restored into a separate schema and verified")
        return 0
    finally:
        with psycopg.connect(url, autocommit=True) as c:
            c.execute("drop schema if exists " + source + " cascade")
            c.execute("drop schema if exists " + target + " cascade")


if __name__ == "__main__":
    raise SystemExit(main())
