# Evidence index

All evidence below was produced in this session on the isolated worktree
`forge-2027/industrial-intelligence`. Raw traces and browser profiles remain
private under `/tmp` and Playwright `test-results/`; no private media, secrets,
cookies or production sessions are included.

## Environment

| Capability | Version / path | Smoke result | Fallback |
| --- | --- | --- | --- |
| OS / shell | Debian Linux, bash | — | — |
| Python | 3.13.5 in `.venv` | imports fastapi, psycopg, cv2, pytest | Node/py tests |
| Node / npm | 22.24.0 / npm | `npm ci` not needed (node_modules present), build succeeded | — |
| PostgreSQL | 17.12 disposable container `tc-test-pg` on 127.0.0.1:55432 | 45+ integration tests passed | unit tests without DB |
| Ruff | in `.venv` | `python -m ruff check backend/api` → All checks passed | — |
| Vitest | 3.2.7 | 52 passed (10 files) | — |
| Playwright | 1.55 / Chromium 1259 | 15 product tests passed | Python scripts |
| Kane CLI | 0.10.20, authenticated `rafalw3bcraft` | signed-out objective passed; impact objectives recorded | Playwright |
| ECC | `ecc-universal@2.2.3` full profile, `claude-project`, `--no-hooks` | 977 managed files in worktree `.claude` (git-excluded); current session cannot hot-load skills → direct work fallback | Direct execution |
| GitHub CLI | authenticated `RafalW3bCraft` | repo metadata read; no push | — |
| Docker | client 26.1.5, daemon reachable (`docker ps`) | container image build NOT RUN | Local uvicorn |
| FFmpeg | system ffmpeg present | used by Playwright assistant fixture generation | — |

## Fresh commands and results

```text
python -m ruff check backend/api
  → All checks passed!

python -m pytest tests/unit tests/integration/test_workspace.py \
  tests/integration/test_inspection.py tests/integration/test_costs.py -q
  → 136 passed, 1 warning (StarletteDeprecationWarning)

(cd frontend && npm run format:check)
  → All matched files use Prettier code style!

(cd frontend && npm test)
  → Test Files 10 passed (10); Tests 52 passed (52)

(cd frontend && npm run build)
  → tsc -b + vite build succeeded (hls chunk size warning only)

(cd frontend && TEST_DATABASE_URL=... npx playwright test)
  → 15 passed (2.0m), Chromium, workers=1, viewports 320/390/768/1363/1440
    (impact spec re-run after the default-interval fix: 1 passed)

kane-cli run --headless "<signed-out objective>" --agent
  → run_end status passed, result_code 100, session f183ba55-b32d-479c-9b75-8fd178291be6
    destination http://127.0.0.1:8127/account?next=inspect
```

## Kane runs this cycle

| Objective | Session | Result |
| --- | --- | --- |
| Signed-out contract | `f183ba55-b32d-479c-9b75-8fd178291be6` | PASS (`run_end`, 59.3s) |
| Impact cost run 1 | `d5a8fbd0-517d-4641-bd62-f6d41ad62a62` | FAIL (agent misstep + full-shift default; UI fixed) |
| Impact guard + Unknown cost | `2084e1f6-f0aa-43f8-88c1-b6731af78353` | PASS (`run_end`, 173s) |
| Overview empty state | `f5a712a8-e371-4a92-8970-559884167c7f` | PASS (`run_end`, 179.6s) |
| Assistant no-source guard | `73f4f606-38ad-45cd-99d8-e491256923e5` | First run failed (objective design); rerun PASSED (`run_end`, 117.1s); re-verified after MFA/throttle changes PASSED (`run_end`, 256.9s, session `45f50f1d`); re-verified after recovery codes PASSED (`run_end`, 147.8s, session `52d7bd4a-49cc-42ee-b067-6ae767039d98`) |
| Disabled alert controls without a source | `743acfaa-8c4e-45e5-8e47-40f955f54004` | PASS (`run_end`) |

## Round 4 local mail capture and audit fixes

- `test_local_mail_capture_verification_and_alert`: local provider requires
  explicit opt-in; verification email captured; code verifies; alert opt-in
  and a flagged observation place an alert message in the owner's outbox.
- `frontend/tests/product/mail.spec.ts`: browser journey reads the local
  capture mailbox via the session API, verifies the address, enables email
  alerts, reloads to confirm persistence and disables alerts.
- ECC round 4: rehearsal hardened (strict TEST_DATABASE_URL, explicit
  search_path, current_schema assertions), admin TOTP replay blocked,
  retention re-runs hourly with a 90-day audit floor, malformed admin secret
  fails closed with 503.

