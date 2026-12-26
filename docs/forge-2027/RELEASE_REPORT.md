# Pilot release · 26 December 2026 UTC

## Handover checks and recovery · 26 December

A simulated translation changed 1.5 kg to 15 kg. The authenticated translator now compares numeric tokens, in order, after normalizing decimal digits including Devanagari and Tamil forms. It withholds differing results and leaves the original note available. Legitimate formatting changes or reordering can trigger a rejection. Matching digits do not verify units, negation, quantities written as words or the meaning of an instruction. A fluent reviewer still needs to compare both versions. The trial uses fixed labels and never invokes this translation service.

210 Python tests and 62 frontend tests passed. Two optional external-provider tests skipped. API statement coverage was 86% overall and 98% for handover. All 56 mounted routes had valid test references. TypeScript, Vite, formatting and Ruff passed. The optional HLS bundle size warning and the Starlette test client deprecation warning remain.

### Recovery evidence

The earlier rehearsal described a share without creating a recipient. It now checks the workspace table list, includes the outbox and admin state tables, and creates two synthetic accounts, a share, two revisions, a preset and an observation. A fresh schema restore and a separate native pg_dump to pg_restore run both verified login, the two rates, 50 eligible seconds, ₹583.33 at revision 2, read-only recipient access, revocation and a new grant. Both used disposable PostgreSQL 16.2. No production export or restore was performed. Render uses PostgreSQL 18.

### Local measurements

Use `python scripts/forge_drill.py` on a disposable local PostgreSQL instance with matching client tools in PATH. The script needs a dedicated TEST_DATABASE_URL with explicit user, 127.0.0.1, port, database and permission to create test databases. Use an isolated cluster with no forwarding. The script removes its two random test databases and temporary archive on normal exit.

Each run used four authenticated in-process clients. Each client warmed up with six save/read pairs and then performed 20 measured pairs, checking the saved value and list ownership. Each save used a single confirmed interval. Times use nearest-rank percentiles.

| Run | Successful pairs | Save p50 / p95 | List p50 / p95 | Wall time | Python process CPU |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 80 | 42.04 / 72.48 ms | 27.36 / 53.98 ms | 1.567 s | 2.784 s |
| 2 | 80 | 42.45 / 54.61 ms | 28.54 / 39.04 ms | 1.553 s | 2.694 s |

CPU includes the client harness and excludes PostgreSQL. These measurements exclude browser and network delays, cold starts and external APIs. They do not establish production capacity or hosted latency. See the [evaluation procedure](PILOT_EVALUATION.md) for further evidence needed.

## Earlier releases

