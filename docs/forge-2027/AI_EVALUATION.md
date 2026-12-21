# AI evaluation (honest scope)

## What is implemented and measured locally

- **Local screening (rules, not learned):** 96×54 downsampling four times per
  second, brightness, horizontal contrast and changed-pixel percentage with a
  sustained-signal rule requiring three consecutive flags. Covered by
  `signals.test.ts`, `session.test.ts` and `agent.test.ts`. No accuracy claim
  is made for plant defects.
- **Interval scoring:** the desk can score labeled intervals pasted by an
  independent reviewer (`frontend/src/inspection/validation.ts`), reporting
  precision, recall, false-alarm share, exclusions and missing denominators.
  The format example supplies no ground truth for the bundled clip.
- **Assistant:** rule-based local intent parsing with explicit confirmation
  for risky actions. Provider proposals are bounded and require user approval.
- **Provider doubles:** integration tests verify redaction, timeout/failure
  handling, quota boundaries, delayed readback retry and no fabricated recall.

## What is NOT measured

- No learned visual classifier was trained or evaluated this cycle. Anomalib
  and ONNX Runtime were reviewed upstream but rejected for this run because no
  approved held-out plant footage exists to show improvement over local
  screening.
- No real NVIDIA, AssemblyAI or Meko calls were made this cycle; real provider
  connectivity remains historical/not re-run (gate 14) and live cross-shift
  memory remains blocked (gate 24).
- No event precision, recall, F1, missed pauses, false alarms per hour, onset
  delay, duration error or abstention rate is reported for plant footage.
  These require approved labeled footage, frozen holdout split by original
  recording/camera/shift and acceptance thresholds defined with the site team.

## Required evaluation before any accuracy claim

1. Freeze label rules, minimum event length, matching tolerance and planned
   interruption list with the site owner.
2. Maintain a private manifest (source, permitted use, checksum, duration,
   camera/line, timestamps, labeler, review status) and keep a holdout split by
   original recording/camera/shift.
3. Compare human review, rules only and rules plus any scoped model on the
   same unseen set; report precision, recall, F1, misses, false alarms per
   monitored hour, onset delay, duration error, abstention, review time,
   model calls and cost per camera-hour with hardware, model version and
   sampling policy.
4. If a model adds no measured value, narrow or remove the claim.
