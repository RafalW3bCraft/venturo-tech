# Cost workbook and unit economics

## Confirmed interruption direct cost (implemented)

Inputs are operator-supplied: shift window, confirmed/suspected/dismissed
intervals, planned breaks, rate per minute, currency and basis. Arithmetic is
integer whole seconds and integer minor units, half-up rounding:

```text
estimated_cost_minor = floor((2 * eligible_seconds * rate_minor + 60) / 120)
```

Deterministic example: confirmed 10–40s and 30–70s (union 60s), planned break
50–60s excluded → eligible 50s; rate ₹600/min = 60000 paise/min →
50000 paise = ₹500.00. Missing rate → Unknown; zero rate → ₹0.00. Pending,
suspected and planned time are excluded and shown separately. Direct cost
only: opportunity cost, projected savings and observed savings are not added.

## Processing and hosting cost (what is actually measured vs unknown)

| Item | Status | Value / assumption |
| --- | --- | --- |
| Local screening | Measured qualitatively in browser; no per-frame timing benchmark in this cycle | 96×54 canvas, 4 samples/s, runs on operator device |
| Server compute | Not benchmarked on production | FastAPI single service; no ML inference in web image |
| Model calls | Zero in this cycle (provider doubles only) | Opt-in NVIDIA/Meko/AssemblyAI calls when configured |
| Bytes sent | Zero frames by default; cloud review sends bounded measurements only | Image review requires explicit JPEG opt-in |
| Hosting | Render free web + free PostgreSQL in blueprint | Free plan spins down after ~15 min idle; database expiry 2027-01-16 12:49 UTC |
| Storage | Disposable local PostgreSQL tests | Shift records/revisions small JSONB rows |
| Manual review alternative | Hypothesis, not measured | Supervisor currently checks footage manually; time not timed with a plant |

## Cost per reviewed event and camera-hour

Not yet computable honestly: no real plant observation hours or real provider
invoices were collected this cycle. The calculation to populate after a
supervised pilot:

```text
monthly_cost = hosting_allocation + database + storage + model_calls + retries + review_minutes * operator_rate
cost_per_monitored_camera_hour = monthly_cost / monitored_camera_hours
cost_per_reviewed_event = monthly_cost / reviewed_events
```

Label free credits, estimates and unknown inputs explicitly. Do not claim that
every detected minute was saved; compare against documented manual review time
on the same shifts before claiming savings.
