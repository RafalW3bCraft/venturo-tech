# Comparable companies, products and open-source projects

Research date 2026-12-21. Sources are public web pages fetched during this
session and GitHub repository metadata via `gh search`/`gh api`. Claims below
are limited to what the sources state; no pricing, demand or outcome figures
are invented. Venturo Tech's own claims stay within `COVERAGE.md`.

## Commercial platforms

| Product | What it does (per its site) | Target segment | Relevant overlap | Where Venturo differs |
| --- | --- | --- | --- | --- |
| [Tulip](https://tulip.co/) | Composable, AI-native frontline operations platform; production tracking, quality, traceability, inspections, machine integration; downtime alerting to supervisors; Shift Summary Reporter agent | Regulated/high-complexity manufacturers (pharma, aerospace, medical devices); enterprise-grade positioning, named enterprise customers | Downtime alerting, shift summary reporting, inspections | Enterprise platform with professional services and device/MES integration; Venturo is a single-line, browser-first pilot with local media, explicit human decisions and cost basis — no MES/ERP integration claims |
| [Retrocausal](https://retrocausal.ai/) | AI copilots for manual production: Assembly Copilot (guidance, cycle-level video traceability, root-cause analytics), Kaizen Copilot (time studies, line balancing), Ergo Copilot; smartphone/web camera; face blurring; ISO 27001; AWS hosting | Automotive, medical, aerospace, electronics with manual assembly/packing | Camera-based line monitoring, operator assist, traceability | Vision analytics with operator guidance and MES/PLC integrations; Venturo deliberately avoids worker guidance/ranking and claims no defect accuracy — it records human-confirmed interruptions and their documented cost |
| [Limble CMMS](https://limble.com/) (downtime page 404 at fetch time) | Maintenance management with downtime tracking marketing pages | Maintenance teams in small/mid manufacturers | Downtime records | Maintenance-first CMMS; Venturo ties downtime to visual evidence and operator-confirmed cost rather than work orders |
| [drishti.ai](https://drishti.ai/) | Former AI video analytics for manual assembly | — | — | Domain now parked at the time of fetching; a reminder that this market is volatile and claims must stay modest |

## Open-source projects (GitHub, checked 2026-12-21)

| Project | Stars | What it is | Relevance |
| --- | --- | --- | --- |
| [Mes-Open/OpenMes](https://github.com/Mes-Open/OpenMes) | 231 | Free open-source MES for small/mid manufacturers; planning, shop-floor tracking, OEE, traceability; Laravel + PostgreSQL | Closest open-source analogue for SMB production tracking; machine/machine data rather than browser video, and no cost-basis workflow |
| [ricefishtech/industry4.0-mes](https://github.com/ricefishtech/industry4.0-mes) | 521 | Open-source MES/production management system | Broad MES scope; heavier deployment than a browser pilot |
| [jukbot/smart-industry](https://github.com/jukbot/smart-industry) | 445 | Open-source MES for job-shop manufacturers | Same MES category |
| [ARabee3/fridal-downtime-tracker](https://github.com/ARabee3/fridal-downtime-tracker) | 0 | ESP32-S3 current+IR sensors with web dashboard for line downtime | Hardware-sensor approach to the same question; Venturo uses authorized cameras the site already has |
| [blakeblackshear/frigate](https://github.com/blakeblackshear/frigate) | — (tracked in UPSTREAM.md) | Local NVR/motion/event grouping | Sustained-signal grouping inspiration; rejected as a dependency for the browser-only pilot |

## Positioning takeaways

1. **Enterprise MES/IIoT platforms** (Tulip and open-source MES projects)
   answer production questions from machine and MES data. Venturo answers the
   supervisor's question from **visual evidence the site already has**, with
   human confirmation required before anything counts.
2. **Vision AI vendors** (Retrocausal; formerly Drishti) target manual
   assembly guidance and quality analytics with accuracy claims. Venturo makes
   **no defect-accuracy claim** and instead guarantees traceability: what was
   observed, who confirmed it, and what the confirmed interruption cost on a
   documented basis.
3. **The gap Venturo occupies:** a single-line, low-cost, local-first pilot
   where privacy (video stays in the browser), honest cost arithmetic
   (Unknown instead of invented) and revision history are the differentiators.
   This is a hypothesis to validate with pilot sites, not a demand claim.

## Sources

- https://tulip.co/ (fetched 2026-12-21)
- https://retrocausal.ai/ (fetched 2026-12-21)
- https://limble.com/features/downtime-tracking (returned 404 at fetch time)
- https://drishti.ai/ (redirected to a parked domain at fetch time)
- GitHub repository metadata via `gh search repos` (queries: andon
  manufacturing, manufacturing execution system, downtime tracking,
  industrial downtime tracking, factory anomaly detection)
