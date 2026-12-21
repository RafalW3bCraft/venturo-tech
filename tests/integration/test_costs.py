"""Disposable PostgreSQL checks for confirmed interruption cost records."""

import os
import secrets
import uuid

import pytest
from fastapi.testclient import TestClient

from backend.api import workspace as ws
from backend.api.hosted import app

origin = "https://testserver"
creds = {"email": "costs@example.invalid", "password": "test only and long enough"}
other = {"email": "other-costs@example.invalid", "password": "test only and long enough"}


@pytest.fixture
def clients(monkeypatch):
    url = os.getenv("TEST_DATABASE_URL")
    if not url:
        pytest.skip("Requires disposable TEST_DATABASE_URL")
    import psycopg

    schema = "vt_" + uuid.uuid4().hex
    with psycopg.connect(url, autocommit=True) as c:
        c.execute("create schema " + schema)
        monkeypatch.setenv("DATABASE_URL", url)
        monkeypatch.setenv("PGOPTIONS", "-c search_path=" + schema)
        monkeypatch.setenv("VENTURO_ORIGIN", origin)
        monkeypatch.setenv("VENTURO_ADMIN_EMAIL", "owner@example.invalid")
        monkeypatch.setenv("VENTURO_ADMIN_PASSWORD", secrets.token_hex(24))
        monkeypatch.setattr(ws, "initialized", False)
        monkeypatch.setattr(ws, "limits", {})
        with TestClient(app, base_url=origin, headers={"origin": origin}) as a:
            b = TestClient(app, base_url=origin, headers={"origin": origin})
            yield a, b
            b.close()
        c.execute("drop schema " + schema + " cascade")


