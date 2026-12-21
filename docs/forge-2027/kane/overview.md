# Kane objective · personal overview empty state (PASS)

- CLI: `kane-cli` 0.10.20, authenticated as `rafalw3bcraft`
- Browser: Playwright Chromium 1259 via `KANE_CLI_CHROME_PATH`
- Target: disposable local hosted app `http://127.0.0.1:8127` with disposable PostgreSQL
- Session: `f5a712a8-e371-4a92-8970-559884167c7f`
- Result: `run_end` status `passed`, duration 179.6s, bifurcated 2 runs
- Verified: no observation entries in Recent observations for a fresh account,
  the Network CCTV source exposes an HTTPS feed input, and returning to the
  dashboard creates no saved observation.

## Objective (sanitized, reusable)

```text
Open http://127.0.0.1:8127/account, choose Create account, register with a new random email at example.invalid and a long random password, wait for My workspace, then open http://127.0.0.1:8127/dashboard. Verify the overview shows that there are no observations yet, then choose the Network CCTV source and verify an HTTPS feed input appears. Return to the dashboard and confirm no saved observation was created.
```

## Rerun command

```sh
KANE_CLI_CHROME_PATH=/home/watcher/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome \
  kane-cli run --headless "<objective above>" --agent
```
