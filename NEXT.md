# NEXT.md · FORGE 2027 checkpoint

## State

- Worktree: `/home/watcher/Desktop/venturo-tech-forge-2027`
- Branch: `forge-2027/industrial-intelligence`
- Base SHA: `afea7105cf97b1f9c973da5e97389d8cd0df0f2b`
- Candidate code SHA: `77beba37429fbcf2660f0cf3f3a247bda1b924b0`
- Documentation commit: follows candidate; check `git log -2 --oneline`
- Main worktree `/home/watcher/Desktop/venturo-tech` untouched; untracked prompt files preserved.
- Live deployment unchanged (`2f9bc80`); candidate not pushed or deployed.

## Last successful commands

```sh
export PATH="/home/watcher/Desktop/venturo-tech/.venv/bin:$PATH"
export TEST_DATABASE_URL="postgresql://watcher:fictional-test-password@127.0.0.1:55432/postgres"
python -m ruff check backend/api
python -m pytest tests/unit tests/integration/test_workspace.py tests/integration/test_inspection.py tests/integration/test_costs.py -q
(cd frontend && npm run format:check && npm test && npm run build)
(cd frontend && npx playwright test)
python scripts/forge_coverage.py --check
```

## Unresolved failures / blockers

- Render free PostgreSQL expiry 2027-01-16 12:49 UTC — needs authorized backup/migration (no Render credentials in session).
- Kane impact objective 1 failed on agent misstep + full-shift default; default fixed; rerun recorded in `docs/forge-2027/kane/impact.md`.
- Container build/smoke, physical camera/HLS, email/audible delivery, live identities/mobile, labeled plant footage, staging load, independent security review and live Meko recall are BLOCKED/NOT RUN in ledger.

## Evidence

- `docs/forge-2027/COVERAGE.md`, `requirements.json`, `EVIDENCE.md`
- `docs/forge-2027/kane/signed-out.md`, `impact.md`
- `docs/forge-2027/RELEASE_REPORT.md`

## Exact next command

```sh
cd /home/watcher/Desktop/venturo-tech-forge-2027 && \
  PATH="/home/watcher/Desktop/venturo-tech/.venv/bin:$PATH" \
  TEST_DATABASE_URL="postgresql://watcher:fictional-test-password@127.0.0.1:55432/postgres" \
  python scripts/forge_coverage.py --check
```

## Next acceptance criterion

Either (a) authorized Render backup/restore rehearsal on a separate disposable database, or (b) production container build with `/readyz`, sign-in, desk cost save/reopen and export smoke check.
