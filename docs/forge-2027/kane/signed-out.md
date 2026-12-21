# Kane objective · signed-out contract (PASS)

- CLI: `kane-cli` 0.10.20, authenticated as `rafalw3bcraft`
- Browser: Playwright Chromium 1259 via `KANE_CLI_CHROME_PATH` (no system Google Chrome; no sudo)
- Target: disposable local hosted app `http://127.0.0.1:8127` with disposable PostgreSQL
- Session: `f183ba55-b32d-479c-9b75-8fd178291be6`
- Result: `run_end` status `passed`, `result_code` 100, duration 59.3s
- Final state: url `http://127.0.0.1:8127/account?next=inspect`, sign-in offered, inspection data visible false, inspection destination preserved true

## Objective (sanitized, reusable)

```text
Go to http://127.0.0.1:8127/inspect in a clean signed-out session. Verify that sign-in is offered, no inspection data is visible, and the intended inspection destination is preserved. Store the resulting page URL as 'destination'.
```

## Rerun command

```sh
KANE_CLI_CHROME_PATH=/home/watcher/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome \
  kane-cli run --headless "<objective above>" --agent
```

No credentials, cookies, private media or production sessions were placed in the objective or evidence.
