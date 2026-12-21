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
