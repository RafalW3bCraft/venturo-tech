# Operations, recovery and deployment

## Local verification

```sh
# Disposable local PostgreSQL, never production
export TEST_DATABASE_URL="postgresql://user:password@127.0.0.1:55432/postgres"
export PATH="$PWD/.venv/bin:$PATH"

python -m ruff check backend/api
python -m pytest tests/unit tests/integration/test_workspace.py \
  tests/integration/test_inspection.py tests/integration/test_costs.py -q
(cd frontend && npm ci && npm run format:check && npm test && npm run build)
(cd frontend && TEST_DATABASE_URL="$TEST_DATABASE_URL" npx playwright test)
python scripts/forge_coverage.py --check
```

Start the hosted app for manual checks with a disposable database:

```sh
DATABASE_URL="$TEST_DATABASE_URL" VENTURO_ORIGIN="" VENTURO_PROVIDER_CHECK="" \
  python -m uvicorn backend.api.hosted:app --host 127.0.0.1 --port 8127 --no-access-log
```

Optional production controls (safe to leave unset for the pilot):
`VENTURO_REQUIRE_MFA=1` blocks member sessions without two-factor until
enrollment; `VENTURO_RETENTION_DAYS=N` prunes observations, audit history and
expired throttle counters older than N days (shift cost evidence is kept);
`VENTURO_MFA_PEPPER` adds a deployment pepper to recovery-code hashing;
`VENTURO_ADMIN_TOTP_SECRET` (base32) requires an authenticator code for
administrator sign-in; `VENTURO_AUDIT_RETENTION_DAYS` sets audit retention
with a 90-day floor; `DEMO_RECORD=1` opts the demo spec into recording the
video artifact. `VENTURO_MAIL_PROVIDER=local` with `VENTURO_ALLOW_LOCAL_MAIL=1`
enables a local capture mailbox (vt_outbox / GET /api/work/outbox) for tests
only — never set these on a deployed service.

Do not point `DATABASE_URL` or `TEST_DATABASE_URL` at production. Do not set
provider keys or `VENTURO_PROVIDER_CHECK` unless a real provider check is
explicitly authorized.

## Render deployment hazard and database expiry

- Checked-in `render.yaml` names branch `contextcon/venturo-tech` with
  `autoDeployTrigger: commit` and a free PostgreSQL database `venturo-tech-db`.
- The December 19 audit recorded the free database expiry as **16 January 2027
  at 12:49 UTC**. This cycle could not re-verify the Render setting (no Render
  credentials in the session). Treat the date as a hard deadline until the
  account holder confirms otherwise.
- Live `https://venturo.cv/readyz` returned `{"ready":true}` after a cold-start
  delay on 2026-12-21. The live revision remains `2f9bc80`; this branch's
  candidate `77beba3` is **not deployed**.

### Authorized backup, migration and rollback checklist

Owner: Render account holder. Required before 2027-01-16 12:49 UTC.

1. In Render, open `venturo-tech-db`, trigger a backup or export
   `pg_dump --format=custom --no-owner --no-privileges "$PRODUCTION_DATABASE_URL" > venturo-YYYYMMDD.dump`
   from an authorized workstation. Store the file privately, record SHA-256.
2. Provision a separate disposable PostgreSQL database (do not overwrite the
   running database). Restore the dump into it, verify row counts for
   `vt_users`, `vt_events`, `vt_presets`, `vt_shift_costs`,
   `vt_shift_cost_revisions`, and sign in with a test account.
3. Choose a paid plan or external PostgreSQL before expiry; set `DATABASE_URL`
   on the Render service to the new database. Confirm `/readyz`, sign-in,
   protected routes, playback, shift-record save/open and report export.
4. Rollback target: prior Render deploy of `2f9bc80` and previous database
   connection string. Keep the old database read-only until smoke checks pass.
5. Record rehearsal date, operator, checksum, row counts and rollback result in
   this file before relying on saved data.

### Local rehearsal performed (2026-12-21, round 3)

`python scripts/db_rehearsal.py` against the disposable PostgreSQL proved the
procedure end to end: a source schema with a member, session, preset, saved
observation and shift cost record (two revisions) was dumped, restored into a
separate empty schema, and the restored data supported sign-in and returned
identical values (revision 2, 50 eligible seconds, ₹583.33). The authorized
Render backup/migration before 2027-01-16 12:49 UTC remains outstanding.
`VENTURO_ADMIN_TOTP_SECRET` (base32) optionally requires a TOTP code for the
administrator sign-in.

No production database was read, written or overwritten in this cycle.

## Release and rollback

1. Confirm `git status`, base/candidate SHAs and that no production `.env` is
   inherited by tests.
2. Run the local verification commands above; require fresh green results and
   `scripts/forge_coverage.py --check`.
3. Build the container and smoke-test `/readyz`, sign-in, desk, cost record and
   export before any authorized deployment.
4. Pushing to `contextcon/venturo-tech` triggers Render auto-deploy. Obtain
   explicit authorization before pushing. Roll back with the prior Render
   deploy and confirm readiness and playback.
