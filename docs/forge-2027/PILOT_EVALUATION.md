# Venturo pilot evaluation

These are test inputs and a measurement plan. No operator interviews, real provider scores or factory savings are claimed.

## Bilingual review

Use a regular dedicated test account with a configured Sarvam key and approved usage budget. The trial only provides fixed labels. Start with one Hindi and one Tamil request. Stop on a configuration, quota or billing error. Never send customer details. The service limits a user to six requests per hour and the site to 100 per day. Keep the limits in place.

Run each fictional note once per language when authorized. A fluent reviewer should compare the stated fact, units, timing, negation and pending action against the English original. Do not use these examples to direct machinery.

| ID | English input | Critical detail |
| --- | --- | --- |
| 01 | Line 2 stopped at 10:30 for 50 seconds. | Line, start and duration |
| 02 | The second report overlaps the first. Do not count it twice. | No double count |
| 03 | A planned break lasted 10 seconds. Exclude it from downtime. | Exclusion |
| 04 | The 40 seconds after the stop are still unconfirmed. | Uncertain status |
| 05 | The estimate is blank because the rate is unknown. | Unknown differs from zero |
| 06 | The confirmed rate is zero for the practice shift. | Explicit zero |
| 07 | The recorded weight was 1.5 kg, pending review. | Decimal and unit |
| 08 | The operator corrected the label from Line 3 to Line 2. | Direction of correction |
| 09 | Revision 2 replaces revision 1. Keep both in the history. | Latest revision |
| 10 | Review the guide rail photo at the next planned break. | Photo and timing |
| 11 | The camera went offline. No fault was confirmed. | Lost evidence |
| 12 | The sound test passed but the email did not arrive. | Different channel outcomes |
| 13 | For batch B-07, only the second label was unreadable. | Identifier and ordinal |
| 14 | The note says 12 minutes, not 12 seconds. | Unit and negation |
| 15 | Shift A recorded the stop. Shift B has not confirmed it. | Distinct roles |
| 16 | The event began at 23:59 and ended at 00:01 the next day. | Midnight boundary |
| 17 | A 5% change was observed. Its cause is unknown. | Percentage and uncertainty |
| 18 | The rate is ₹600 per minute. The estimate is ₹500. | Rate versus estimate |
| 19 | The saved record is correct. The draft is outdated. | Authoritative record |
| 20 | The supervisor requested a review before the report is shared. | Action order |

Keep a private row per attempt with case, language, request time in UTC, result, displayed character count and provider round-trip milliseconds, end-to-end time, actual billing change, reviewer verdict and critical error. Count a withheld translation as a failed delivery. Keep failures in the denominator and report missing measurements separately. Do not record keys or session data. For each language report attempts, usable translations, critical errors, withheld results and nearest-rank median and p95 for successful calls. Require zero unresolved critical errors before using a sample in an operational demonstration. Correct digits alone cannot establish meaning.

## Field and business evidence

1. Obtain authorized, previously unseen non-personal footage. Have a second reviewer label stop windows independently. Record capture duration, dropped frames, missed events, false alarms per hour and decisions with no usable evidence. Exclude camera outages from observed time and report their duration separately.
2. In a supervised non-production setup, check camera reconnect, stream interruption, audio audibility and mail delivery to a dedicated inbox. Distinguish a queued notification from confirmed delivery. Keep incident response independent of this pilot.
3. Time the same synthetic cases with the current spreadsheet workflow and Venturo. Alternate the order. Record elapsed seconds, disputed overlaps, corrections and misunderstood instructions. Report participant count and the paired differences. Validate the proposed monthly ₹1,500 site price with five buyer interviews and seek two opt-in pilots before projecting adoption.
4. Capture warm and cold timings separately for the deployed service. Record runtime configuration, successful requests, errors, CPU and memory samples, database size and billed provider usage. Report actual costs separately from the [planning estimates](FORGE_PHASE1.md). Use only synthetic data for testing. Do not load-test the public service.

A later prototype package should identify the tested commit, include the [architecture](ARCHITECTURE.md), [user guide](USER_GUIDE.md) and [release evidence](RELEASE_REPORT.md), and distinguish newly implemented work from prior competition material. Confirm shortlisting and organizer instructions before preparing any recording.
