# ECC-guided audit of the FORGE increment · 2026-12-21

Audit method: the installed ECC **full** profile (2.2.3, project scope) cannot
hot-load skills into the session that installed it, so the relevant ECC
reviewer definitions were read directly from `.claude/agents` and applied to
the candidate diff as a labelled fallback: `fastapi-reviewer`, `react-reviewer`
(with `typescript-reviewer` lanes), `database-reviewer`, `security-reviewer`,
`silent-failure-hunter`. Findings below follow the ECC output format.

## Findings

### Fixed in this loop

```text
[HIGH] Unstable callback identity re-runs summary effect on every parent render
File: frontend/src/inspection/Desk.tsx (CostPanel onSummary prop)
Issue: An inline arrow prop changed identity on every Desk render; the desk re-renders ~4x/second during playback, so the impact-summary effect ran continuously.
Fix: Hoisted a stable useCallback (recordImpact) and passed it to CostPanel.
Tests checked: npm test (52 passed), full Playwright suite 15 passed.
```

```text
[HIGH] aria-live region announced every total on each keystroke
File: frontend/src/inspection/CostPanel.tsx (dg-cost-result list)
Issue: aria-live="polite" on the whole <dl> made screen readers announce all five totals whenever any input changed.
Fix: Live region scoped to the Estimated direct cost cell; errors remain role="alert".
Tests checked: Playwright impact + accessibility suites passed (axe 0 violations at 390/1440).
```

### Accepted with reason (not blocking the pilot)

```text
[MEDIUM] Cost panel not wrapped in a semantic <form>
File: frontend/src/inspection/CostPanel.tsx
Why: Buttons are type="button" and no native submit semantics are needed; wrapping adds nothing until a handover sharing flow lands.
Next: Add form semantics together with scoped handover sharing.
```

```text
[MEDIUM] GET /api/work/costs/shifts caps at 50 records without keyset pagination
File: backend/api/costs.py (list_shifts)
Why: Bounded pilot cap; each account has few shift records.
Next: WHERE id < last pagination if records exceed 50.
```

```text
[MEDIUM] In-process rate limiting is not distributed
File: backend/api/workspace.py (throttle/limits)
Why: Known production gate 21 blocker for multi-instance deployment; single-service pilot is unaffected.
Next: Move counters to shared storage before scaling out.
```

```text
[MEDIUM] Playwright fill cannot express seconds on datetime-local
File: frontend/tests/product/impact.spec.ts (setDateTime helper)
Why: Playwright rejects second-precision values for datetime-local; the helper falls back to the native value setter plus real input/change events. All clicks, selection and typing in the journey remain real user actions.
Next: Track upstream Playwright support; remove the fallback when fill accepts seconds.
```

```text
[MEDIUM] Revision rows store the full JSONB payload per edit
File: backend/api/workspace.py (vt_shift_cost_revisions)
Why: Storage grows with manual edits; bounded by 48h shifts, 200 intervals, 50 breaks per record.
Next: Store diffs if revision volume becomes material.
```

```text
[MEDIUM] Dev-only npm audit advisories
File: frontend/package-lock.json
Issue: vitest/@vitest/mocker (GHSA-82fw-gwwq-j7x9, GHSA-qxg6-89mg-rqv8) and semver (GHSA-rfgr-cjwv-66j6), all moderate, dev tooling only.
Why not fixed now: `npm audit fix --force` upgrades vitest to a breaking major and requires a full regression pass; no runtime dependency is affected.
Next: Schedule the vitest major upgrade in a dedicated change.
```

```text
[NOT RUN] Admin-role Kane objective dropped
Why: Supplying the local test administrator password to Kane required writing the secret to a variables file, which the harness permission layer blocked. No credentials were placed in objectives, shell history or chat.
Coverage: Admin authorization is verified by tests/integration/test_workspace.py::test_permission_lifecycle and test_desk_requires_an_active_session.
```

## Checklist results (ECC reviewer lanes)

- **FastAPI:** no string-interpolated SQL in `costs.py` (grep clean); sync `def` handlers keep psycopg work off the event loop; all cost routes require a session; write payloads validated by strict Pydantic models (`extra="forbid"`, timezone-aware datetimes, bounded lists/lengths); request size capped by the hosted middleware.
- **React/TypeScript:** hooks unconditional and at component top level after the fix; stable keys from generated row ids; no `dangerouslySetInnerHTML`, no unsafe URL schemes, no storage of session tokens in the new code; form controls labelled; remove buttons carry aria-labels.
- **Database:** parameterized queries only; `timestamptz` timestamps; `bigint` ids; integer minor units for money (no float currency); FKs indexed via `unique(uid, shift_key)` and `unique(record_id, revision)`; `ON DELETE CASCADE`; short transactions with `FOR UPDATE` ordering (user row then shift row) — the racing-approvals integration test passes.
- **Security:** no secrets or provider keys in code; `.env` not copied into the container; owner-scoped queries verified by the cross-account 404/empty-list test; origin + JSON content-type enforced for `/api/work/` POSTs; responses contain no internal identifiers beyond the owner's own records.
- **Silent failures:** new UI surfaces errors with `role="alert"` and Retry (saved-record list), never `.catch(() => [])`; save failures show the server message; compute validation issues are listed, not swallowed; provider failures keep local inspection usable (existing provider-double tests).
- **Diagnostics run:** `npx tsc -b` clean, `npm test` 52 passed, `npx playwright test` 15 passed, `npm audit` (moderate, dev-only as above), security greps clean.

