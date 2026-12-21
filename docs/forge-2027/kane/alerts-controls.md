# Kane objective · disabled alert controls without a source (PASS)

- CLI: `kane-cli` 0.10.20, authenticated as `rafalw3bcraft`
- Browser: Playwright Chromium 1259 via `KANE_CLI_CHROME_PATH`
- Target: disposable local hosted app `http://127.0.0.1:8127` with disposable PostgreSQL
- Session: `743acfaa-8c4e-45e5-8e47-40f955f54004`
- Result: `run_end` status `passed`
- Verified: with no source connected, the Alerts tab shows Auto-calibrate,
  Test voice and Save observation as disabled (`:enabled` checks returned
  false for each control).

A first launch attempt exited before the objective ran because the readiness
curl raced server startup; the server was confirmed ready and the objective was
run again.

## Objective (sanitized, reusable)

```text
Open http://127.0.0.1:8127/account, choose Create account, register with a new random email at example.invalid and a long random password, wait for My workspace, then open http://127.0.0.1:8127/inspect. In the Venturo Assistant sidebar choose the Alerts tab. Verify that Auto-calibrate, Test voice and Save observation are disabled while no source is connected.
```

## Rerun command

```sh
KANE_CLI_CHROME_PATH=/home/watcher/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome \
  kane-cli run --headless --timeout 260 "<objective above>" --agent
```