[7c1c4ef](https://github.com/RafalW3bCraft/venturo-tech/commit/7c1c4ef2019b5c9627c034dd1d2926dc9aae9b11) was live on Render at 03:32 UTC. The public readiness endpoint returned ready. The service supports supervised exercises with fictional records. Industrial use is still blocked.

## Finding and downloading older shifts · 26 December

The interface previously showed only five records and the API stopped at 50. Saved and shared shifts now have independent pages ordered by saved time and record ID, including when two saves have identical timestamps. Each list fetches up to six records to display five and determine if another page exists. Existing callers still receive up to 50 by default. The owner's JSON file contains only saved records on the visible page. It omits internal keys, recipient lists, shared records, drafts and earlier revisions. This file cannot restore a workspace.

In a disposable PostgreSQL test, 51 synthetic records were reached exactly once across 11 pages. The initial response body fell from 37,093 bytes to 4,453 bytes (88% smaller). This measures uncompressed response bytes for that dataset only. It does not measure latency, compute, bandwidth across all pages or operating cost.

209 Python tests and 60 frontend tests passed. Two optional provider tests skipped without local configuration. API statement coverage was 85% overall and 96% for costs. All 56 mounted routes had valid test references. Ruff, formatting, type checking and the production build passed. The optional HLS chunk still exceeds the 500 kB build warning threshold. A separate-schema restore verified login, presets, an event and a revised shift using synthetic data. A production backup, restore drill and database continuity plan are still outstanding.

## Sharing the reviewed shift · 26 December

A shift can be edited in the current tab or corrected elsewhere. The form now distinguishes unsaved edits from a saved revision and pauses new grants while the draft differs. Reverting the edits restores the saved state. A share request must send `expected_revision` with the recipient address. The API locks the owned record, compares revisions and returns HTTP 409 on a missing or stale revision before granting access. Existing recipients continue to see subsequent saved updates as disclosed in the privacy notice. Owners can revoke access even while editing.

Two failing regression cases were reproduced before the change. After the fix, 169 Python and 58 frontend tests passed, including a disposable two-account test showing that a rejected share left the recipient list empty. All 56 mounted routes have mapped test references. Formatting, Ruff, the production build and a separate-schema restore passed. The public trial cannot share records. Live trial checks do not establish live member sharing or administrator access.

## Concurrent edits · 26 December follow-up

Verified [963a441](https://github.com/RafalW3bCraft/venturo-tech/commit/963a441caff3dc88c9f371194138796987ad4776) on the live service using a temporary account in two tabs. The first saved ₹600 as revision 2. The stale tab retained its ₹700 calculation and Tamil language selection as a separate draft. Saving that draft and reloading showed both records. Ending the trial closed both views.

Render reported 0.00711 CPU and 49.10 MiB memory at 05:08:19 UTC for the service. This is a single sample during the verification window. No per-save latency or throughput can be inferred from it.

A second tab could replace a more recent shift correction. Changes to an existing record now require its last observed `expected_revision`. For new records send zero or omit it. An identical retry returns the saved record. A different edit based on an older revision receives HTTP 409 and the response header `X-Venturo-Conflict: shift-revision`. Older clients should preserve any local notes, refresh the page and reopen the record before editing.

The operator can keep the draft as a new shift with no recipients or open the latest saved record. The handover language follows the detached draft. Opening a record clears the previous unsaved handover note. No schema change is required.

- Reproduced the unguarded overwrite and the record-switch race before the change. Regression checks passed with 168 Python tests and 57 frontend tests. Cost API statement coverage was 95%. All 56 mounted routes had valid test references. Ruff, Prettier, the production frontend build and a disposable PostgreSQL restore passed.
- Render baseline before the change, 26 December 04:51–05:00 UTC, ten one-minute samples. Peak reported CPU was 0.02251 CPU against a reported limit of 0.15. Peak memory was 52.28 MiB against 512 MiB. This is an observation during low activity. No HTTP latency or request count series was available for the window.
- The proposal assumes a 0.5 vCPU pilot. The measured CPU limit is lower. The proposed budget, translation cost and latency targets still require representative workload measurements.

## Reproduce the live exercise

1. Open [the account page](https://venturo.cv/account), start a temporary shift and load the example. No administrator privileges are needed.
2. Check that the two intervals merge to 60 seconds. Excluding the planned pause leaves 50 seconds. The 40 seconds awaiting review have no cost impact.
3. At ₹600/min the estimate is ₹500. Save the first revision and check the Hindi summary. Change the rate to ₹720/min and check that the second revision gives ₹600.
4. Select Tamil, download the handover, refresh and reopen the second revision. End the trial to remove the practice data.

This journey completed on the live domain. The two language summaries use local labels. The download was initiated in the browser. Standard member and administrator workflows were not exercised live in this check.

## Evidence and limits

| Verification | Outcome |
| --- | --- |
| Python unit and integration tests | 167 passed with disposable PostgreSQL 16. API statement coverage was 69% including legacy modules. |
| Frontend | 55 tests in 11 files passed. Production TypeScript and Vite build passed with a large chunk warning. |
| Route inventory | 56 mounted method/path pairs matched test references. A mapping does not prove all edge cases. |
| Recovery | A disposable database was restored. Production backup and recovery remain unverified. |
| Policy pages | [Terms](https://venturo.cv/terms) and [privacy](https://venturo.cv/privacy) loaded. Legal review remains open. |
| Sarvam | Simulated provider responses passed. A dedicated key and a measured live run are outstanding. |
| Competition | FORGE 2027 Track 6 ideation and ContextCon Challenge 7 both displayed **Published**. Shortlisting is unconfirmed. |

The [Phase 1 proposal](FORGE_PHASE1.md) discloses prior work, pricing assumptions and the difference between a tested adapter and verified translations. The [organizer schedule](https://www.hackerearth.com/lp/challenges/forge-2027) places the recorded demonstration in the shortlisted prototype phase.

## Before operational use

Prioritize database continuity before **16 January 2027 at 12:49 UTC**. Rehearse a production-equivalent restore, measure capacity, verify delivery of alerts, perform an independent security review and evaluate camera recovery with authorized footage. Use bilingual review for critical text. No field accuracy or customer savings have been measured.

The December 21 report below is retained as historical evidence.

---

# Release report · 2026-12-21

## Revision and environment

- **Base SHA:** `afea7105cf97b1f9c973da5e97389d8cd0df0f2b` (`main`, `origin/main`, `origin/contextcon/venturo-tech`)
- **Candidate SHA:** `77beba37429fbcf2660f0cf3f3a247bda1b924b0` on branch `forge-2027/industrial-intelligence` in worktree `/home/watcher/Desktop/venturo-tech-forge-2027`; documentation/coverage commits follow (local only, not pushed or deployed)
- **Environment:** Debian Linux; Python 3.13.5 in `.venv`; Node 22.24.0; disposable PostgreSQL 17.12 on 127.0.0.1:55432; Playwright 1.55 Chromium 1259; kane-cli 0.10.20 authenticated; ECC 2.2.3 full profile (project scope, no hooks, git-excluded)
- **Live deployment:** `venturo.cv` `/readyz` returned ready after cold start; live revision remains `2f9bc80` (December 19). Candidate is not live.

## What changed

- Added `backend/api/costs.py` with validation, union/break exclusion, separate
  suspected time, integer minor-unit cost rounding, idempotent revisioned
  save/list/get and per-account isolation; added tables to `workspace.SCHEMA`
  and mounted the router in `hosted.py`; updated `Dockerfile` to copy the new
  module.
- Added `frontend/src/inspection/cost.ts`, `cost.test.ts`, `CostPanel.tsx` and
  desk integration: second-precision datetime inputs, confirmed/suspected/
  dismissed rows, planned breaks, rate/currency/basis, live totals, save and
  reopen with revisions, report and print impact section.
- Fixed a defect surfaced by Kane: new interruption rows defaulted to the full
  shift; they now require an explicit end time.
- Added Python unit/integration tests and Playwright `impact.spec.ts`.
- Added FORGE ledger, coverage script/report, Kane objectives/results and
  engineering documentation.

## Fresh verification

- Ruff: clean. Pytest: 136 passed. Prettier: clean. Vitest: 52 passed.
  TypeScript/Vite build: succeeded. Playwright product suite: 15 passed
  (Chromium; 320–1440; axe 0 violations at 390/1440). Impact spec rerun after
  default fix: passed.
- Kane: signed-out (`f183ba55`), impact guard (`2084e1f6`) and overview
  (`f5a712a8`) objectives passed; assistant objective failed on design and a
  later rerun was blocked by Kane `whoami` `fetch failed`. See `EVIDENCE.md`.
- ECC-guided audit completed (`AUDIT.md`): two HIGH findings fixed and
  re-verified; full Playwright 15 passed and Vitest 52 passed after fixes.
- Product policies (`docs/POLICIES.md`) and comparable-product research
  (`COMPETITIVE.md`) added; copyright attribution to RafalW3bCraft added to
  README, landing footer and docs.
- Coverage: see [COVERAGE.md](COVERAGE.md) (15/23 applicable requirements PASS, 6/6 technical tasks PASS;
  remaining BLOCKED/NOT RUN/DEFERRED are external or unrun layers).
- Production container: `docker build` succeeded; smoke on port 8128 with
  disposable PostgreSQL returned `/readyz` 200, excluded `/api/v1/scenarios`,
  `/demo` and `/capping.webm` (404), rejected signed-out cost list (401) and
  saved a cost record with 50 eligible seconds and 50000 minor units.

## Working features

Signed-out protection and return destination; account/session/admin flows;
personal overview; local recording playback/capture/export; assistant
proposals with confirmation; threshold/zone controls; low-motion watch;
provider-double-tested cloud boundaries; credits; **confirmed interruption and
direct cost record with revisions, isolation and report reconciliation**;
**scoped read-only handover sharing with revocation**.

## Open risks and blockers

- Render free PostgreSQL expires 2027-01-16 12:49 UTC (not re-verified live;
  no Render credentials). Backup/migration plan in `OPERATIONS.md`; smallest
  next action: account holder exports backup and rehearses restore on a
  separate database.
- No authorized live identities/mobile browser, physical camera/HLS, labeled
  plant footage, verified sending domain/speaker, staging load test or
  independent security review. Each is recorded with status and next
  action in `requirements.json`.
- Real provider connectivity and live Meko recall were not repeated this cycle;
  historical evidence is not counted as fresh.

## Decisions

- **Local pilot: READY** for supervised local use with disposable database,
  authorized media and the built production container.
- **FORGE submission: CONDITIONAL** — Phase 1 materials prepared; needs
  organizer reuse clarification, unseen footage, demo video and human review.
  Nothing was published or submitted.
- **Production deployment: BLOCKED** — critical gates 16–23 remain open and
  candidate is undeployed.

## Rollback

No production change was made. If a future authorized deploy of `77beba3`
regresses, roll back in Render to the prior working deploy (`2f9bc80`,
previously `7f3c8ae`), confirm `/readyz`, sign-in, playback and shift record
save/open, and keep the previous database intact.