## Loop status

Build → audit → fix → regression completed for this increment. The two HIGH
findings are fixed and re-verified with fresh suites and fresh Kane runs;
accepted MEDIUM items carry owners and next actions in the ledger.

---

# Round 1 of seven · ECC reviewer audit and fixes (2026-12-21)

Per the requested seven-round loop, two ECC reviewers from the installed full
profile (`.claude/agents/code-reviewer.md` + `silent-failure-hunter.md`, and
`.claude/agents/security-reviewer.md`) reviewed the cumulative branch diff
`afea7105..HEAD`. Every finding below was verified against the code before
fixing; regression tests were added where practical.

| # | Severity (reviewer) | Finding | Resolution |
| --- | --- | --- | --- |
| 1 | HIGH (security) / MEDIUM (code) | `POST /api/work/mfa/setup` downgraded active MFA and wiped recovery codes from a bare session | Fixed: rotating an **enabled** secret now requires current password plus valid TOTP or recovery code; enrollment for non-enabled accounts unchanged. Regression: `test_mfa_setup_rotation_requires_reauth` |
| 2 | MEDIUM | Recovery codes stored as unsalted SHA-256 (fast brute force on DB leak) | Fixed: codes hashed with scrypt (n=16384, r=8, p=1, deployment pepper `VENTURO_MFA_PEPPER` optional) |
| 3 | MEDIUM | Global login (50/min) and registration (20/min) counters allowed site-wide lockout | Fixed: global ceilings raised to backstops (2000/min login, 200/min registration); per-email 8/min remains the primary login limit |
| 4 | LOW | TOTP codes replayable inside the ±1 window | Fixed: `totp_used` counter recorded at login; timesteps at or below it are rejected |
| 5 | LOW | Share endpoint distinguished "no account uses that email" (enumeration) | Fixed: generic "Sharing is unavailable for that address." |
| 6 | LOW | `mfa_enable` issued recovery codes without a row lock | Fixed: `select ... for update` on the user row before issuing codes |
| 7 | MEDIUM | Enabled-MFA UI input capped at 6 chars, blocking recovery codes for disable/regenerate | Fixed: 16-char "Authenticator or recovery code" field with guidance text |
| 8 | MEDIUM | Renaming a saved shift record was silently dropped by the idempotent save | Fixed: label included in the payload fingerprint; a rename creates a real revision. Regression: `test_label_only_edit_creates_a_revision` |
| 9 | MEDIUM | Shares-list fetch swallowed errors; a failed post-share refresh reported the share itself as failed | Fixed: `sharesError` surfaced with retry guidance; share success message preserved on refresh failure |
| 10 | LOW | Printed report could show a stale impact summary (ref never re-rendered) | Fixed: impact summary held in component state so the print view stays current |

Accepted residuals (reviewer-noted, unchanged): fixed-window throttle burst at
window edges; gateway spec binds port 8129 and requires `workers=1` (config
already uses one worker); export assertions depend on the runner timezone;
client-side "Add interruption" rows are unbounded until the server cap (422).

Round 1 result: no CRITICAL findings; all HIGH/MEDIUM findings fixed with
tests. Post-fix suite adjustments recorded honestly: the live print impact
summary now matches the on-screen validation error (test scoped to `#impact`);
a viewer opening `/admin` receives the server-side 403 JSON refusal (test
asserts the refusal and that no administration heading renders); the enabled
MFA code field is labelled "Authenticator or recovery code" (test updated).

---

# Round 4 of seven · ECC reviewer audit and fixes (2026-12-21)

ECC `fastapi-reviewer`, `database-reviewer` and `security-reviewer` reviewed
the round 2–3 changes (`git diff fdfe882..HEAD`) and the new rehearsal script.

| # | Severity | Finding | Resolution |
| --- | --- | --- | --- |
| 1 | HIGH | `scripts/db_rehearsal.py` fell back to `DATABASE_URL` and relied on `PGOPTIONS`, so a URL `options=` parameter could redirect writes outside the disposable schemas | Fixed: requires `TEST_DATABASE_URL` strictly, rejects URLs containing `options=`, passes `search_path` as an explicit connection option, and asserts `current_schema()` in every dump/restore/app step |
| 2 | MEDIUM | Administrator TOTP had no replay protection | Fixed: `vt_admin_state` high-water step recorded atomically; replayed codes rejected. Regression: `test_admin_totp_option` |
| 3 | MEDIUM | Retention ran only once per process lifetime | Fixed: `database()` re-runs retention at most hourly for long-lived processes. Regression in `test_optional_mfa_enforcement_and_retention` |
| 4 | LOW | Malformed `VENTURO_ADMIN_TOTP_SECRET` raised HTTP 500 | Fixed: decode errors fail closed with 503 "Administrator two-factor is misconfigured."; tested |
| 5 | LOW | `isdigit()` accepted Unicode digits before `int()` | Fixed: `isascii() and isdigit()` |
| 6 | LOW | Audit rows shared the observation retention knob | Fixed: audit keeps a 90-day floor and can use its own `VENTURO_AUDIT_RETENTION_DAYS` |

Round 4 also added a local mail capture provider (`VENTURO_MAIL_PROVIDER=local`
plus explicit `VENTURO_ALLOW_LOCAL_MAIL=1`) with an owner-scoped
`GET /api/work/outbox` so verification-code and alert delivery paths can be
exercised end to end without external email; production keeps Resend/Gmail
and never sets the local flag.
