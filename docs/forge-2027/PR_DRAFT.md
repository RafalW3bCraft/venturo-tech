# Pull request draft (local, not opened)

**Title:** Add confirmed interruption duration and direct cost records

**Base:** `main` at `afea7105cf97b1f9c973da5e97389d8cd0df0f2b`
**Candidate:** `forge-2027/industrial-intelligence` at `77beba37429fbcf2660f0cf3f3a247bda1b924b0`

## Summary

- Add owner-scoped, revisioned confirmed interruption records with planned-break
  exclusion, separate suspected time, integer minor-unit cost and explicit
  Unknown when no rate is supplied.
- Expose the record in the inspection desk with live figures, save/reopen,
  report/print integration and validation (explicit end time for new rows).
- Add Python unit/integration, Vitest and Playwright coverage, plus FORGE
  ledger, coverage checker and evidence documentation.

## Test plan

- [ ] `python -m ruff check backend/api`
- [ ] `TEST_DATABASE_URL=<disposable> python -m pytest tests/unit tests/integration/test_workspace.py tests/integration/test_inspection.py tests/integration/test_costs.py -q`
- [ ] `cd frontend && npm run format:check && npm test && npm run build`
- [ ] `cd frontend && TEST_DATABASE_URL=<disposable> npx playwright test`
- [ ] `python scripts/forge_coverage.py --check`

Fresh results are recorded in `docs/forge-2027/EVIDENCE.md`.

## Deployment note

Do not push to `contextcon/venturo-tech` without authorization: `render.yaml`
auto-deploys commits on that branch. Candidate is local only.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
