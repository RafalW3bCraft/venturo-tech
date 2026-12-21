# Journey ledger J01–J20

Columns separate required behaviour, interactive browser (Claude-controlled),
committed Playwright, Kane CLI, API integration, external provider and physical
hardware so a blocked layer cannot be hidden by another passing layer.
Statuses use PASS / FAIL / BLOCKED / NOT RUN / DEFERRED.

| ID | Required behaviour | Interactive browser | Playwright | Kane | API | External provider | Hardware | Notes / evidence |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| J01 | Signed-out entry, protected deep links, registration, login, return destination | PASS | PASS | PASS | PASS | N/A | N/A | `workflows.spec.ts` navigation at 4 widths; Kane signed-out session `f183ba55` returned `/account?next=inspect`. |
| J02 | Profile, password, sessions, end-others, logout, cross-tab expiry | PASS | PASS | NOT RUN | PASS | N/A | N/A | `test_sessions_and_redaction`, `test_password_rotation_and_identity_guard`; `account-flows.spec.ts` covers sessions list, end-others, password rotation; `mfa.spec.ts` covers TOTP setup, challenge and disable. |
| J03 | Empty overview, saved observations, isolation, retry | PASS | PASS | PASS | PASS | N/A | N/A | Overview empty/retry Playwright; history isolation integration; Kane overview objective passed (session f5a712a8); presets save/reload/apply/delete in `validation.spec.ts`. |
| J04 | Local recording picker, play, capture, export, replace/disconnect | PASS | PASS | NOT RUN | PASS | N/A | N/A | `impact.spec.ts` uploads `capping.webm` and reconciles the report; `desk-features.spec.ts` covers replay frame paused at media time and saved observation. |
| J05 | Webcam selection, grant, deny, busy, unplug, switch | PASS (emulated) | PASS (emulated) | NOT RUN | N/A | N/A | BLOCKED | Chromium fake media device verified connect, sampling, capture, disconnect and track release; denial/busy/unplug need a physical camera. |
| J06 | HTTPS HLS gateway, invalid input, blocked playback, disconnect, switch | NOT RUN | PASS | NOT RUN | N/A | N/A | BLOCKED | `gateway.spec.ts` uses an isolated local HTTPS HLS gateway (VP9 fMP4): unsafe URL rejection, hls.js playback, capture, disconnect, missing-playlist failure and reconnect all pass; site network gateway remains a hardware gate. |
| J07 | Region, threshold, calibrate, reset, invalid values | PASS | PASS | NOT RUN | PASS | N/A | N/A | Assistant threshold confirm/cancel at 390/1363; agent/session vitest. |
| J08 | Motion, low motion, pause, restart, glare, dark, obstruction, frozen frames | PASS | PASS | NOT RUN | PASS | N/A | BLOCKED | Unit tests for signals/session/watch and assistant low-motion flow; real plant footage blocked. |
| J09 | Capture, acknowledge, replay, review, correct, duplicate click | PASS | PASS | NOT RUN | PASS | NOT RUN | N/A | Capture/export/report Playwright; replay frame and interval scoring (`validation.spec.ts`) in Chromium; review boundary integration; live Meko write not repeated. |
| J10 | Assistant propose, confirm, cancel, reminders, voice, stop, clear | PASS | PASS | PASS | PASS | N/A | N/A | `assistant.spec.ts` two widths and reminder/speech tests; Kane no-source guard objective passed after verification recovered (session recorded in `kane/assistant-threshold.md`). |
| J11 | Local guidance, NVIDIA text/image, decline upload, malformed/timeout/quota | PASS | PASS | NOT RUN | PASS | NOT RUN | N/A | Provider doubles in integration; no real provider call this cycle. |
| J12 | Shift A approval, Shift B recall, no match, failed write, site isolation | NOT RUN | NOT RUN | NOT RUN | PASS | BLOCKED | N/A | Provider-double tests pass; live Meko reconciliation not repeated. |
| J13 | Viewer credits, daily refill, extra requests, admin approve/decline, concurrency | PASS | PASS | NOT RUN | PASS | N/A | N/A | Credit integration tests; `account-flows.spec.ts` covers viewer balance, extra request, admin approval, promotion and suspension in Chromium. |
| J14 | Notification prefs, verification code, opt-out, voice, cooldown, delivery failure | PASS | PASS | PASS | PASS | BLOCKED | BLOCKED | Local outbox double tests; browser shows email-unavailable state; Kane verified disabled alert controls without a source (`743acfaa`); real domain key and speaker receipt outstanding. |
| J15 | Admin sign-in, roles, suspend/restore, audit, restricted links | PASS | PASS | NOT RUN | PASS | N/A | N/A | `test_permission_lifecycle`, active-session desk test; `account-flows.spec.ts` exercises the admin UI with a test-only administrator. |
| J16 | Confirm interruption, exclude break, rate/currency/basis, overlap, unknown, timezone, correction | PASS | PASS | PASS* | PASS | N/A | N/A | New `cost.ts`, `costs.py`, `CostPanel.tsx`; 8 Python + 7 Vitest + Playwright impact test; Kane signed-out pass and impact rerun recorded. |
| J17 | Summary, TXT/CSV/JSON/print, handover to second reviewer | PASS | PASS | NOT RUN | PASS | BLOCKED | N/A | TXT report contents reconciled; CSV/JSON/print in assistant spec; scoped read-only handover sharing verified in browser (`handover.spec.ts`) and API; live Meko recall still blocked under J12. |
| J18 | Reload during save, offline, restart, DB unavailable, double click, recovery | PASS | PASS | NOT RUN | PASS | N/A | N/A | Failed session lookup/identity tests; reload reopens saved revision; DB outage not fault-injected. |
| J19 | Keyboard, zoom, axe, narrow/wide, language switch, speech | PASS | PASS | NOT RUN | N/A | N/A | N/A | Axe 0 violations at 390/1440; 320–1440 overflow; keyboard-only test reaches source tabs, Alerts panel and assistant input; Hindi/Tamil DEFERRED. |
| J20 | Clean first-time judge journey with unseen media and second reviewer | NOT RUN | NOT RUN | NOT RUN | N/A | BLOCKED | BLOCKED | No unseen authorized plant footage; local journey passed with bundled licensed clip only. |

\* Kane impact objective: the signed-out objective passed; the first cost
objective failed on an agent misstep that exposed a full-shift default (fixed),
and the corrected objective result is in `docs/forge-2027/kane/impact.md`.
Playwright and API tests remain the authoritative cost reconciliation evidence.
