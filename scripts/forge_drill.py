"""Synthetic native PostgreSQL restore and four-client benchmark. Local use only.

Run with python scripts/forge_drill.py, a disposable loopback TEST_DATABASE_URL
with CREATEDB, and matching pg_dump / pg_restore clients on PATH. No real site,
external API or production credentials are needed. Run in a dedicated process.
"""

import json
import math
import os
import secrets
import subprocess
import tempfile
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack
from pathlib import Path

import psycopg
from db_rehearsal import app, build_source, verify_target
from fastapi.testclient import TestClient
from psycopg.conninfo import conninfo_to_dict, make_conninfo

ORIGIN = "https://testserver"
ROUTE = "/api/work/costs/shifts"


def sample(client, index, count):
    measurements = []
    for i in range(count):
        data = {
            "shift_key": "measure-" + uuid.uuid4().hex,
            "label": f"Practice {index} / {i}",
            "shift_start": "2026-12-20T10:00:00Z",
            "shift_end": "2026-12-20T10:02:00Z",
            "intervals": [
                {
                    "id": "a",
                    "status": "confirmed",
                    "label": "Feed",
                    "start": "2026-12-20T10:00:10Z",
                    "end": "2026-12-20T10:01:00Z",
                }
            ],
            "breaks": [],
            "rate_minor": 60000,
            "currency": "INR",
            "basis": "Practice",
        }
        start = time.perf_counter()
        r = client.post(ROUTE, json=data)
        elapsed = time.perf_counter() - start
        assert r.is_success and r.json()["estimated_cost_minor"] == 50000
        start = time.perf_counter()
        page = client.get(ROUTE, params={"limit": 6})
        read = time.perf_counter() - start
        assert page.is_success and page.json()[0]["shift_key"] == data["shift_key"]
        assert all(
            row["label"].startswith(f"Practice {index} / ") for row in page.json()
        )
        measurements.append((elapsed, read, len(page.content)))
    return measurements


def benchmark():
    with ExitStack() as stack:
        clients = []
        for i in range(4):
            client = stack.enter_context(
                TestClient(app, base_url=ORIGIN, headers={"origin": ORIGIN})
            )
            credentials = {
                "email": f"load{i}@example.invalid",
                "password": secrets.token_hex(16),
            }
            assert client.post("/api/work/register", json=credentials).is_success
            sample(client, i, 6)
            clients.append(client)
        with ThreadPoolExecutor(max_workers=4) as pool:
            start = time.perf_counter()
            cpu = time.process_time()
            futures = [pool.submit(sample, c, i, 20) for i, c in enumerate(clients)]
            rows = [pair for f in futures for pair in f.result()]
            cpu = time.process_time() - cpu
            seconds = time.perf_counter() - start
    results = {
        "pairs": len(rows),
        "wall_s": round(seconds, 3),
        "python_cpu_s": round(cpu, 3),
        "list_bytes": sum(r[2] for r in rows),
    }
    for col, name in enumerate(("save", "list")):
        series = sorted(r[col] * 1000 for r in rows)
        for pct in (50, 95, 99):
            results[f"{name}_p{pct}_ms"] = round(
                series[math.ceil(len(rows) * pct / 100) - 1], 2
            )
    return results


def main():
    cfg = conninfo_to_dict(os.environ.get("TEST_DATABASE_URL", ""))
    allowed = {"host", "user", "password", "port", "dbname"}
    if (
        not __debug__
        or cfg.get("host") != "127.0.0.1"
        or not cfg.keys() <= allowed
        or not cfg.get("port", "").isdigit()
        or not cfg.get("user")
        or not cfg.get("dbname")
    ):
        raise SystemExit(
            "Use an explicit disposable 127.0.0.1 test database, user and port."
        )
    for key in list(os.environ):
        if key.startswith(("PG", "VENTURO_")) or key == "DATABASE_URL":
            del os.environ[key]
    cfg["hostaddr"] = "127.0.0.1"
    source, target = ["vt_drill_" + uuid.uuid4().hex for _ in range(2)]
    child_env = {
        "PATH": os.environ["PATH"],
        "PGHOST": cfg["host"],
        "PGHOSTADDR": cfg["hostaddr"],
        "PGUSER": cfg["user"],
        "PGPORT": cfg["port"],
        "PGPASSWORD": cfg.get("password", ""),
    }
    with psycopg.connect(**cfg, autocommit=True) as db, ExitStack() as cleanup:
        print("PostgreSQL server version", db.info.server_version)
        for name in (source, target):
            db.execute("CREATE DATABASE " + name + " TEMPLATE template0")
            cleanup.callback(db.execute, "DROP DATABASE " + name)
        email, password = build_source(
            make_conninfo(**{**cfg, "dbname": source}), "public"
        )
        with tempfile.TemporaryDirectory() as temp:
            archive = Path(temp) / "synthetic.dump"
            subprocess.run(
                ["pg_dump", "-w", "-Fc", "-f", archive, source],
                env=child_env,
                check=True,
            )
            subprocess.run(
                [
                    "pg_restore",
                    "-w",
                    "--no-owner",
                    "--no-privileges",
                    "--exit-on-error",
                    "-d",
                    target,
                    archive,
                ],
                env=child_env,
                check=True,
            )
            print("Synthetic archive bytes", archive.stat().st_size)
        report = verify_target(
            make_conninfo(**{**cfg, "dbname": target}), "public", email, password
        )
        print("Restore", json.dumps(report, sort_keys=True))
        print(
            "In-process, local PostgreSQL only", json.dumps(benchmark(), sort_keys=True)
        )


if __name__ == "__main__":
    main()
