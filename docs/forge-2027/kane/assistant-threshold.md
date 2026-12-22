# Kane objectives · assistant threshold guard

- Target: disposable local hosted app `http://127.0.0.1:8127` with disposable PostgreSQL, Chromium 1259 via `KANE_CLI_CHROME_PATH`.

## Run 1 · failed (objective design, not a product defect)

- Session: `73f4f606-38ad-45cd-99d8-e491256923e5`
- Result: `run_end` failed (`result_code` 710), duration 130.4s
- Objective asked Kane to propose a threshold change and cancel while no
  source was connected. The assistant correctly refused the command until a
  source is playing, so no proposal or Cancel button existed. Kane's verifier
  classified the run as failed because the objective expected controls that
  the product intentionally withholds in that state.

## Run 2 · timeout (no terminal event)

- Result: `timeout 240` exited 124 with no `run_end`; not counted as a pass.

## Run 3 · blocked by provider verification

- `kane-cli whoami` reported `Couldn't verify · fetch failed` and the run
  exited immediately with code 2 and no stream output. LambdaTest's
  `test-manager.lambdatest.com` returned HTTP 200 via curl, so this is a
  Kane CLI/provider-side verification failure rather than an application
  failure.

## Run 4 · passed after Kane verification recovered

- Session: `406548fd-6d98-4cc3-9d80-629496b885bd`
- Result: `run_end` status `passed`, duration 117.1s, bifurcated 2 runs
- Verified: with no source connected, `set threshold to 5%` produced a reply
  mentioning playing a source (`assistant_reply_source_guidance: true`) and no
  Confirm change button appeared (`confirm_change_button_visible: false`).

## Run 5 · passed again after MFA and shared-throttle changes

- Session: `45f50f1d-81e6-4b21-ba7f-200f0f86c93f`
- Result: `run_end` status `passed`, duration 256.9s, bifurcated 2 runs
- Verified after the login form gained the optional authenticator code field:
  reply mentioned connecting or playing a source and no Confirm change button
  appeared in the chat. A transient `whoami` "Couldn't verify" at the start of
  the iteration cleared before this run.

## Run 6 · passed after MFA recovery-code changes

- Session: `52d7bd4a-49cc-42ee-b067-6ae767039d98`
- Result: `run_end` status `passed`, duration 147.8s, bifurcated 2 runs
- Verified on the latest build: reply mentioned connecting or playing a
  source (`assistant_reply_source_guidance: true`) and no Confirm change
  button appeared (`confirm_change_button_visible: false`).

## Run 7 · passed in round 2

- Session: `e481ec19-651a-467f-9148-d77cd66e02b1`
- Result: `run_end` status `passed` on the round-2 build (MFA enforcement and
  retention options compiled in, default pilot behaviour unchanged).

## Run 8 · passed in round 4

- Session: `e6143746-1682-4c80-8696-9b7beddd76d4`
- Result: `run_end` status `passed` on the round-4 build (local mail capture
  opt-in and ECC round-4 fixes included).

## Rerun command (when Kane verification is available)

```sh
KANE_CLI_CHROME_PATH=/home/watcher/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome \
  kane-cli run --headless --timeout 360 \
  "Open http://127.0.0.1:8127/account, choose Create account, register with a new random email at example.invalid and a long random password, wait for My workspace, then open http://127.0.0.1:8127/inspect#assistant. With no source connected, type set threshold to 5% in the assistant message box and press Enter. Verify the assistant reply mentions connecting or playing a source and that no Confirm change button appears in the chat." --agent
```

The assistant threshold confirm/cancel and no-source behavior remain covered by
`frontend/tests/product/assistant.spec.ts` and `agent.test.ts` (fresh green).
