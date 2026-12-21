# Contributing

1. Read `docs/forge-2027/README.md`, `NEXT.md` and `docs/forge-2027/requirements.json`.
2. Create a branch from the verified baseline; never reset or overwrite unrelated work.
3. For each change, reproduce the problem in a browser, add a failing test, implement one complete change through UI, API and persistence, and run the local verification in `OPERATIONS.md`.
4. Keep test evidence honest: PASS requires a fresh run; use PASS / FAIL / BLOCKED / NOT RUN / DEFERRED.
5. Run `python scripts/forge_coverage.py --check` and update the ledger and `NEXT.md`.
6. Commit one coherent change with tests and evidence links. Do not push to an auto-deploy branch (`contextcon/venturo-tech`) without authorization.

## Bug report template

- Environment / revision / viewport / browser:
- User role and expected outcome:
- Exact steps and observed behaviour:
- Console/network errors (redact credentials, cookies, emails, media):
- Persistence or export effect:
- Severity and whether it blocks a critical journey:

## PR checklist

- [ ] Base and candidate SHAs recorded
- [ ] Failing test added before fix (or measured baseline)
- [ ] Targeted and full regression run fresh
- [ ] Browser journey and downloaded export checked
- [ ] Cross-account and permission boundary checked
- [ ] No secrets, private footage or production `.env` included
- [ ] Coverage check passes; ledger and `NEXT.md` updated
