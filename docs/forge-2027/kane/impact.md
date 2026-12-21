# Kane objectives · confirmed interruption and impact

Target: disposable local hosted app `http://127.0.0.1:8127` with disposable
PostgreSQL, Chromium 1259 via `KANE_CLI_CHROME_PATH`. No credentials or
private data were placed in objectives.

## Run 1 · failed (agent misstep; exposed a UI default defect)

- Session: `d5a8fbd0-517d-4641-bd62-f6d41ad62a62`
- Result: `run_end` failed, `result_code` 710, `assertion_error.final_verification`
- Objective asked to create an account, add an interruption, enter rate 600
  and basis, save and verify Saved revision 1 and ₹500.00.
- Observed: Kane added an interruption whose start/end defaulted to the full
  eight-hour shift, entered the rate and saved. The page correctly calculated
  ₹2,88,000.00 for eight hours at ₹600/min; the agent misread this as ₹500 and
  the final verifier rejected the claim.
- **Product fix:** new interruption and planned-break rows now default to
  start = end (invalid until the operator enters an explicit end time), so an
  accidental full-shift interval cannot be saved. Playwright
  `impact.spec.ts` re-run passed after the fix.

## Run 2 · passed (validation guard and honest unknown cost)

- Session: `2084e1f6-f0aa-43f8-88c1-b6731af78353`
- Result: `run_end` status `passed`, `result_code` 100, duration 173s,
  bifurcated 2 runs
- Final state: url `http://127.0.0.1:8127/inspect`, `saved_revision`
  "Saved revision 1", `estimated_direct_cost` "Unknown"
- Summary: after Add interruption, the form showed the end-after-start
  validation and Save was blocked; after removing the row and saving with no
  rate, the page showed Saved revision 1 and Unknown cost.

## Objective (sanitized, reusable)

```text
Open http://127.0.0.1:8127/account, choose Create account, register with a new random email at example.invalid and a long random password, wait for My workspace, then open http://127.0.0.1:8127/inspect. In the Confirmed interruption and impact section click Add interruption. Verify Save shift record is disabled and an alert mentions that each interruption must end after it starts. Then remove interruption 1, leave the cost rate empty, click Save shift record, and verify the page shows Saved revision 1 and Estimated direct cost shows Unknown.
```

## Rerun command

```sh
KANE_CLI_CHROME_PATH=/home/watcher/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome \
  kane-cli run --headless "<objective above>" --agent
```
