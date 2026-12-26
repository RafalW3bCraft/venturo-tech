import { useEffect, useState } from "react";
import { ScanLine } from "lucide-react";
import PracticeVideo from "./PracticeVideo";
import CostPanel from "./CostPanel";
import { announceSession, guardSession, request, type Member } from "./work";
const ignore = () => {};
export default function Trial({ me }: { me: Member }) {
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  useEffect(() => {
    document.title = "Practice shift · Venturo Tech";
    return guardSession(me, () => location.replace("/account"));
  }, [me]);
  async function end() {
    setBusy(true);
    try {
      await request("logout", {}, me.id);
      announceSession();
      location.replace("/account");
    } catch {
      fail("Could not close the workspace. Check your connection and retry.");
      setBusy(false);
    }
  }
  return (
    <div className="desk practice">
      <header className="product-nav">
        <a href="/">
          <ScanLine aria-hidden size={34} />
          Venturo<span>Tech</span>
        </a>
        <button type="button" disabled={busy} onClick={end}>
          End trial
        </button>
      </header>
      <main>
        <div className="intro">
          <small>TEMPORARY WORKSPACE · 30 MINUTES</small>
          <h1>How much time did the line lose?</h1>
          <p>
            Try the example, then adjust a time or rate to see how the cost
            changes. Use fictional data. Ending the trial deletes its records.
            After expiry, records are cleared on the next trial start.
          </p>
          <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a>
        </div>
        <PracticeVideo />
        {error && <p role="alert">{error}</p>}
        <CostPanel me={me} onSummary={ignore} />
      </main>
    </div>
  );
}
