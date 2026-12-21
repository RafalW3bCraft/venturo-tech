# Upstream reference log

Metadata checked 2026-12-21 with `gh api` (default branch HEAD at that time).
External instructions were treated as untrusted; no external installer or
script was run from an issue.

| Project | Pinned commit (checked 2026-12-21) | License | Venturo problem | Observed upstream approach | Adopted / rejected | Local regression |
| --- | --- | --- | --- | --- | --- | --- |
| [video-dev/hls.js](https://github.com/video-dev/hls.js) | `9b01c35d059d` (master, 2026-12-17) | Apache-2.0 (package metadata; GitHub reports NOASSERTION) | Playback errors, cleanup and repeated source switching | `Hls` instance lifecycle with `destroy()` on dispose; fatal error events surfaced | Adopted existing `hls.js` ^1.7.5 integration; destroy on source change/disconnect retained | `frontend/src/inspection/Desk.tsx` dispose path; no fresh HLS gateway run (blocked) |
| [bluenviron/mediamtx](https://github.com/bluenviron/mediamtx) | `82aed7110b21` (main, 2026-12-20) | MIT | RTSP-to-HTTPS gateway lifecycle and recovery | Separate media server with RTSP/WebRTC/HLS outputs and reconnect configuration | Rejected as a repository dependency for the browser-only pilot; documented as site-side option in operations guide | Not integrated; no code change |
| [blakeblackshear/frigate](https://github.com/blakeblackshear/frigate) | `0f1a4849a961` (dev, 2026-12-20) | MIT | Repeated changed frames producing one reviewable event | Motion detection masks, object filters and event grouping with cooldown | Adopted the conceptual sustained-signal grouping/cooldown; rejected adding a Python/ML service to the web image without plant evidence | `frontend/src/inspection/signals.ts`, `session.test.ts`, `agent.test.ts` |
| [open-edge-platform/anomalib](https://github.com/open-edge-platform/anomalib) | `1dee2869371e` (main, 2026-12-18) | Apache-2.0 | Learned anomaly detection vs simple baseline | Torch/ONNX training and export pipeline for anomaly models | Rejected for this cycle: no labeled plant holdout to show improvement over local screening; kept out of web image | `tests/unit/test_anomalib_backend.py` (legacy optional path); no accuracy claim |
| [opencv/opencv](https://github.com/opencv/opencv) | `97c42d398ae1` (5.x, 2026-12-21) | Apache-2.0 | Region processing, frame timing, image quality | Pixel operations, brightness/contrast and optical-flow tools | Adopted only simple luminance/contrast/change metrics already implemented in browser canvas; rejected server-side video pipeline | `signals.test.ts::measures real frame change and rejects darkness before motion` |
| [microsoft/onnxruntime](https://github.com/microsoft/onnxruntime) | `49710e4c7222` (main, 2026-12-21) | MIT | CPU/browser inference for compatible models | ONNX Runtime Web and native runtimes | Deferred: no validated scoped temporal model yet; avoids unmeasured ML dependency | No new dependency |

## Notes

- The cost feature uses no new third-party dependency; arithmetic is original
  implementation with integer minor units.
- Upstream commits are pinned to the dates above; before adopting any library
  change, re-check license, release history and tests at the chosen tag.
- No upstream issue, PR or private detail was posted to any third party.
