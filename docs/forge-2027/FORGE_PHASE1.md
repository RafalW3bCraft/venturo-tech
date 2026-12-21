# FORGE 2027 Phase 1 idea · Track 06 Open Innovation

## Problem statement and target customer

Small Indian packaging and bottling lines have a supervisor but rarely a
dedicated reliability analyst. When the line stops, the supervisor must
reconstruct what interrupted it, when, what was actually observed, who
reviewed it and what the confirmed interruption cost. Target customer: the
owner/plant manager of a single small line who needs a low-cost, supervised
pilot before any plant-wide deployment.

## Proposed solution and AI application

Venturo Tech is a supervised inspection and shift-handover workspace. Local
screening flags sustained movement changes and image-quality loss from an
authorized recording, camera or HTTPS HLS feed; an operator verifies the
evidence, records a human decision, and records confirmed interruption
intervals with planned breaks excluded and an operator-supplied rate,
currency and basis. A deterministic integer calculation produces the direct
cost, with traceable revisions and an exportable shift report. Optional AI
(text/image review and memory) is bounded, explicitly opted in, and never
replaces human approval. A motion change is an observation; a stoppage needs
human corroboration; an economic loss needs a documented basis.

## Technical feasibility (verified locally)

- Existing React/TypeScript/Vite + FastAPI + PostgreSQL stack extended with a
  cost domain module, API router, revisioned tables and desk panel.
- Fresh local verification: 136 Python tests, 52 Vitest tests, 15 Playwright
  browser tests, Ruff/Prettier clean, production build, and Kane signed-out
  check passed on an isolated local instance.
- No new third-party dependency added for the cost feature; no ML model added
  without labeled plant evidence.

## Resource-efficiency estimate

- Local screening downsamples to 96×54 at four samples per second in the
  operator browser; no server video pipeline and no model calls by default.
- Hosting blueprint uses a small single web service and PostgreSQL. Actual
  hosting allocation, model call costs and cost per camera-hour are not yet
  measured on real plant hours; see [COST_WORKBOOK.md](COST_WORKBOOK.md).

## Business case (hypotheses to validate)

- Hypothesis: a supervisor can answer "what stopped the line and what did it
  cost" in one screen with traceable evidence, reducing reconstruction time and
  disputed downtime claims.
- Revenue model options for later validation: per-site pilot subscription or
  per-monitored-camera-hour plan; not priced or claimed as demand.
- No testimonials, market demand, projected judging scores or savings are
  fabricated. Pilot metrics to collect: reviewed events per shift, time to
  confirm, disputed records resolved, false alarms per monitored hour and
  operator review time.

## Build plan

1. **Done this cycle:** confirmed interruption/cost record, revision history,
   browser/API/DB/report agreement, accessibility and regression evidence.
2. **Next:** authorized Render database backup/migration before 2027-01-16;
   container build and smoke; scoped handover view for second reviewer.
3. **Pilot prerequisites:** licensed unseen plant footage with independent
   labels, physical camera/HLS trial, verified email domain and speaker test,
   bounded staging load, security review and organizer clarification on reuse
   eligibility for earlier ContextCon work.
4. **Phase 2 (if shortlisted, 5–14 Feb 2027):** 3–5 minute recording from the
   real build showing an unseen input, a failure recovery and the second
   reviewer reconciliation, plus technical documentation and measured resource
   usage.

## Eligibility note

Official FORGE rules were fetched 2026-12-21: Track 06 Open Innovation, Phase 1
16 December 2026–29 January 2027, evaluation 1 February, Phase 2 5–14 February
2027. Earlier repository history (ContextCon) predates this cycle and is
clearly separated from the new commits (`77beba3` on base `afea7105`). Reuse
timing/eligibility is unresolved and should be confirmed with organizers; no
submission has been published.
