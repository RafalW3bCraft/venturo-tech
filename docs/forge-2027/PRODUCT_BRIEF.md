# Product brief

## Problem

A shift supervisor on a small Indian packaging or bottling line cannot quickly
answer: what interrupted this line, when did it happen, what did we observe, who
reviewed it, and what did the confirmed interruption cost? Browser video is
available, but motion changes are not proof of a stoppage, AI output is not a
human decision, and a cost figure without a stated rate and basis is invented.

## Buyer and users

- **Buyer:** owner or plant manager of a single small line piloting a low-cost
  supervised inspection workflow.
- **Primary user:** shift supervisor / operator who opens an authorized
  recording or live source, watches movement and image quality, reviews a flag
  and records the confirmed interruption and its direct cost.
- **Second user:** next-shift reviewer who verifies the exported report or
  approved memory without guessing what happened.
- **Administrator:** promotes or suspends accounts and approves viewer AI
  credit requests without changing their own role through credits.

## Solution in scope

- Local-first inspection desk for recordings, device cameras and HTTPS HLS
  feeds with region/threshold controls, image-quality checks and sustained
  low-motion watches.
- Human review with local labels, optional operator/admin cloud review,
  provider-double-tested failure handling and bounded payloads.
- **Confirmed interruption and direct cost record (new in this cycle):**
  operator enters confirmed, suspected and dismissed intervals, planned breaks,
  shift window, rate, currency and basis. The server computes the union of
  confirmed intervals clipped to the shift, subtracts planned breaks, keeps
  suspected time separate, rounds in minor currency units, stores idempotent
  revisions and exposes the result in the desk, API, database and downloaded
  report. The deterministic check is 10–40s and 30–70s overlapping confirmed
  intervals with a 50–60s planned break → 60s union, 50s eligible, ₹500.00 at
  ₹600 per minute.
- Accessibility, responsive layouts, keyboard menu escape and zero axe
  violations on tested pages.

## Explicitly out of scope

Machinery control, safety interlocks, biometric identification, worker
ranking, automatic financial actions, unverified defect diagnosis, continuous
unattended monitoring from an active browser tab, and ROI/savings claims.
Hindi/Tamil assistance is deferred and not claimed.

## Success for this run

A signed-in user can record the confirmed interruption and cost in the real
browser; UI, API, PostgreSQL and the downloaded report agree; another account
cannot read the record; reload and corrections keep revision history; missing
rate displays Unknown; zero rate is valid. See [requirements.json](requirements.json)
and [COVERAGE.md](COVERAGE.md).
