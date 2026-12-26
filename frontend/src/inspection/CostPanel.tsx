import Handover from "./Handover";
import { useEffect, useMemo, useState } from "react";
import {
  computeCost,
  formatDuration,
  formatMinor,
  fromLocalInput,
  parseRateToMinor,
  toLocalInput,
  type BreakSpan,
  type IntervalStatus,
  type Span,
} from "./cost";
import { request, type Member } from "./work";

type Row = {
  id: string;
  start: string;
  end: string;
  status: IntervalStatus;
  label: string;
};
type BreakRow = { id: string; start: string; end: string };
type SavedRecord = {
  id: number;
  shift_key: string;
  label: string;
  shift_start: string;
  shift_end: string;
  intervals: Span[];
  breaks: BreakSpan[];
  rate_minor: number | null;
  currency: string;
  basis: string;
  confirmed_seconds: number;
  planned_excluded_seconds: number;
  eligible_seconds: number;
  suspected_seconds: number;
  estimated_cost_minor: number | null;
  revision: number;
  saved_at: string;
  read_only?: boolean;
  shared_by?: string;
};
type Share = { recipient_uid: number; email: string; created: string };
// Compare only editable values. PostgreSQL can reorder JSON object keys.
type ShiftFields = Pick<
  SavedRecord,
  | "label"
  | "shift_start"
  | "shift_end"
  | "intervals"
  | "breaks"
  | "rate_minor"
  | "currency"
  | "basis"
