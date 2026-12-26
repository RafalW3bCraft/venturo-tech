# Current checkpoint · 26 December 2026 UTC

[Live pilot](https://venturo.cv/account) · [Release evidence](docs/forge-2027/RELEASE_REPORT.md) · [Proposal](docs/forge-2027/FORGE_PHASE1.md)

- HackerEarth showed **Published** for the FORGE 2027 Track 6 idea and the earlier ContextCon Challenge 7 entry. Preserve both. Do not submit another copy, even if a different team dashboard is empty.
- Two-tab recovery was verified on [963a441](https://github.com/RafalW3bCraft/venturo-tech/commit/963a441caff3dc88c9f371194138796987ad4776). The newer ₹600 correction survived, and the older tab kept its ₹700 draft as a separate record. Both persisted after reload. Trial ended.
- Live 65e4383 passed a six-record trial, including opening the oldest shift, checking both JSON files, reloading and ending the trial. The published archive predates this change.
- Owners with multiple pages can [save current shifts](docs/forge-2027/USER_GUIDE.md) in one JSON file up to 200 records. Page downloads remain available. This is not a database backup. The file omits past revisions and sharing permissions. A combined file is withheld on detected changes, repeated rows, interrupted reads or overflow.
- Release checks for this change passed 211 Python tests (2 optional skips), 72 frontend tests, production build and a synthetic restore with revision and sharing checks. Verify a six-shift combined file on the live trial after deployment.
- 0a3d880 added the 20-second synthetic practice recording. The bounded Render check on 26 December reported script and number checks passing for one synthetic 13-character note in Hindi (1,725 ms) and Tamil (1,355 ms). These two responses do not establish accuracy, p95 latency or billed cost. Trial translations are simulated. Keep the published Phase 1 ZIP unchanged.
- Render reported a 0.15 CPU and 512 MiB limit on 0a3d880. Between 10:00 and 10:15 UTC on 26 December, 16 one-minute samples peaked at 0.0051 CPU (rounded up) and 54.8 MiB. These observations are not a load test. The 0.5 CPU figure in the proposal is a planning assumption.
- Previous release results were 211 Python and 63 frontend passes, two optional skips, a successful production build and synthetic restore. Sampling 80 decoded frames at 4 Hz with the application detector found 16 dark and 16 overexposed samples. See [operations](docs/forge-2027/OPERATIONS.md#sarvam-translate).
- The previous handover check withholds translations when written numeric tokens differ. Trial downloads identify practice data. Provider responses were simulated. Check [pilot evaluation](docs/forge-2027/PILOT_EVALUATION.md) before testing real notes.
- Previous release checks included 210 Python and 62 frontend tests. Two optional tests skipped. Native synthetic PostgreSQL restore, revision history, reader access, revocation, re-grant and four-client measurements passed. See [release evidence](docs/forge-2027/RELEASE_REPORT.md).
- Render follows `contextcon/venturo-tech`. Check both branch heads and Render before editing. The rollback target for this release is [0a3d880](https://github.com/RafalW3bCraft/venturo-tech/commit/0a3d880d7331af2c12affa0439e0db4707b7c531). No schema change. Preserve Git history.
- Treat the current service as a supervised pilot. Target [database continuity](docs/forge-2027/OPERATIONS.md#render-continuity--verified-26-december-2026) by 9 January before expiry on 16 January 2027 at 12:49 UTC. Verify a dedicated translation key, measured usage and bilingual checks before a prototype demo.
- Phase 2 depends on shortlisting. Confirm organizer instructions before publishing a recording or more materials.

The notes below describe earlier runs. Their deployment, branch and submission status has been superseded.

---

# NEXT.md · FORGE 2027 checkpoint

## State

- Worktree: `/home/watcher/Desktop/venturo-tech-forge-2027`
- Branch: `forge-2027/industrial-intelligence`
- Base SHA: `afea7105cf97b1f9c973da5e97389d8cd0df0f2b`
- Candidate code SHA: `77beba37429fbcf2660f0cf3f3a247bda1b924b0`
- Documentation commit: follows candidate; check `git log -2 --oneline`
- Main worktree `/home/watcher/Desktop/venturo-tech` untouched; untracked prompt files preserved.
- Live deployment unchanged (`2f9bc80`); candidate not pushed or deployed.

## Last successful commands

```sh
export PATH="/home/watcher/Desktop/venturo-tech/.venv/bin:$PATH"
export TEST_DATABASE_URL="postgresql://watcher:fictional-test-password@127.0.0.1:55432/postgres"
python -m ruff check backend/api
python -m pytest tests/unit tests/integration/test_workspace.py tests/integration/test_inspection.py tests/integration/test_costs.py -q
(cd frontend && npm run format:check && npm test && npm run build)
(cd frontend && npx playwright test)
python scripts/forge_coverage.py --check
docker build -t venturo-forge-2027:local .   # succeeded; container smoke passed on port 8128
```

## Loop iteration · handover sharing

- Added `vt_shift_cost_shares`, owner share/list/revoke endpoints and a
  read-only shared view in the cost panel.
- Fresh: 137 Python tests, 52 Vitest, 16 Playwright product tests (including
  `handover.spec.ts`); coverage check regenerated; Kane `whoami` verified but
  the already-passing assistant objective was not re-run to conserve credits.
- Next locally actionable item: none blocking; remaining ledger items are
  external (Render migration, physical camera/HLS, email/speaker, live
  identities, labeled footage, security review) or deferred (Hindi/Tamil).

## Seven-round ECC audit/fix loop · Round 4 complete

- Local mail capture provider added (explicit opt-in, owner-scoped outbox)
  with integration and browser verification/opt-in journeys; real sending
  domain and speaker checks remain BLOCKED (gate 19).
- ECC round 4 (fastapi/database/security reviewers): 1 HIGH + 2 MEDIUM + 3
  LOW findings, all fixed with tests (see AUDIT.md round 4).
- Python tests now 145; browser suite 29 total (28 passed, 1 skipped demo).
- Kane assistant guard objective rerun on the round-4 build and passed
  (session `e6143746-1682-4c80-8696-9b7beddd76d4`).

## Seven-round ECC audit/fix loop · Round 3 complete

- Backup/restore rehearsal passed on a separate disposable schema
  (`scripts/db_rehearsal.py`); restored data supports sign-in and identical
  cost values. R-23 note updated; the authorized Render migration before
  2027-01-16 12:49 UTC is still outstanding.
- Optional administrator TOTP (`VENTURO_ADMIN_TOTP_SECRET`) added with an
  integration test; Python tests now 144.
- Kane objective not re-run this round: it passed in rounds 1–2 and this
  round changed no code on its path (admin-branch/env-gated options only).

## Seven-round ECC audit/fix loop · Round 2 complete

- Added optional production controls: `VENTURO_REQUIRE_MFA` enforcement and
  `VENTURO_RETENTION_DAYS` retention pruning (integration covered), plus
  `VENTURO_MFA_PEPPER` documented. Demo recording now opt-in via DEMO_RECORD=1.
- Python tests now 143. Gate 21 remains BLOCKED for admin MFA, edge rate
  limiting and independent review.
- Kane assistant guard objective rerun on the round-2 build and passed
  (session `e481ec19-651a-467f-9148-d77cd66e02b1`). Full browser suite: 27 passed, 1 skipped (demo opt-in).

## Seven-round ECC audit/fix loop · Round 1 complete

- Two ECC reviewers (code-reviewer + silent-failure-hunter; security-reviewer)
  audited the full branch diff; 10 findings, all HIGH/MEDIUM fixed with
  regression tests (see AUDIT.md round 1). Full suites rerun.
- Draft demonstration video recorded from the real build (21 s, in
  `docs/forge-2027/demo/`); final 3–5 min recording still outstanding.
- Round 1 suite follow-up: three specs adjusted for the new behaviours
  (print impact live, server-side /admin refusal, MFA field label); targeted
  rerun 5 passed and full suite rerun.
- Rounds 2–7 continue hourly via the scheduled loop (job 873d2e88).

## Loop iteration · MFA recovery codes

- Added one-time recovery codes (eight per enrollment, hashed in
  `vt_mfa_recovery`, single-use, regenerable via password + code) and
  sign-in support for recovery codes. R-27 updated; gate 21 still BLOCKED
  for enforcement/admin MFA, retention and independent review.
- Python tests now 140; suite total 25 browser tests. Kane assistant guard
  objective re-run on the latest build and passed (session `52d7bd4a-49cc-42ee-b067-6ae767039d98`).

## Loop iteration · shared PostgreSQL rate limiting

- Replaced process-local throttle counters with a PostgreSQL `vt_throttle`
  upsert (atomic per-window counter, hourly cleanup, in-memory fallback when
  no DATABASE_URL is configured). R-28 PASS; gate 21 remains BLOCKED for MFA
  enforcement/admin MFA, retention policy and independent review.
- Python tests now 139. Kane `whoami` briefly returned "Couldn't verify" then
  recovered; the assistant no-source guard objective was rerun against the new
  build and passed (session `45f50f1d`).

## Loop iteration · optional TOTP MFA

- Added TOTP MFA for member accounts: `/api/work/mfa` setup/enable/disable,
  sign-in code challenge, workspace UI and login code field, integration and
  browser tests. R-27 PASS; R-24 remains BLOCKED for enforcement, admin MFA,
  shared throttling, retention and independent review.
- Suite total is 25 product browser tests; Python tests 138.
- Kane `whoami` returned "Couldn't verify" during this iteration, so no Kane
  objective was run.

## Loop iteration · presets and interval scoring browser journeys

- Added `validation.spec.ts` (2 tests): presets save/reload/apply/delete and
  interval scoring with CSV validation plus downloadable validation file.
- Suite total is 24 product browser tests. R-26 added as PASS; coverage
  18/24 applicable requirements.

## Loop iteration · isolated HTTPS HLS gateway

- Added `gateway.spec.ts` with an isolated local HTTPS HLS gateway (VP9 fMP4,
  self-signed cert, CORS). Covers unsafe URL rejection, hls.js playback,
  capture, disconnect, missing-playlist failure and reconnect.
- Suite total is 22 product browser tests. R-06 software contract PASS; plant
  network gateway remains a hardware gate.

## Loop iteration · emulated camera journey

- Added `camera.spec.ts` using Chromium fake media device flags; suite total
  is 21 product browser tests.

## Loop iteration · browser coverage expansion (continued)

- Fixed a timing flake in the assistant low-motion fixture (12 s movement +
  12 s quiet) and reran the full suite: **19 passed**.
- Added a keyboard-only browser test (source tabs, Alerts panel via Enter,
  assistant input focus). Suite total is now 20 product browser tests.
- Kane disabled-alert-controls objective passed (session 743acfaa).

## Loop iteration · browser coverage expansion

- Added `account-flows.spec.ts` (sessions, end-others, password rotation,
  viewer credits request, admin approval/promotion/suspension) and
  `desk-features.spec.ts` (upload, capture, calibration, save observation,
  replay frame, email-unavailable state).
- Playwright webServer now sets a test-only administrator identity
  (`owner@example.invalid` / fixed test password) for Access management tests;
  no production credentials are involved.
- Full browser suite now 24 tests (19 coverage expansion, 20 keyboard-only, 21 emulated camera, 22 isolated HLS gateway, 23-24 presets and interval scoring).

## Unresolved failures / blockers

- Render free PostgreSQL expiry 2027-01-16 12:49 UTC — needs authorized backup/migration (no Render credentials in session).
- Kane impact objective 1 failed on agent misstep + full-shift default; default fixed; rerun recorded in `docs/forge-2027/kane/impact.md`.
- Physical camera/HLS, email/audible delivery, live identities/mobile, labeled plant footage, staging load, independent security review and live Meko recall are BLOCKED/NOT RUN in ledger. Container build/smoke passed.

## Audit and iteration loop

- ECC-guided audit in `docs/forge-2027/AUDIT.md`; two HIGH findings fixed
  (stable `recordImpact` callback; scoped `aria-live`), 52 Vitest and 15
  Playwright product tests passed after the fixes.
- Kane passed: signed-out, impact guard, overview and assistant no-source
  guard (after an earlier objective-design failure and a temporary provider
  verification outage; rerun command in `kane/assistant-threshold.md`).
- Policies in `docs/POLICIES.md`; comparable products in
  `docs/forge-2027/COMPETITIVE.md`; copyright attribution to RafalW3bCraft
  added to README, landing footer and docs.

## Evidence

- `docs/forge-2027/COVERAGE.md`, `requirements.json`, `EVIDENCE.md`
- `docs/forge-2027/kane/signed-out.md`, `impact.md`
- `docs/forge-2027/RELEASE_REPORT.md`

## Exact next command

```sh
cd /home/watcher/Desktop/venturo-tech-forge-2027 && \
  PATH="/home/watcher/Desktop/venturo-tech/.venv/bin:$PATH" \
  TEST_DATABASE_URL="postgresql://watcher:fictional-test-password@127.0.0.1:55432/postgres" \
  python scripts/forge_coverage.py --check
```

## Next acceptance criterion

Authorized Render backup/restore rehearsal on a separate disposable database before 2027-01-16 12:49 UTC, or full browser journey repeated against the built container and pushed only after explicit publication authorization.