## Round 3 backup/restore rehearsal

```text
TEST_DATABASE_URL=<disposable> python scripts/db_rehearsal.py
  → dumped rows: vt_users 1, vt_sessions 1, vt_presets 1, vt_events 1,
    vt_shift_costs 1, vt_shift_cost_revisions 2, vt_throttle 4
  → restore verification: login ok, records 1, revision 2,
    eligible_seconds 50, estimated_cost_minor 58333, presets 1, events 1
  → REHEARSAL OK (separate schema, disposable database only)
```

Administrator TOTP option (`VENTURO_ADMIN_TOTP_SECRET`) covered by
`test_admin_totp_option`: admin sign-in is refused without a code and
succeeds with a valid one.

## Round 2 production controls

- `VENTURO_REQUIRE_MFA=1`: unenrolled members are blocked from workspace
  routes with enrollment guidance; MFA setup/enable and identity endpoints
  stay reachable; after enrollment access resumes (integration test).
- `VENTURO_RETENTION_DAYS=30`: a 40-day-old observation is pruned and a fresh
  one kept; shift cost records are never pruned.
- Demo video recording is now opt-in (`DEMO_RECORD=1`) so routine suite runs
  do not write video artifacts.

## Demonstration video (draft)

`docs/forge-2027/demo/venturo-demo-draft.webm` (≈21 s, 579 KB) was recorded
by Playwright from the real local build: registration, refused unsafe gateway
address, local recording capture, calibration, saved observation, confirmed
interruption cost (₹500.00 at ₹600/min with planned break excluded), shift
record save, read-only handover share and report export. The final 3–5 minute
FORGE Phase 2 recording remains outstanding.

## Round 1 browser additions

- `account-flows.spec.ts`: viewer blocked from /admin and duplicate
  registration refusal.
- `validation.spec.ts`: clear-history confirmation flow.
- `desk-features.spec.ts`: alert controls disabled without a source.
- `demo-recording.spec.ts`: records the draft demonstration video.

## Flaky result recorded and fixed

The first full-suite run in this loop failed `Assistant controls the desk at
1363`: the low-motion watch was reset mid-clip by the threshold change and the
6-second quiet section ended before the incident could fire. Root cause is
test-timing (product behaviour — settings changes interrupt the watch — is
intentional). Fix: the fixture now uses 12 s of normal movement plus 12 s of a
repeated frame (`loop=144:start=144`, 24 s clip). The affected test passed
after the fix and the full suite was rerun.

## Shared PostgreSQL rate-limit evidence

- `tests/integration/test_workspace.py::test_throttle_is_shared_in_postgres`:
  nine failed logins reach the per-email limit (429), clearing in-process
  `ws.limits` does not reset it, and clearing `vt_throttle` restores access.
- `test_credit_lease_and_midnight` updated to clear the shared counter.

## Optional TOTP MFA evidence

- `tests/integration/test_workspace.py::test_totp_mfa_lifecycle`: setup secret
  and otpauth URI, wrong code rejected, enable, login refused without code,
  login accepted with a fresh TOTP code, disable requires password and code,
  then password-only login works again.
- `test_mfa_recovery_codes_are_one_time_and_regenerable`: eight codes issued
  on enable, each works once, regeneration requires password plus code and
  invalidates old codes, disable clears them.
- `frontend/tests/product/mfa.spec.ts`: same lifecycle in Chromium through
  the workspace UI and sign-in form using a Node TOTP implementation,
  including recovery-code login, reuse rejection and regeneration.

## Presets and interval-scoring browser evidence

- `frontend/tests/product/validation.spec.ts`: source preset save, reload
  persistence, apply (centre region) and delete with confirmation; malformed
  interval CSV rejected; live playback scored against `1,3,normal` and
  `3,6,event` with Scored/Precision/Recall/False-alarm-rate shown and the full
  validation file downloaded and inspected.

## Isolated HTTPS HLS gateway evidence

`frontend/tests/product/gateway.spec.ts` generates a disposable VP9 fMP4 HLS
stream with FFmpeg and serves it over HTTPS from a local self-signed server
(TLS errors ignored only in this test context). Verified in Chromium: rejects
`http:`, credentialed, query-string and YouTube addresses before connecting;
plays the `.m3u8` through hls.js; captures a decision; disconnect stops
monitoring; a missing playlist surfaces an honest error; reconnecting works.

## Emulated device camera evidence

