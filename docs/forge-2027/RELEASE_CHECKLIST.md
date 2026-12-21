# Environment-specific release checklist

## Local pilot (READY for supervised local use)

- [x] Ruff clean; pytest 136 passed with disposable PostgreSQL
- [x] Prettier clean; Vitest 52 passed; TypeScript/Vite build succeeded
- [x] Playwright product suite 15 passed (Chromium, 320–1440)
- [x] Cost reconciliation across UI, API, PostgreSQL and report
- [x] Coverage script passes
- [x] No production `.env`, provider calls or private footage used
- [x] Production container build and smoke journey (image built; /readyz, exclusion, auth and cost save checked)

## FORGE submission (CONDITIONAL)

- [x] Official rules checked 2026-12-21: Track 06, Phase 1 16 Dec 2026–29 Jan 2027, Phase 2 5–14 Feb 2027
- [x] Phase 1 idea, rubric map, cost workbook and demo script/evidence prepared
- [ ] Organizer answer on reuse eligibility for earlier ContextCon work
- [x] Draft 21 s demonstration video recorded from the real local build (`docs/forge-2027/demo/`)
- [ ] Final 3–5 minute recording and unseen authorized footage
- [ ] Human review of submission copy; no submission published

## Production / industrial deployment (BLOCKED)

- [ ] Render database migrated/backed up before 2027-01-16 12:49 UTC
- [ ] Verified sending domain and audible speaker test
- [ ] Physical camera, HLS gateway and site network trial
- [ ] Labeled plant holdout, accuracy and false-alarm evaluation
- [ ] MFA, shared throttling, retention policy and independent security review
- [ ] Durable unattended collector
- [ ] Bounded staging load test
- [ ] Authorized deployment of verified revision with rollback rehearsal

Rollback target for the currently live deployment: Render deploy of `2f9bc80`
(prior `7f3c8ae`). Candidate `77beba3` is local only.
