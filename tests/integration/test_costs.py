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
other = {
    "email": "other-costs@example.invalid",
    "password": "test only and long enough",
}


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
    assert a.post("/api/work/costs/calculate", json=shift(basis="")).status_code == 422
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
        json={**data, "rate_minor": 70000, "expected_revision": saved["revision"]},
    ).json()
    assert corrected["revision"] == 2
    assert corrected["estimated_cost_minor"] == 58333
    listed = a.get("/api/work/costs/shifts").json()
    assert len(listed) == 1
    assert listed[0]["revision"] == 2
    assert (
        a.get("/api/work/costs/shifts/" + str(saved["id"])).json()[
            "estimated_cost_minor"
        ]
        == 58333
    )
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
    a.post(
        "/api/work/costs/shifts",
        json={**data, "rate_minor": 0, "expected_revision": saved["revision"]},
    )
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
            json={"expected_revision": 1, "email": "missing@example.invalid"},
        ).status_code
        == 404
    )
    assert (
        a.post(
            "/api/work/costs/shifts/" + str(rid) + "/share",
            json={"expected_revision": 1, "email": creds["email"]},
        ).status_code
        == 422
    )
    # Share with b; b can read and export data but not list shares or revoke.
    shared = a.post(
        "/api/work/costs/shifts/" + str(rid) + "/share",
        json={"expected_revision": 1, "email": other["email"]},
    )
    assert shared.status_code == 200
    assert shared.json()["email"] == other["email"]
    # Duplicate share is idempotent.
    assert (
        a.post(
            "/api/work/costs/shifts/" + str(rid) + "/share",
            json={"expected_revision": 1, "email": other["email"]},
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
        "/api/work/costs/shifts/"
        + str(rid)
        + "/shares/"
        + str(recipient_id)
        + "/remove",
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
    renamed = a.post(
        "/api/work/costs/shifts",
        json={**data, "label": "Line 2 Shift B", "expected_revision": first["revision"]},
    ).json()
    assert renamed["revision"] == 2
    assert renamed["label"] == "Line 2 Shift B"
    assert renamed["eligible_seconds"] == first["eligible_seconds"]
    repeat = a.post(
        "/api/work/costs/shifts",
        json={**data, "label": "Line 2 Shift B", "expected_revision": first["revision"]},
    ).json()
    assert repeat["revision"] == 2


def test_trial_scope_cleanup_and_public_policies(clients):
    a, b = clients
    for path in ["/terms", "/privacy"]:
        assert a.get(path).status_code == 200
    trial = a.post("/api/work/trial", json={})
    assert trial.is_success and trial.json()["trial"]
    uid = trial.json()["id"]
    assert a.get("/").status_code == 200
    assert a.post("/api/work/trial", json={}).status_code == 403
    assert a.get("/api/work/users").status_code == 403
    assert a.get("/api/work/events").status_code == 403
    assert (
        a.post(
            "/api/work/handover/translate", json={"text": "Test", "target": "ta-IN"}
        ).status_code
        == 403
    )
    assert a.get("/api/work/costs/shifts/shared").status_code == 403
    assert b.post("/api/work/register", json=creds).is_success
    assert b.post("/api/work/trial", json={}).status_code == 409
    saved = a.post("/api/work/costs/shifts", json=shift()).json()
    assert saved["estimated_cost_minor"] == 50000
    assert len(a.get("/api/work/costs/shifts").json()) == 1
    assert b.get("/api/work/costs/shifts").json() == []
    assert (
        a.post(
            "/api/work/costs/shifts/1/share", json={"email": creds["email"]}
        ).status_code
        == 403
    )
    assert a.post("/api/work/logout", json={}).is_success
    assert a.get("/api/work/session").json() is None
    with ws.database() as db:
        assert not db.execute("select id from vt_users where id=%s", (uid,)).fetchone()
        assert not db.execute(
            "select id from vt_shift_costs where uid=%s", (uid,)
        ).fetchone()
        assert db.execute(
            "select id from vt_users where email=%s", (creds["email"],)
        ).fetchone()


def test_trial_expiry_and_disabled_mode(clients, monkeypatch):
    a, b = clients
    monkeypatch.setenv("VENTURO_REQUIRE_MFA", "1")
    assert a.post("/api/work/trial", json={}).status_code == 403
    monkeypatch.delenv("VENTURO_REQUIRE_MFA")
    uid = a.post("/api/work/trial", json={}).json()["id"]
    with ws.database() as db:
        db.execute(
            "update vt_users set trial_until=now()-interval '1 minute' where id=%s",
            (uid,),
        )
    assert a.get("/api/work/costs/shifts").status_code == 401
    assert b.post("/api/work/trial", json={}).is_success
    with ws.database() as db:
        assert not db.execute("select id from vt_users where id=%s", (uid,)).fetchone()


def test_handover_opt_in(clients, monkeypatch):
    import httpx

    from backend.api import handover

    a, _ = clients
    path = "/api/work/handover/translate"
    data = {"text": "Check the guide rail.", "target": "hi-IN"}
    monkeypatch.delenv("SARVAM_API_KEY", raising=False)
    assert a.post(path, json=data).status_code == 401
    assert a.post("/api/work/register", json=creds).is_success
    assert a.post(path, json=data).status_code == 503
    monkeypatch.setenv("SARVAM_API_KEY", "test-placeholder")
    assert a.get("/api/work/session").json()["sarvam"]
    for invalid in [
        {"text": "   "},
        {"text": "check@example.invalid"},
        {"target": "xx"},
        {"text": "a" * 501},
        {"email": "secret"},
    ]:
        assert a.post(path, json={**data, **invalid}).status_code == 422

    def translate(url, headers, json, timeout, follow_redirects):
        assert url == "https://api.sarvam.ai/translate" and not follow_redirects
        assert headers == {"api-subscription-key": "test-placeholder"}
        assert json == {
            "input": data["text"],
            "model": "sarvam-translate:v1",
            "source_language_code": "en-IN",
            "target_language_code": data["target"],
        }
        return httpx.Response(
            200,
            json={"translated_text": "गाइड रेल की जाँच करें।"},
            request=httpx.Request("POST", url),
        )

    monkeypatch.setattr(handover.httpx, "post", translate)
    answer = a.post(path, json=data).json()
    assert answer["text"] == "गाइड रेल की जाँच करें।" and answer["characters"] == len(
        data["text"]
    )

    def timeout(*args, **kwargs):
        raise httpx.ReadTimeout("secret-provider-detail")

    monkeypatch.setattr(handover.httpx, "post", timeout)
    failed = a.post(path, json={**data, "target": "ta-IN"})
    assert failed.status_code == 502 and "secret-provider-detail" not in failed.text


def test_stale_shift_cannot_overwrite_another_tab(clients):
    a, _ = clients
    assert a.post("/api/work/register", json=creds).is_success
    path = "/api/work/costs/shifts"
    draft = shift()
    first = a.post(path, json=draft).json()
    correction = {**draft, "rate_minor": 72000}
    # A client that did not open the saved revision cannot replace it.
    assert a.post(path, json=correction).status_code == 409
    correction["expected_revision"] = first["revision"]
    assert a.post(path, json=correction).json()["revision"] == 2
    # Retrying after a lost response should still be idempotent.
    assert a.post(path, json=correction).json()["revision"] == 2
    stale = {**draft, "expected_revision": 1, "label": "Old tab"}
    rejected = a.post(path, json=stale)
    assert rejected.status_code == 409
    assert rejected.headers["X-Venturo-Conflict"] == "shift-revision"
    assert a.post(path, json={**stale, "expected_revision": 3}).status_code == 409
    assert a.post(path, json={**stale, "expected_revision": True}).status_code == 422
    assert a.post(path, json=shift(expected_revision=1)).status_code == 409
    (latest,) = a.get(path).json()
    assert latest["revision"] == 2 and latest["rate_minor"] == 72000
    assert latest["label"] == draft["label"]
    assert a.post(path, json={**stale, "expected_revision": 2}).json()["revision"] == 3


def test_share_requires_reviewed_revision(clients):
    a, b = clients
    assert a.post("/api/work/register", json=creds).is_success
    assert b.post("/api/work/register", json=other).is_success
    url = "/api/work/costs/shifts"
    draft = shift()
    saved = a.post(url, json=draft).json()
    target = f"{url}/{saved['id']}/share"
    grant = {"email": other["email"]}
    updated = {**draft, "label": "Other tab", "expected_revision": 1}
    assert a.post(url, json=updated).json()["revision"] == 2
    assert a.post(target, json=grant).status_code == 409
    stale = a.post(target, json={**grant, "expected_revision": 1})
    assert stale.status_code == 409
    assert stale.headers["X-Venturo-Conflict"] == "shift-revision"
    assert b.get(url + "/shared").json() == []
    assert a.post(target, json={**grant, "expected_revision": 2}).is_success
    assert b.get(url + "/shared").json()[0]["label"] == "Other tab"


def test_shift_pages_are_scoped_stable_and_bounded(clients):
    a, b = clients
    assert a.post("/api/work/register", json=creds).is_success
    assert b.post("/api/work/register", json=other).is_success
    path = "/api/work/costs/shifts"
    ids = []
    for i in range(7):
        row = a.post(path, json=shift(label=f"Batch {i}")).json()
        ids.append(row["id"])
        assert a.post(
            f"{path}/{row['id']}/share",
            json={"email": other["email"], "expected_revision": 1},
        ).is_success
    with ws.database() as db:
        db.execute("update vt_shift_costs set updated='2026-12-25 10:00:00.123456+00'")
    assert b.post(path, json=shift(label="Separate owner")).is_success
    for client, url in ((a, path), (b, path + "/shared")):
        page = client.get(url, params={"limit": 5}).json()
        assert [r["id"] for r in page] == ids[::-1][:5]
        last = page[-1]
        params = {"before": last["saved_at"], "before_id": last["id"], "limit": 5}
        older = client.get(url, params=params).json()
        assert [r["id"] for r in older] == [ids[1], ids[0]]
        assert all(r["read_only"] == (client is b) for r in older)
        assert client.get(url, params={"limit": 51}).status_code == 422
        assert client.get(url, params={"before_id": 1}).status_code == 422
        assert client.get(url, params={**params, "before": "2026-12-25"}).status_code == 422
    assert len(a.get(path).json()) == 7
    assert b.get(path, params=params).json() == []
    assert a.get(path + "/shared", params=params).json() == []


def test_shift_history_beyond_default_window(clients):
    """Measure response sizes against a deterministic 51-record workload."""
    a, _ = clients
    assert a.post("/api/work/register", json=creds).is_success
    path = "/api/work/costs/shifts"
    ids = []
    for i in range(51):
        saved = a.post(path, json=shift(label=f"Line {i:02}"))
        assert saved.is_success
        ids.append(saved.json()["id"])
    baseline = a.get(path)
    assert len(baseline.json()) == 50
    query = {"limit": 6}
    seen = []
    while True:
        response = a.get(path, params=query)
        assert response.is_success
        page = response.json()
        if not seen:
            print(f"default={len(baseline.content)} bytes, first page={len(response.content)} bytes")
            assert len(response.content) < len(baseline.content) / 4
        seen.extend(item["id"] for item in page[:5])
        if len(page) <= 5:
            break
        assert len(seen) <= len(ids)
        query.update(before=page[4]["saved_at"], before_id=page[4]["id"])
    assert seen == ids[::-1]


def test_handover_checks_numbers_before_returning_translation(clients, monkeypatch):
    import httpx

    from backend.api import handover

    owner, _ = clients
    assert owner.post("/api/work/register", json=creds).is_success
    monkeypatch.setenv("SARVAM_API_KEY", "test-placeholder")
    path = "/api/work/handover/translate"
    source = "Line 2 at 10:30. Check 1.5 kg."

    def reply(url, **kwargs):
        return httpx.Response(
            200,
            json={"translated_text": output},
            request=httpx.Request("POST", url),
        )

    monkeypatch.setattr(handover.httpx, "post", reply)
    for output, target, status in [
        ("लाइन २ पर १०:३० बजे १.५ किलो जाँचें।", "hi-IN", 200),
        ("வரி ௨ இல் ௧௦:௩௦ மணிக்கு ௧.௫ கிலோ சரிபார்க்கவும்.", "ta-IN", 200),
        ("लाइन 2 पर 10:30 बजे 15 किलो जाँचें।", "hi-IN", 502),
        ("लाइन 2 पर 10:30 बजे जाँचें।", "hi-IN", 502),
        ("लाइन 2 पर 10:30 बजे -1.5 किलो जाँचें।", "hi-IN", 502),
        ("लाइन 2 पर 10:30 बजे 1.5 किलो 2 बार जाँचें।", "hi-IN", 502),
    ]:
        response = owner.post(path, json={"text": source, "target": target})
        assert response.status_code == status
        if status == 200:
            assert response.json()["text"] == output
        else:
            assert "numbers" in response.json()["detail"]
            assert output not in response.text and source not in response.text
