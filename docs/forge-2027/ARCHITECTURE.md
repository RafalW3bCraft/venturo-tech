# Architecture and data flow

## Runtime

- **Browser:** React 19 + TypeScript + Vite. Local sampling downsamples the
  source to 96×54 four times per second, computes brightness, horizontal
  contrast and changed-pixel percentage, and keeps local decisions/impact in
  the tab. Cloud calls are explicit and opt-in.
- **Hosted API:** FastAPI (`backend/api/hosted.py`) serves the built frontend
  from `frontend/dist` and mounts workspace, inspection, support, credits and
  costs routers. All mounted routers require an active session dependency.
  The simulation app (`backend/api/app.py`) is never imported by hosted.py.
- **Storage:** PostgreSQL via psycopg. Tables are created idempotently on first
  database use (`workspace.SCHEMA`). Per-account rows are filtered by `uid`.
- **Optional providers:** NVIDIA text/image review, AssemblyAI speech, Meko
  memory and email delivery. Provider flags reflect configuration only; a real
  successful call is required to claim access. This cycle used provider doubles
  only.

## Confirmed interruption and cost flow

```text
Desk CostPanel (datetime-local rows, status, rate text, currency, basis)
  │  pure computeCost() for live display and report text
  ▼
POST /api/work/costs/calculate  ──► validation + union/break/rounding preview
POST /api/work/costs/shifts     ──► per-user lock → insert or revisioned update
  │                                  vt_shift_costs + vt_shift_cost_revisions
  ▼
GET /api/work/costs/shifts[/id] ──► recomputes from stored JSON payload
  │                                  (owner-scoped; other accounts get 404)
  ▼
CostPanel saved list / Export report (TXT download, print view)
```

### Calculation contract

1. Parse timezone-aware timestamps with whole seconds; reject naive times,
   inverted intervals, spans over 48 hours and a shift that does not end after
   it starts.
2. Clip confirmed intervals to the shift window, merge overlaps/adjacency.
3. Clip planned breaks to the shift and subtract them from the confirmed union.
4. Keep suspected intervals as a separate clipped union; ignore dismissed.
5. If `rate_minor` is null → `estimated_cost_minor = null` (Unknown). If rate is
   supplied, require non-empty basis. Zero rate is valid.
6. `estimated_cost_minor = floor((2 * eligible_seconds * rate_minor + 60) / 120)`
   (round half up in integer minor units).
7. Save is idempotent per `(uid, shift_key)`: identical payload returns the
   existing row and revision; changed payload increments revision and appends a
   revision snapshot in the same transaction.

## Trust boundaries

- Media stays in the browser by default; no frame is uploaded without explicit
  action. Cloud review payloads exclude filenames and camera URLs.
- Rate, currency and basis are operator inputs; the UI labels the result as an
  estimated direct cost and does not add opportunity cost or savings.
- A motion change is an observation; the desk never claims a machine stop or
  defect from pixel change alone.
- Monitoring requires the tab to stay active and playing; this is visible in
  the UI and operations guide.
