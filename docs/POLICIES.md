# Venturo Tech product policies

Copyright © 2026 RafalW3bCraft. Venturo Tech is designed and built by
RafalW3bCraft and released under the MIT License (see root `LICENSE`).

These policies govern the supervised inspection pilot at
[venturo.cv](https://venturo.cv). They bind the operator of the deployment and
set expectations for every account holder. Where a policy cannot yet be
enforced technically, it is stated as a control that is **outstanding** and
tracked in `docs/forge-2027/requirements.json`.

## Public pilot update · 26 December 2026

See the public [terms](https://venturo.cv/terms) and [privacy notice](https://venturo.cv/privacy) for the current scope. Only a temporary practice user can operate the isolated shift calculator without a permanent registration. Practice records expire after 30 minutes and are cleared on the next trial start or earlier on explicit exit. Practice accounts cannot access other accounts, cameras, cloud APIs, sharing or administration. A regular account may explicitly send a short English note to Sarvam for Hindi or Tamil translation. The client adds numeric totals separately. The translation request contains no shift record or footage. Shared records expose the owner's email and current revision to selected recipients. Do not share private data.

## 1. Purpose and scope

- Venturo Tech is a **supervised inspection and shift-handover pilot** for a
  single small packaging or bottling line.
- A motion or image-quality change is an **observation**. A production
  stoppage requires human corroboration. An economic loss requires a
  documented rate and basis supplied by the operator.
- The product **never** sends commands to machinery, does not implement
  safety interlocks, does not identify individuals biometrically, does not
  rank workers, does not take automatic financial actions and does not claim
  unverified defect diagnoses.
- Monitoring runs in an operator's browser tab. **Continuous unattended
  monitoring is not offered.** Closing or backgrounding the tab stops
  sampling.

## 2. Privacy and data handling

- **Local by default.** Recordings, camera frames and live feeds are processed
  in the operator's browser. No frame leaves the device unless the operator
  explicitly selects an image for optional cloud review.
- Cloud review payloads contain bounded measurements and categories only —
  no filenames, camera URLs or account identifiers. Optional image review
  requires a separate explicit permission and shows what will be shared.
- Saved records (accounts, observations, presets, shift cost records) are
  scoped to the owning account. Only explicitly shared records can be read by a recipient.
- Operator-supplied labels, bases and shift names are free text; treat them as
  potentially sensitive and do not enter confidential information.
- **Outstanding controls:** documented retention periods, deletion of external
  provider records, and an independent privacy review before industrial
  deployment.

## 3. Media and footage policy

- Use only media you are **authorized to inspect**: your own recordings,
  consented camera feeds or site-approved HTTPS gateways.
- Do not point cameras at individuals for identification, do not record
  coworkers without site approval, and do not upload proprietary footage.
- Keep RTSP credentials inside the site network; the browser accepts only
  credential-free HTTPS addresses and rejects URLs with passwords, query
  strings or fragments.
- Private footage, raw traces and reports must not be committed to the
  repository or shared publicly. Submission evidence is redacted.

## 4. Accounts, access and sessions

- Registration requires a unique email and a passphrase of 15–128 characters.
  New accounts are viewers with five daily AI credits.
- Only the configured administrator can grant operator access, suspend
  members or approve credit requests. Every change closes the affected
  sessions and is written to an audit table.
- Sessions expire after 12 hours. Password rotation, sign-out and
  administrative changes revoke other sessions and tabs.
- Optional TOTP two-factor authentication is available for member accounts;
  disabling requires the current password and a valid code.
- Rate-limit counters are shared in PostgreSQL so limits survive restarts and
  apply across server processes using the same database.
- **Outstanding controls:** MFA rollout, account recovery
  and edge-level rate limiting remain open and block production use.

## 5. AI and provider policy

- Provider flags show **configuration only**. A capability is verified only by
  a real, successful call; the pilot never infers delivery or recall from an
  HTTP status.
- Operator authority is final: proposals require confirmation, memory writes
  require explicit approval, and uncertain writes must be verified before
  retry.
- Provider calls are rate-limited, timeout-bounded and idempotent by decision
  ID. A provider outage leaves local inspection fully usable.
- Viewer credits are for the NVIDIA assistant only and never grant operator
  privileges. Real provider spend requires explicit authorization.
- No accuracy claim is made for plant defects until a labeled, holdout
  evaluation is completed (see `docs/forge-2027/AI_EVALUATION.md`).

## 6. Cost and business evidence policy

- Direct cost is computed only from **operator-confirmed** intervals, clipped
  to the shift, with planned breaks excluded and suspected time kept separate.
- A rate must be supplied with a currency and a basis. A missing rate shows
  **Unknown**; a zero rate is valid. Rounding uses integer minor units.
- Opportunity cost, projected savings and ROI are not computed or claimed.
  Every detected minute is not assumed to be a saved minute.
- Shift cost records keep an auditable revision history; identical
  resubmissions do not create revisions.

## 7. Notification policy

- Email alerts require a verified address, opt-in and a configured sending
  domain. Queued or accepted delivery is never reported as received.
- Voice alerts require an audible test the operator confirms hearing.
- One flagged email per account per five-minute cooldown; global limits apply.

## 8. Security policy

- Parameterized queries only; secrets stay in the deployment secret store and
  never in the repository, chat or reports.
- Security headers (CSP, frame-ancestors, nosniff, no-referrer) are set on the
  hosted app; cookies are `__Host-` prefixed, Secure, HttpOnly and
  SameSite=strict.
- **Vulnerability disclosure:** report suspected issues privately to the
  repository owner (RafalW3bCraft). Do not open public issues with exploit
  details. Reports are triaged before any public disclosure.
- **Outstanding controls:** independent security review, MFA rollout, site isolation
  and edge throttling are required before industrial deployment.

## 9. Data durability and availability

- The pilot currently runs on a free Render PostgreSQL database recorded to
  expire **2027-01-16 12:49 UTC**. The account holder must export a backup and
  rehearse a restore on a separate database before that date
  (`docs/forge-2027/OPERATIONS.md`).
- The free web service spins down after ~15 minutes idle; the first request
  after spin-up may be slow. No uptime claim is made.

## 10. Acceptable use

- Do not use the pilot to monitor people, circumvent site safety procedures,
  load test the free deployment, scrape other accounts' data or attempt to
  bypass authorization.
- Do not connect a real production line to the shared pilot token; a
  dedicated deployment is required for live lines.

## 11. Changes to these policies

Policy changes are made through the repository's normal review process with a
dated commit and an entry in `CHANGELOG.md`. Effective dates are recorded with
each change.