def shift(**overrides):
    data = {
        "shift_key": "shift-" + uuid.uuid4().hex,
        "label": "Line 2 Shift A",
        "shift_start": "2026-12-20T00:00:00Z",
        "shift_end": "2026-12-20T00:02:00Z",
        "intervals": [
            {
                "id": "a",
                "start": "2026-12-20T00:00:10Z",
                "end": "2026-12-20T00:00:40Z",
                "status": "confirmed",
                "label": "Filler jam",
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
            {
                "id": "br",
                "start": "2026-12-20T00:00:50Z",
                "end": "2026-12-20T00:01:00Z",
            }
        ],
        "rate_minor": 60000,
        "currency": "INR",
        "basis": "Supervisor estimate",
    }
    data.update(overrides)
    return data


def test_calculate_and_validation(clients):
    a, _b = clients
    assert a.post("/api/work/costs/calculate", json=shift()).status_code == 401
    assert a.post("/api/work/register", json=creds).is_success
    r = a.post("/api/work/costs/calculate", json=shift())
    assert r.status_code == 200
    data = r.json()
    assert data["confirmed_seconds"] == 60
    assert data["planned_excluded_seconds"] == 10
    assert data["eligible_seconds"] == 50
    assert data["estimated_cost_minor"] == 50000
    unknown = a.post(
        "/api/work/costs/calculate", json=shift(rate_minor=None, basis="")
    ).json()
    assert unknown["estimated_cost_minor"] is None
    zero = a.post("/api/work/costs/calculate", json=shift(rate_minor=0)).json()
    assert zero["estimated_cost_minor"] == 0
    assert (
        a.post("/api/work/costs/calculate", json=shift(basis="")).status_code == 422
    )
    assert (
        a.post(
            "/api/work/costs/calculate",
            json=shift(shift_start="2026-12-20T00:00:00"),
        ).status_code
        == 422
    )
    assert (
        a.post(
            "/api/work/costs/calculate",
            json=shift(shift_end="2026-12-22T00:00:01Z"),
        ).status_code
        == 422
    )


def test_save_idempotency_revisions_and_isolation(clients):
    a, b = clients
    assert a.post("/api/work/register", json=creds).is_success
    assert b.post("/api/work/register", json=other).is_success
    data = shift()
    first = a.post("/api/work/costs/shifts", json=data)
    assert first.status_code == 200
    saved = first.json()
    assert saved["revision"] == 1
    assert saved["eligible_seconds"] == 50
    assert saved["estimated_cost_minor"] == 50000
    duplicate = a.post("/api/work/costs/shifts", json=data).json()
    assert duplicate["revision"] == 1
    assert duplicate["id"] == saved["id"]
    corrected = a.post(
        "/api/work/costs/shifts",
        json={**data, "rate_minor": 70000},
    ).json()
    assert corrected["revision"] == 2
    assert corrected["estimated_cost_minor"] == 58333
    listed = a.get("/api/work/costs/shifts").json()
    assert len(listed) == 1
    assert listed[0]["revision"] == 2
    assert a.get("/api/work/costs/shifts/" + str(saved["id"])).json()[
        "estimated_cost_minor"
    ] == 58333
    assert b.get("/api/work/costs/shifts").json() == []
    assert b.get("/api/work/costs/shifts/" + str(saved["id"])).status_code == 404
    assert b.post("/api/work/costs/shifts", json=shift()).status_code == 200
    assert len(a.get("/api/work/costs/shifts").json()) == 1
    # A second identical submission from the same account never double-counts.
    assert len(a.get("/api/work/costs/shifts").json()) == 1


def test_revision_history_is_recorded(clients):
    a, _b = clients
    assert a.post("/api/work/register", json=creds).is_success
    data = shift()
    saved = a.post("/api/work/costs/shifts", json=data).json()
    a.post("/api/work/costs/shifts", json={**data, "rate_minor": 0})
    with ws.database() as db:
        rows = db.execute(
            "select revision, payload from vt_shift_cost_revisions where record_id=%s order by revision",
            (saved["id"],),
        ).fetchall()
    assert [row["revision"] for row in rows] == [1, 2]
    assert rows[0]["payload"]["rate_minor"] == 60000
    assert rows[1]["payload"]["rate_minor"] == 0


def test_handover_share_is_scoped_read_only_and_revocable(clients):
    a, b = clients
    c = TestClient(app, base_url=origin, headers={"origin": origin})
    assert a.post("/api/work/register", json=creds).is_success
    assert b.post("/api/work/register", json=other).is_success
    assert c.post(
        "/api/work/register",
        json={
            "email": "third-costs@example.invalid",
            "password": "test only and long enough",
        },
    ).is_success
    data = shift()
    saved = a.post("/api/work/costs/shifts", json=data).json()
    rid = saved["id"]
    assert saved["read_only"] is False
    # Before sharing, another account cannot read the record.
    assert b.get("/api/work/costs/shifts/" + str(rid)).status_code == 404
    assert b.get("/api/work/costs/shifts/shared").json() == []
    # Owner validation.
    assert (
        a.post(
            "/api/work/costs/shifts/" + str(rid) + "/share",
            json={"email": "missing@example.invalid"},
        ).status_code
        == 404
    )
    assert (
        a.post(
            "/api/work/costs/shifts/" + str(rid) + "/share",
            json={"email": creds["email"]},
        ).status_code
        == 422
    )
    # Share with b; b can read and export data but not list shares or revoke.
    shared = a.post(
        "/api/work/costs/shifts/" + str(rid) + "/share",
        json={"email": other["email"]},
    )
    assert shared.status_code == 200
    assert shared.json()["email"] == other["email"]
    # Duplicate share is idempotent.
    assert (
        a.post(
            "/api/work/costs/shifts/" + str(rid) + "/share",
            json={"email": other["email"]},
        ).status_code
        == 200
    )
    seen = b.get("/api/work/costs/shifts/" + str(rid))
    assert seen.status_code == 200
    body = seen.json()
    assert body["read_only"] is True
    assert body["shared_by"] == creds["email"]
    assert body["eligible_seconds"] == 50
    assert body["estimated_cost_minor"] == 50000
    listed = b.get("/api/work/costs/shifts/shared").json()
    assert len(listed) == 1 and listed[0]["id"] == rid
    assert b.get("/api/work/costs/shifts").json() == []
    assert b.get("/api/work/costs/shifts/" + str(rid) + "/shares").status_code == 404
    assert (
        b.post(
            "/api/work/costs/shifts/" + str(rid) + "/shares/1/remove",
            json={},
        ).status_code
        == 404
    )
    # Third account remains excluded.
    assert c.get("/api/work/costs/shifts/" + str(rid)).status_code == 404
    assert c.get("/api/work/costs/shifts/shared").json() == []
    # Owner sees the recipient; recipient cannot modify owner's record.
    shares = a.get("/api/work/costs/shifts/" + str(rid) + "/shares").json()
    assert [row["email"] for row in shares] == [other["email"]]
    recipient_id = shares[0]["recipient_uid"]
    # A recipient saving the same shift key creates their own separate record.
    b_saved = b.post("/api/work/costs/shifts", json=data).json()
    assert b_saved["id"] != rid
    assert a.get("/api/work/costs/shifts/" + str(rid)).json()["revision"] == 1
    # Revoke removes access for b and leaves the owner's record intact.
    revoked = a.post(
        "/api/work/costs/shifts/" + str(rid) + "/shares/" + str(recipient_id) + "/remove",
        json={},
    )
    assert revoked.status_code == 200
    assert b.get("/api/work/costs/shifts/" + str(rid)).status_code == 404
    assert b.get("/api/work/costs/shifts/shared").json() == []
    assert a.get("/api/work/costs/shifts/" + str(rid)).status_code == 200
    c.close()


def test_label_only_edit_creates_a_revision(clients):
    a, _b = clients
    assert a.post("/api/work/register", json=creds).is_success
    data = shift(label="Line 2 Shift A")
    first = a.post("/api/work/costs/shifts", json=data).json()
    assert first["revision"] == 1 and first["label"] == "Line 2 Shift A"
    renamed = a.post("/api/work/costs/shifts", json={**data, "label": "Line 2 Shift B"}).json()
    assert renamed["revision"] == 2
    assert renamed["label"] == "Line 2 Shift B"
    assert renamed["eligible_seconds"] == first["eligible_seconds"]
    repeat = a.post("/api/work/costs/shifts", json={**data, "label": "Line 2 Shift B"}).json()
    assert repeat["revision"] == 2