>;
function signature(fields: ShiftFields) {
  return JSON.stringify([
    fields.label,
    fields.shift_start,
    fields.shift_end,
    fields.rate_minor,
    fields.currency,
    fields.basis,
    fields.intervals.map((r) => [r.id, r.start, r.end, r.status, r.label]),
    fields.breaks.map((r) => [r.id, r.start, r.end]),
  ]);
}
function isRevisionConflict(e: unknown) {
  return (
    e instanceof Error && "conflict" in e && e.conflict === "shift-revision"
  );
}
function initialShift() {
  const end = new Date();
  end.setSeconds(0, 0);
  const start = new Date(end.getTime() - 8 * 3600 * 1000);
  return {
    start: toLocalInput(start.toISOString()),
    end: toLocalInput(end.toISOString()),
  };
}
function newKey() {
  return crypto.randomUUID();
}
export default function CostPanel({
  me,
  onSummary,
}: {
  me: Member;
  onSummary: (text: string) => void;
}) {
  const shift = useMemo(initialShift, []);
  const [label, setLabel] = useState("");
  const [shiftStart, setShiftStart] = useState(shift.start);
  const [shiftEnd, setShiftEnd] = useState(shift.end);
  const [rows, setRows] = useState<Row[]>([]);
  const [breaks, setBreaks] = useState<BreakRow[]>([]);
  const [rateText, setRateText] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [basis, setBasis] = useState("");
  const [shiftKey, setShiftKey] = useState<string>(newKey);
  const [savedFields, setSavedFields] = useState("");
  const [revision, setRevision] = useState(0);
  const [handoverSession, setHandoverSession] = useState(0);
  const [conflict, setConflict] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [records, setRecords] = useState<SavedRecord[]>([]);
  const [listError, setListError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [currentId, setCurrentId] = useState<number | null>(null);
  const [readOnly, setReadOnly] = useState(false);
  const [sharedBy, setSharedBy] = useState("");
  const [shares, setShares] = useState<Share[]>([]);
  const [shareEmail, setShareEmail] = useState("");
  const [shareBusy, setShareBusy] = useState(false);
  const [shareMessage, setShareMessage] = useState("");
  const [shareError, setShareError] = useState("");
  const [sharesError, setSharesError] = useState("");
  const [sharedRecords, setSharedRecords] = useState<SavedRecord[]>([]);
  const [sharedError, setSharedError] = useState("");
  const [refreshShared, setRefreshShared] = useState(0);
  const parsedRate = parseRateToMinor(rateText);
  const rateMinor = parsedRate === "invalid" ? null : parsedRate;
  const draft = useMemo<ShiftFields>(
    () => ({
      label: label.trim(),
      shift_start: fromLocalInput(shiftStart),
      shift_end: fromLocalInput(shiftEnd),
      intervals: rows.map((row) => ({
        ...row,
        start: fromLocalInput(row.start),
        end: fromLocalInput(row.end),
      })),
      breaks: breaks.map((row) => ({
        ...row,
        start: fromLocalInput(row.start),
        end: fromLocalInput(row.end),
      })),
      rate_minor: rateMinor,
      currency,
      basis: basis.trim(),
    }),
    [label, shiftStart, shiftEnd, rows, breaks, rateMinor, currency, basis],
  );
  const result = useMemo(
    () =>
      computeCost({
        shiftStart: draft.shift_start,
        shiftEnd: draft.shift_end,
        intervals: draft.intervals,
        breaks: draft.breaks,
        rateMinor: draft.rate_minor,
        currency: draft.currency,
        basis: draft.basis,
      }),
    [draft],
  );
  const dirty =
    currentId !== null &&
    !readOnly &&
    (parsedRate === "invalid" || signature(draft) !== savedFields);
  const errors = [...result.errors];
  if (parsedRate === "invalid")
    errors.unshift("Enter a non-negative rate with at most two decimals.");
  const unknown = "Unknown — enter a rate and basis";
  const costText =
    result.estimatedCostMinor === null
      ? unknown
      : formatMinor(result.estimatedCostMinor, currency);
  useEffect(() => {
    const lines = [
      "Confirmed interruption & direct cost",
      "Shift · " + (label.trim() || "Unnamed shift"),
      "Window · " +
        (fromLocalInput(shiftStart) || "unset") +
        " to " +
        (fromLocalInput(shiftEnd) || "unset"),
      "Confirmed interval union · " +
        formatDuration(result.confirmedSeconds) +
        " (" +
        result.confirmedSeconds +
        "s)",
      "Planned breaks excluded · " +
        formatDuration(result.plannedExcludedSeconds) +
        " (" +
        result.plannedExcludedSeconds +
        "s)",
      "Eligible confirmed unplanned time · " +
        formatDuration(result.eligibleSeconds) +
        " (" +
        result.eligibleSeconds +
        "s)",
      "Suspected, not counted · " +
        formatDuration(result.suspectedSeconds) +
        " (" +
        result.suspectedSeconds +
        "s)",
      "Rate · " +
        (rateMinor === null
          ? "Not supplied"
          : formatMinor(rateMinor, currency) + " per minute") +
        (basis.trim() ? " · Basis: " + basis.trim() : ""),
      "Estimated direct cost · " + costText,
      errors.length
        ? "Incomplete · " + errors.join(" ")
        : "Direct cost only. Pending, suspected and planned time are separate; opportunity cost and projected savings are not included.",
    ];
    onSummary(lines.join("\n"));
  }, [
    label,
    shiftStart,
    shiftEnd,
    result,
    rateMinor,
    currency,
    basis,
    costText,
    errors.join(" "),
    onSummary,
  ]);
  useEffect(() => {
    let live = true;
    setListError("");
    request<SavedRecord[]>("costs/shifts", undefined, me.id)
      .then((data) => {
        if (live) setRecords(data);
      })
      .catch(() => {
        if (live) setListError("Saved shift records unavailable.");
      });
    return () => {
      live = false;
    };
  }, [me.id, refresh]);
  useEffect(() => {
    let live = true;
    if (me.trial) return;
    setSharedError("");
    request<SavedRecord[]>("costs/shifts/shared", undefined, me.id)
      .then((data) => {
        if (live) setSharedRecords(data);
      })
      .catch(() => {
        if (live) setSharedError("Shared records unavailable.");
      });
    return () => {
      live = false;
    };
  }, [me.id, refreshShared]);
  useEffect(() => {
    if (me.trial || currentId === null || readOnly) {
      setShares([]);
      return;
    }
    let live = true;
    setSharesError("");
    request<Share[]>("costs/shifts/" + currentId + "/shares", undefined, me.id)
      .then((data) => {
        if (live) setShares(data);
      })
      .catch(() => {
        if (live) {
          setShares([]);
          setSharesError("Sharing details unavailable. Refresh to check.");
        }
      });
    return () => {
      live = false;
    };
  }, [me.id, currentId, readOnly, refresh]);
  async function shareRecord() {
    if (
      currentId === null ||
      dirty ||
      conflict ||
      busy ||
      shareBusy ||
      !shareEmail.trim()
    )
      return;
    setShareBusy(true);
    setShareMessage("");
    setShareError("");
    try {
      const shared = await request<{ ok: boolean; email: string }>(
        "costs/shifts/" + currentId + "/share",
        { email: shareEmail.trim(), expected_revision: revision },
        me.id,
      );
      setShareEmail("");
      setShareMessage("Shared with " + shared.email + " (read-only).");
      try {
        setShares(
          await request<Share[]>(
            "costs/shifts/" + currentId + "/shares",
            undefined,
            me.id,
          ),
        );
      } catch {
        setSharesError("Sharing details unavailable. Refresh to check.");
      }
    } catch (e) {
      if (isRevisionConflict(e)) {
        setConflict(true);
        setRefresh((n) => n + 1);
      }
      setShareError(
        e instanceof Error ? e.message : "Shift record could not be shared.",
      );
    } finally {
      setShareBusy(false);
    }
  }
  async function revokeShare(recipient: number, email: string) {
    if (currentId === null || shareBusy) return;
    setShareBusy(true);
    setShareMessage("");
    setShareError("");
    try {
      await request(
        "costs/shifts/" + currentId + "/shares/" + recipient + "/remove",
        {},
        me.id,
      );
      setShareMessage("Revoked access for " + email + ".");
      try {
        setShares(
          await request<Share[]>(
            "costs/shifts/" + currentId + "/shares",
            undefined,
            me.id,
          ),
        );
      } catch {
        setSharesError("Sharing details unavailable. Refresh to check.");
      }
    } catch (e) {
      setShareError(
        e instanceof Error ? e.message : "Share could not be revoked.",
      );
    } finally {
      setShareBusy(false);
    }
  }
  function example() {
    const day = new Date();
    day.setHours(10, 0, 0, 0);
    const at = (seconds: number) =>
      toLocalInput(new Date(day.getTime() + seconds * 1000).toISOString());
    setLabel("Practice · Packaging line");
    setShiftStart(at(0));
    setShiftEnd(at(120));
    setRows(
      [
        [10, 40],
        [30, 70],
        [70, 110],
      ].map(([start, end], i) => ({
        id: newKey(),
        start: at(start),
        end: at(end),
        status: i === 2 ? "suspected" : "confirmed",
        label: [
          "Feed interruption",
          "Overlapping observation",
          "Awaiting review",
        ][i],
      })),
    );
    setBreaks([{ id: newKey(), start: at(50), end: at(60) }]);
    setRateText("600");
    setCurrency("INR");
    setBasis("Illustrative rate for practice only");
    setMessage(
      "Example loaded. Two overlapping reports cover 60 seconds. A 10-second planned break leaves 50 seconds of unplanned time.",
    );
  }
  function addRow() {
    setRows((old) => [
      ...old,
      {
        id: crypto.randomUUID(),
        start: shiftStart,
        end: shiftStart,
        status: "confirmed",
        label: "",
      },
    ]);
  }
  function addBreak() {
    setBreaks((old) => [
      ...old,
      {
        id: crypto.randomUUID(),
        start: shiftStart,
        end: shiftStart,
      },
    ]);
  }
  function reset() {
    const next = initialShift();
    setLabel("");
    setShiftStart(next.start);
    setShiftEnd(next.end);
    setRows([]);
    setBreaks([]);
    setRateText("");
    setCurrency("INR");
    setBasis("");
    setHandoverSession((n) => n + 1);
    detachDraft();
  }
  function detachDraft() {
    setSavedFields("");
    setRevision(0);
    setConflict(false);
    setShiftKey(newKey());
    setMessage("");
    setError("");
    setCurrentId(null);
    setReadOnly(false);
    setSharedBy("");
    setShares([]);
    setShareEmail("");
    setShareMessage("");
    setShareError("");
  }
  function open(record: SavedRecord) {
    setLabel(record.label);
    setShiftStart(toLocalInput(record.shift_start));
    setShiftEnd(toLocalInput(record.shift_end));
    setRows(
      record.intervals.map((item) => ({
        ...item,
        start: toLocalInput(item.start),
        end: toLocalInput(item.end),
      })),
    );
    setBreaks(
      record.breaks.map((item) => ({
        ...item,
        start: toLocalInput(item.start),
        end: toLocalInput(item.end),
      })),
    );
    setRateText(
      record.rate_minor === null
        ? ""
        : (record.rate_minor / 100).toFixed(2).replace(/\.00$/, ""),
    );
    setCurrency(record.currency);
    setBasis(record.basis);
    setHandoverSession((n) => n + 1);
    setShiftKey(record.shift_key);
    setSavedFields(signature(record));
    setRevision(record.revision);
    setConflict(false);
    setShareEmail("");
    setCurrentId(record.id);
    setReadOnly(Boolean(record.read_only));
    setSharedBy(record.shared_by || "");
    setShareMessage("");
    setShareError("");
    setShares([]);
    setMessage(
      record.read_only
        ? "Opened shared revision " + record.revision + " (read-only)."
        : "Opened revision " + record.revision + " for review.",
    );
    setError("");
  }
  async function save() {
    if (errors.length || busy) {
      setError(errors[0] || "");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const saved = await request<SavedRecord>(
        "costs/shifts",
        {
          shift_key: shiftKey,
          expected_revision: revision,
          ...draft,
        },
        me.id,
      );
      setSavedFields(signature(saved));
      setRevision(saved.revision);
      setConflict(false);
      setCurrentId(saved.id);
      setReadOnly(false);
      setSharedBy("");
      setMessage(
        "Saved revision " +
          saved.revision +
          " · " +
          formatDuration(saved.eligible_seconds) +
          " eligible · " +
          (saved.estimated_cost_minor === null
            ? "cost unknown"
            : formatMinor(saved.estimated_cost_minor, saved.currency)),
      );
      setRefresh((n) => n + 1);
    } catch (e) {
      if (isRevisionConflict(e)) {
        setConflict(true);
        setRefresh((n) => n + 1);
      }
      setError(
        e instanceof Error ? e.message : "Shift record could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="dg-audit dg-cost" id="impact">
      <div className="dg-strip">
        <h2>Confirmed interruption &amp; impact</h2>
        <button type="button" onClick={reset} disabled={busy || shareBusy}>
          New shift record
        </button>
      </div>
      <p>
        Only operator-confirmed intervals inside the shift count. Planned breaks
        are excluded, suspected time stays separate, and direct cost uses your
        rate, currency and basis. Nothing is inferred from motion alone.
      </p>
      {me.trial &&
        !currentId &&
        !rows.length &&
        !breaks.length &&
        !label &&
        !rateText &&
        !basis && (
          <button type="button" onClick={example} disabled={busy || shareBusy}>
            Load an example shift
          </button>
        )}
      {readOnly && (
        <p role="status" className="dg-cost-readonly">
          Shared by {sharedBy || "another account"} · read-only. Only the owner
          can edit or revoke sharing.
        </p>
      )}
      <fieldset
        className="dg-cost-form"
        disabled={readOnly || busy || shareBusy}
      >
        <div className="dg-cost-grid">
          <label>
            Shift name
            <input
              value={label}
              maxLength={80}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Line 2 · Shift A"
            />
          </label>
          <label>
            Shift start
            <input
              type="datetime-local"
              step="1"
              value={shiftStart}
              onChange={(e) => setShiftStart(e.target.value)}
            />
          </label>
          <label>
            Shift end
            <input
              type="datetime-local"
              step="1"
              value={shiftEnd}
              onChange={(e) => setShiftEnd(e.target.value)}
            />
          </label>
        </div>
        <fieldset>
          <legend>Interruptions</legend>
          {rows.length === 0 && (
            <p>
              No interruptions recorded. Add confirmed, suspected or dismissed
              time.
            </p>
          )}
          {rows.map((row, index) => (
            <div className="dg-cost-row" key={row.id}>
              <label>
                Interruption {index + 1} start
                <input
                  type="datetime-local"
                  step="1"
                  value={row.start}
                  onChange={(e) =>
                    setRows((old) =>
                      old.map((item) =>
                        item.id === row.id
                          ? { ...item, start: e.target.value }
                          : item,
                      ),
                    )
                  }
                />
              </label>
              <label>
                Interruption {index + 1} end
                <input
                  type="datetime-local"
                  step="1"
                  value={row.end}
                  onChange={(e) =>
                    setRows((old) =>
                      old.map((item) =>
                        item.id === row.id
                          ? { ...item, end: e.target.value }
                          : item,
                      ),
                    )
                  }
                />
              </label>
              <label>
                Interruption {index + 1} status
                <select
                  value={row.status}
                  onChange={(e) =>
                    setRows((old) =>
                      old.map((item) =>
                        item.id === row.id
                          ? {
                              ...item,
                              status: e.target.value as IntervalStatus,
                            }
                          : item,
                      ),
                    )
                  }
                >
                  <option value="confirmed">Confirmed</option>
                  <option value="suspected">Suspected</option>
                  <option value="dismissed">Dismissed</option>
                </select>
              </label>
              <label>
                Interruption {index + 1} label
                <input
                  value={row.label}
                  maxLength={120}
                  onChange={(e) =>
                    setRows((old) =>
                      old.map((item) =>
                        item.id === row.id
                          ? { ...item, label: e.target.value }
                          : item,
                      ),
                    )
                  }
                  placeholder="Filler jam"
                />
              </label>
              <button
                type="button"
                aria-label={"Remove interruption " + (index + 1)}
                onClick={() =>
                  setRows((old) => old.filter((item) => item.id !== row.id))
                }
              >
                Remove
              </button>
            </div>
          ))}
          <button type="button" onClick={addRow}>
            Add interruption
          </button>
        </fieldset>
        <fieldset>
          <legend>Planned breaks</legend>
          {breaks.length === 0 && (
            <p>No planned breaks. Add them to exclude planned downtime.</p>
          )}
          {breaks.map((row, index) => (
            <div className="dg-cost-row" key={row.id}>
              <label>
                Planned break {index + 1} start
                <input
                  type="datetime-local"
                  step="1"
                  value={row.start}
                  onChange={(e) =>
                    setBreaks((old) =>
                      old.map((item) =>
                        item.id === row.id
                          ? { ...item, start: e.target.value }
                          : item,
                      ),
                    )
                  }
                />
              </label>
              <label>
                Planned break {index + 1} end
                <input
                  type="datetime-local"
                  step="1"
                  value={row.end}
                  onChange={(e) =>
                    setBreaks((old) =>
                      old.map((item) =>
                        item.id === row.id
                          ? { ...item, end: e.target.value }
                          : item,
                      ),
                    )
                  }
                />
              </label>
              <button
                type="button"
                aria-label={"Remove break " + (index + 1)}
                onClick={() =>
                  setBreaks((old) => old.filter((item) => item.id !== row.id))
                }
              >
                Remove
              </button>
            </div>
          ))}
          <button type="button" onClick={addBreak}>
            Add planned break
          </button>
        </fieldset>
        <div className="dg-cost-grid">
          <label>
            Cost rate per minute
            <input
              inputMode="decimal"
              value={rateText}
              onChange={(e) => setRateText(e.target.value)}
              placeholder="600 (leave blank if unknown)"
            />
          </label>
          <label>
            Currency
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
            </select>
          </label>
          <label>
            Rate basis
            <input
              value={basis}
              maxLength={300}
              onChange={(e) => setBasis(e.target.value)}
              placeholder="Site estimate supplied by supervisor"
            />
          </label>
        </div>
      </fieldset>
      <dl className="dg-cost-result">
        <div>
          <dt>Confirmed interval union</dt>
          <dd>
            {formatDuration(result.confirmedSeconds)} ({result.confirmedSeconds}
            s)
          </dd>
        </div>
        <div>
          <dt>Planned breaks excluded</dt>
          <dd>
            {formatDuration(result.plannedExcludedSeconds)} (
            {result.plannedExcludedSeconds}s)
          </dd>
        </div>
        <div>
          <dt>Eligible confirmed time</dt>
          <dd>
            {formatDuration(result.eligibleSeconds)} ({result.eligibleSeconds}s)
          </dd>
        </div>
        <div>
          <dt>Suspected, not counted</dt>
          <dd>
            {formatDuration(result.suspectedSeconds)} ({result.suspectedSeconds}
            s)
          </dd>
        </div>
        <div aria-live="polite">
          <dt>Estimated direct cost</dt>
          <dd>{costText}</dd>
        </div>
      </dl>
      {!errors.length && (
        <Handover
          key={handoverSession}
          me={me}
          result={result}
          cost={costText}
          windowText={
            shiftStart.replace("T", " ") +
            " – " +
            shiftEnd.replace("T", " ") +
            " (" +
            Intl.DateTimeFormat().resolvedOptions().timeZone +
            ")"
          }
        />
      )}
      {errors.length > 0 && (
        <ul role="alert" className="dg-cost-errors">
          {Array.from(new Set(errors)).map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      <div className="dg-strip">
        <button
          type="button"
          onClick={save}
          disabled={
            busy || shareBusy || conflict || errors.length > 0 || readOnly
          }
        >
          {busy ? "Saving…" : "Save shift record"}
        </button>
        <span>
          Revisions are kept. Saving unchanged data does not add a revision.
        </span>
      </div>
      {dirty && !conflict && !busy ? (
        <p role="status">
          Unsaved changes since revision {revision}. Save to update this shift.
        </p>
      ) : (
        !conflict && message && <p role="status">{message}</p>
      )}
      {error && <p role="alert">{error}</p>}
      {conflict && (
        <div className="dg-strip">
          <span>
            Keep your edits as a separate, unshared shift and save it, or open
            the latest saved record below to replace your draft.
          </span>
          <button type="button" onClick={detachDraft}>
            Keep draft as a new shift
          </button>
        </div>
      )}
      <div className="dg-strip">
        <strong>Saved shift records</strong>
        <span>Only your own records are listed.</span>
      </div>
      {listError ? (
        <p role="alert">
          {listError}{" "}
          <button type="button" onClick={() => setRefresh((n) => n + 1)}>
            Retry
          </button>
        </p>
      ) : records.length === 0 ? (
        <p>No saved shift records yet.</p>
      ) : (
        <ul className="dg-cost-records">
          {records.slice(0, 5).map((record) => (
            <li key={record.id}>
              <span>
                {record.label || "Unnamed shift"} ·{" "}
                {new Date(record.shift_start).toLocaleString()} · revision{" "}
                {record.revision} · {formatDuration(record.eligible_seconds)} ·{" "}
                {record.estimated_cost_minor === null
                  ? "cost unknown"
                  : formatMinor(record.estimated_cost_minor, record.currency)}
              </span>
              <button
                type="button"
                disabled={busy || shareBusy}
                onClick={() => open(record)}
              >
                Open
              </button>
            </li>
          ))}
        </ul>
      )}
      {!me.trial && (
        <>
          <div className="dg-strip">
            <strong>Shared with you</strong>
            <span>Read-only records another account shared for handover.</span>
          </div>
          {sharedError ? (
            <p role="alert">
              {sharedError}{" "}
              <button
                type="button"
                onClick={() => setRefreshShared((n) => n + 1)}
              >
                Retry
              </button>
            </p>
          ) : sharedRecords.length === 0 ? (
            <p>No shift records shared with you.</p>
          ) : (
            <ul className="dg-cost-records">
              {sharedRecords.slice(0, 5).map((record) => (
                <li key={record.id}>
                  <span>
                    {record.label || "Unnamed shift"} · shared by{" "}
                    {record.shared_by || "owner"} · revision {record.revision} ·{" "}
                    {formatDuration(record.eligible_seconds)} ·{" "}
                    {record.estimated_cost_minor === null
                      ? "cost unknown"
                      : formatMinor(
                          record.estimated_cost_minor,
                          record.currency,
                        )}
                  </span>
                  <button
                    type="button"
                    disabled={busy || shareBusy}
                    onClick={() => open(record)}
                  >
                    Open shared record
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="dg-strip">
            <strong>Handover sharing</strong>
            <span>Recipients can view and export, never edit or reshare.</span>
          </div>
          {readOnly ? (
            <p>
              This is a read-only shared record. The owner controls sharing.
            </p>
          ) : currentId === null ? (
            <p>Save or open one of your shift records to share it.</p>
          ) : (
            <>
              <p>
                {dirty ? "Save your changes before sharing. " : ""}
                Recipients can read this record and its future updates until you
                revoke access.
              </p>
              <div className="dg-cost-grid">
                <label>
                  Share with account email
                  <input
                    type="email"
                    value={shareEmail}
                    onChange={(e) => setShareEmail(e.target.value)}
                    placeholder="reviewer@example.invalid"
                  />
                </label>
                <button
                  type="button"
                  onClick={shareRecord}
                  disabled={
                    busy || dirty || shareBusy || conflict || !shareEmail.trim()
                  }
                >
                  {shareBusy ? "Sharing…" : "Share record"}
                </button>
              </div>
              {shares.length === 0 ? (
                <p>Not shared with another account yet.</p>
              ) : (
                <ul className="dg-cost-records">
                  {shares.map((share) => (
                    <li key={share.recipient_uid}>
                      <span>{share.email}</span>
                      <button
                        type="button"
                        aria-label={"Revoke share for " + share.email}
                        disabled={busy || shareBusy}
                        onClick={() =>
                          revokeShare(share.recipient_uid, share.email)
                        }
                      >
                        Revoke
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {shareMessage && <p role="status">{shareMessage}</p>}
              {shareError && <p role="alert">{shareError}</p>}
              {sharesError && <p role="alert">{sharesError}</p>}
            </>
          )}
        </>
      )}
    </section>
  );
}
