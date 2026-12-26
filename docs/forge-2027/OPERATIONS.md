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

## Render continuity · verified 26 December 2026

Render follows `contextcon/venturo-tech`. Check [NEXT.md](../../NEXT.md) and the current live deployment before changing releases. The free PostgreSQL 18 instance expires **16 January 2027 at 12:49 UTC**. Complete continuity work by 9 January to leave one week for validation. The earlier date is an internal target.

1. The account owner can review the price for a paid compute plan on the **existing** database, keeping the engine version and connection unchanged. Confirm that status returns to Available, the expiry is removed and Recovery is available. Check the earliest recoverable timestamp. [Render recovery](https://render.com/docs/postgresql-backups) describes plan limits.
2. For migration, first approve a private destination and a maintenance window. Keep credentials in the hosting secret store. Freeze writes and record a cutover time. Use an authorized, encrypted workstation, PostgreSQL 18 client tools and a private encrypted destination. Use a protected service file or password manager. Keep credentials and production backups out of chat, logs, shared drives and Git.
3. Restore only into an empty, isolated, approved target. Disable outgoing provider checks, mail and background jobs during the drill. Compare schema, row counts, constraints, indexes, sequence positions, revisions and grants. Validate with two dedicated synthetic users. Check login, new saves, history, reads, revocation and isolation. Do not browse customer rows. Record only aggregate results and recovery times privately.
4. Keep the old database intact. Switch the service connection only after verification and authorization. Check readiness, both competition links, practice calculations and member sign-in before reopening writes. If validation fails before reopening, restore the previous connection and redeploy. If writes have resumed, pause and reconcile changes before switching back to avoid data loss. Application rollback alone does not restore data.
5. Record the owner, observed recovery window, latest verified backup, restore duration and the next rehearsal date. The JSON shift download excludes prior revisions, access controls and other account data.

The [local drill](RELEASE_REPORT.md) used synthetic data only. A production recovery drill is still required.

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

## Sarvam Translate

Store SARVAM_API_KEY only in the server environment. Keep keys out of browser code, logs and the repository. The [Sarvam reference](https://docs.sarvam.ai/api-reference/text/translate-text) describes POST /translate and the api-subscription-key header. Venturo uses sarvam-translate:v1, en-IN input and hi-IN or ta-IN output, with a 500-character note limit. The user-facing endpoint is authenticated, rate limited and opt-in.

To run a bounded deployment check, set VENTURO_SARVAM_CHECK to a unique non-secret run label on the service before deploying. Leave it unset or blank in normal operation. One database marker is committed before any provider request. Changing the label initiates a new run. It sends at most two synthetic 13-character requests, one per language, using the standard handover provider call. It stops after a provider error. This can consume API credits. Search application logs for “Venturo Sarvam check”. Only the result category, language, input count and request time are reported. A script match and unchanged digits cannot certify translation quality. Complete [bilingual review](PILOT_EVALUATION.md) before external use. Clear the label after checking to avoid reruns after a database replacement.
