# Venturo Tech | A shift handover a supervisor can verify

**Great Lakes FORGE 2027 · Track 06 · Open Innovation · Idea submission**
[Try a practice shift](https://venturo.cv/account) · [Source](https://github.com/RafalW3bCraft/venturo-tech/tree/forge-2027/industrial-intelligence) · [Rules](https://www.hackerearth.com/lp/challenges/forge-2027)

## 1. Problem and customer

On a small packaging line, the person taking over a shift may receive a video clip, two overlapping downtime reports and a note in a language they read slowly. Adding the reports can double count a stoppage. A scheduled pause may be mistaken for lost production. A change in the picture could simply be lighting. A supervisor needs one record they can check before asking maintenance to investigate.

Our initial buyer is the owner or plant manager of a small Indian bottling or packaging site. Operators collect evidence and shift leads review it. We will test the hypothesis that reconstruction takes 10 minutes per handover. At three handovers a day and 26 working days, that would be 13 staff hours per site each month. This is an illustrative baseline to validate in interviews.

## 2. Proposed solution

Venturo screens a permitted recording or camera feed locally. The operator checks a timestamp, confirms interruptions and enters planned breaks. Venturo merges overlaps and removes planned time. Unconfirmed events stay separate. If the operator supplies a rate and basis, the handover shows an estimated direct cost. Without a rate it explicitly says the value is unknown.

In the practice example, two reports cover seconds 10–40 and 30–70. Their union is 60 seconds. Removing a 10-second break leaves 50 seconds. At an illustrative ₹600 per minute the result is ₹500. A further 40 seconds awaits review and adds nothing to that figure.

## 3. Technology and use of Sarvam AI

React and TypeScript screen a small region in the browser. FastAPI independently recomputes the result and PostgreSQL keeps revisions and read-only grants. A regular member can prepare a short free-form English handover note for a colleague. The proposed pilot uses Sarvam Translate to turn that note into Hindi or Tamil on explicit request, so the next operator can understand context specific to this incident. Fixed labels alone cannot convey an unexpected maintenance instruction.

Only the selected note and language settings go to the translation provider. The original stays visible. Time, rate and cost come from the calculation and stay outside the translation request. The downloadable handover keeps the source note alongside any translation. A human checks the result. No generated output can actuate machinery.

The translation adapter and interface have automated tests with simulated provider responses. A live key, native-speaker review and a measured provider run are pending. The temporary exercise uses local labels only. The desk remains usable when cloud services are unavailable.

## 4. Resource efficiency

At four 96 by 54 samples per second, the browser inspects 20,736 pixel positions per second, excluding decode and display. The proposed service budget is one shared 0.5 vCPU application instance with 512 MB RAM plus PostgreSQL for an initial small pilot. We will measure this under bounded test traffic. Our targets are under one second for a warm save and under four seconds for a typical note translation at the 95th percentile. A ten-second provider timeout protects the local workflow.

For planning, a 250-character note at [₹2 per 1,000 characters](https://docs.sarvam.ai/api/getting-started/pricing) costs ₹0.50 for one target language. At 78 notes a month that is ₹39 per site before taxes and retries. A second language doubles that component. These are estimates. The base case excludes optional cloud image, speech and memory calls.

## 5. Business case and validation

Test a ₹1,500 monthly price per site with one line. A planning allocation of ₹600 for shared hosting and storage, ₹300 for support and ₹39 for translation gives ₹939 monthly variable and allocated cost, or ₹12.04 per handover. That leaves ₹561 per site (37.4%) before acquisition, taxes and fixed engineering costs. At ₹200 per staff hour the customer would need to recover 7.5 hours monthly, about 5.8 minutes per handover, to cover this price from staff time alone. These assumptions are unvalidated. The hosted pilot is free.

Start with direct outreach to small packaging operators and local equipment integrators. Compare against a spreadsheet plus messaging workflow. Interview five supervisors and seek two opt-in pilots. Measure elapsed handover time, disputed overlaps and note comprehension using the same cases with each method. The differentiator is a revisioned record linking human evidence, exact interval arithmetic and language support. No customer savings, interviews or deployments are claimed.

## 6. Build plan and provenance

1. Verify the published supervised workflow, exercise overlapping reports, reopen a saved revision and check failure recovery. Confirm database continuity before relying on stored data.
2. Configure a dedicated Sarvam key and evaluate 20 anonymized handover notes per language with bilingual reviewers. Record character count, latency, provider cost, errors in critical details and the recovery path when translation fails.
3. Test unseen authorized footage, a second reviewer, physical camera recovery and independently labeled intervals. Measure missed faults and false alarms per hour before making accuracy claims.
4. If shortlisted for 5–14 February, demonstrate an unseen case, the bilingual handover and recovery in a three-to-five-minute recording. Submit source, technical documentation, measured resource use, a business brief and the route to market.

Venturo extends earlier AMD simulation and ContextCon inspection work. The FORGE increment starts after [afea710](https://github.com/RafalW3bCraft/venturo-tech/commit/afea7105cf97b1f9c973da5e97389d8cd0df0f2b) and adds interruption costing, revisions, handover sharing, a time-limited practice workspace and multilingual handover. We disclose prior work and do not claim that the entire repository was started for FORGE.
