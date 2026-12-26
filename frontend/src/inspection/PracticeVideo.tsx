import { useRef, useState } from "react";
import { measure, signal } from "./signals";

const source = "/assets/venturo-line-test.mp4";
export default function PracticeVideo() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const previous = useRef<Uint8Array | undefined>(undefined);
  const [reading, setReading] = useState("");
  const [failed, setFailed] = useState(false);

  function sample() {
    const player = video.current;
    if (!player || player.readyState < 2 || player.seeking || failed) return;
    try {
      const c = canvas.current?.getContext("2d", { willReadFrequently: true });
      if (!c) throw Error();
      c.drawImage(player, 0, 0, 96, 54);
      const { grey, stats } = measure(
        c.getImageData(0, 0, 96, 54).data,
        previous.current,
        previous.current ? 1 : 0,
        player.currentTime,
      );
      previous.current = grey;
      setReading(signal(stats, 18) + " · " + stats.light + "% brightness");
    } catch {
      setFailed(true);
    }
  }
  return (
    <details
      className="practice-clip"
      onToggle={(e) => {
        if (!e.currentTarget.open) video.current?.pause();
      }}
    >
      <summary>Test a recording · 20 seconds</summary>
      <p>
        Play this fictional packaging line. Your browser measures the full frame
        locally. No camera, upload or shift record is involved.
      </p>
      <video
        ref={video}
        controls
        playsInline
        muted
        preload="none"
        src={source}
        aria-label="Synthetic packaging line"
        aria-describedby="test-timeline"
        onTimeUpdate={sample}
        onSeeking={() => {
          previous.current = undefined;
          setReading("");
        }}
        onError={() => setFailed(true)}
      />
      <canvas ref={canvas} width="96" height="54" hidden />
      {failed ? (
        <p role="alert">
          Video analysis unavailable. Use the download link below to test the
          file separately.
        </p>
      ) : (
        <p className="clip-reading">
          Measured signal · {reading || "Waiting for playback"}
        </p>
      )}
      <p id="test-timeline">
        <strong>What to expect</strong> · The conveyor darkens at 5–9 seconds
        and washes out at 12–16 seconds. The cartons keep moving. A lighting
        change alone does not confirm downtime.
      </p>
      <a download="venturo-line-test.mp4" href={source}>
        Download test video (MP4)
      </a>
    </details>
  );
}