`frontend/tests/product/camera.spec.ts` uses Chromium's
`--use-fake-device-for-media-stream` / `--use-fake-ui-for-media-stream`
launch flags: connect camera, playing status, capture decision, disconnect and
`srcObject === null` track release all pass. This is software emulation, kept
separate from the physical camera gate.

## Account, credits, admin and desk feature browser evidence

- `frontend/tests/product/account-flows.spec.ts`: sessions list and end-others
  across two browser contexts; password rotation and old-password rejection;
  viewer balance and extra-credit request; admin approval, promotion to
  operator and suspension with sign-in rejection (test-only administrator
  configured in Playwright webServer env).
- `frontend/tests/product/desk-features.spec.ts`: local recording upload,
  capture, auto-calibration threshold proposal, Save observation into personal
  history, email-unavailable state, and Replay frame pausing at captured media
  time.

## Handover sharing evidence

- `tests/integration/test_costs.py::test_handover_share_is_scoped_read_only_and_revocable`:
  owner-only share/list/revoke, duplicate share idempotent, self/unknown
  account rejected, recipient read-only response with owner provenance, third
  account excluded, recipient cannot modify owner revision, revoke removes
  access.
- `frontend/tests/product/handover.spec.ts`: owner saves and shares by email
  in Chromium; second context reviewer opens the read-only record, sees
  disabled fields and Save, verifies ₹300.00 for 30 eligible seconds; owner
  revokes and reviewer loses access after reload.
- Fresh suites: 137 Python tests, 52 Vitest, 28 Playwright product tests (including MFA, emulated camera, isolated HLS gateway, presets, interval scoring, admin/credits flows and the recorded demo journey).

## ECC audit

See [AUDIT.md](AUDIT.md). Two HIGH findings fixed (unstable callback,
chatty aria-live); MEDIUM items accepted with reasons; `npm audit` shows
moderate dev-only advisories (vitest/@vitest/mocker, semver).

## Cost reconciliation evidence

- Deterministic unit test (Python and TypeScript): confirmed 10–40s and
  30–70s with planned break 50–60s → union 60s, break excluded 10s, eligible
  50s, estimated cost 50000 minor units (₹500.00) at 60000 minor units/min.
- API integration: calculate and save return the same values; duplicate save
  keeps revision 1; changed rate 70000 → revision 2, 58333 minor units;
  cross-account GET returns 404 and list is empty.
- Browser: `frontend/tests/product/impact.spec.ts` fills the desk form via
  accessible controls, checks live UI values, saves, reads `/api/work/costs/shifts`
  with the browser session, downloads the TXT report and asserts the impact
  section, reloads and reopens revision 2, checks missing rate Unknown and zero
  rate ₹0.00, and verifies a second account cannot see the record.
- Kane: `docs/forge-2027/kane/signed-out.md` (passed) and
  `docs/forge-2027/kane/impact.md` (failed run 1 exposed full-shift default;
  fix applied; rerun recorded).

## Production container evidence

```text
docker build -t venturo-forge-2027:local .
  → succeeded, image sha256:e16465beb4c82fef8dbfc7af40f145ee978fee5c317e0152591a947d742cdd06
docker run --network host -e DATABASE_URL=<disposable> -e PORT=8128 venturo-forge-2027:local
  → /readyz 200 {"ready":true}; /account 200; /inspect 303 redirect;
    /api/v1/scenarios 404; /demo 404; /capping.webm 404;
    signed-out /api/work/costs/shifts 401;
    register 200 viewer; POST /api/work/costs/shifts 200
    {eligible_seconds: 50, estimated_cost_minor: 50000, revision: 1}
```

The container excludes `.env`, simulations and private media, and includes
`backend/api/costs.py` copied explicitly in the Dockerfile.

## Live checks (read-only)

- `https://venturo.cv/readyz`: first request timed out at 20s during free-plan
  cold start; second returned `{"ready":true}`.
- Live deployment remains the December 19 revision `2f9bc80`; candidate
  `77beba3` was not pushed or deployed.
- No production database, provider account, email, DNS, funds or load tests
  were used.

## Known failures and exclusions

- Legacy optional live AMD probes require `.env` credentials and are outside
  the hosted product; excluded from this run (not counted as pass or fail).
- Kane impact run 1 failed due to an agent misstep and a UI default that made a
  new interruption cover the whole shift; the default was fixed to require an
  explicit end time. Corrected Kane run passed (session 2084e1f6).
- Real provider connectivity, live Meko recall, physical camera/HLS, email and
  audible delivery, Render backup/migration, staging load, security review and
  unseen plant footage remain BLOCKED or NOT RUN as recorded in the ledger.
