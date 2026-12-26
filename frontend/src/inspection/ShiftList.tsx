import { useEffect, useRef, useState } from "react";
import { formatDuration, formatMinor, type Span, type BreakSpan } from "./cost";
import { download, request } from "./work";

export type SavedRecord = {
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

const pageSize = 5;
type Boundary = { before: string; before_id: string };

function exportFields(r: SavedRecord) {
  return {
    label: r.label,
    revision: r.revision,
    saved_at: r.saved_at,
    shift_start: r.shift_start,
    shift_end: r.shift_end,
    intervals: r.intervals,
    breaks: r.breaks,
    currency: r.currency,
    rate_minor: r.rate_minor,
    basis: r.basis,
    confirmed_seconds: r.confirmed_seconds,
    planned_excluded_seconds: r.planned_excluded_seconds,
    eligible_seconds: r.eligible_seconds,
    suspected_seconds: r.suspected_seconds,
    estimated_cost_minor: r.estimated_cost_minor,
  };
}

function sameVersion(a: SavedRecord, b?: SavedRecord) {
  return (
    a.id === b?.id && a.saved_at === b.saved_at && a.revision === b.revision
  );
}

const batchSize = 25;
const maxShifts = 200;
const tooMany = "Over 200 shifts. Download each page separately.";
const changed = "Saved shifts changed. Try again when editing has stopped.";
const retryExport =
  "Check your connection and try again, or download one page at a time.";

function AllShifts({
  practice,
  memberId,
  locked,
}: {
  memberId: number;
  practice: boolean;
  locked: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [count, setCount] = useState(0);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  async function collect() {
    if (busy || locked) return;
    setBusy(true);
    setFailure("");
    setCount(0);
    const seen = new Set<number>();
    const shifts: ReturnType<typeof exportFields>[] = [];
    let newest: SavedRecord | undefined;
    let expected: SavedRecord | undefined;
    const query = new URLSearchParams({ limit: String(batchSize + 1) });
    try {
      // The extra row has to be first in the next batch, even for timestamp ties.
      for (;;) {
        const batch = await request<SavedRecord[]>(
          "costs/shifts?" + query,
          undefined,
          memberId,
        );
        if (!active.current) return;
        if (
          !batch.length ||
          batch.length > batchSize + 1 ||
          (expected && !sameVersion(expected, batch[0]))
        )
          return setFailure(changed);
        newest ??= batch[0];
        for (const row of batch.slice(0, batchSize)) {
          if (row.read_only || row.shared_by || seen.has(row.id))
            return setFailure(changed);
          seen.add(row.id);
          shifts.push(exportFields(row));
        }
        expected = batch[batchSize];
        if (!expected) break;
        if (shifts.length >= maxShifts) return setFailure(tooMany);
        const last = batch[batchSize - 1];
        query.set("before", last.saved_at);
        query.set("before_id", String(last.id));
      }
      // Saving an older record can move it ahead of a cursor we already passed.
      const [latest] = await request<SavedRecord[]>(
        "costs/shifts?limit=1",
        undefined,
        memberId,
      );
      if (!active.current) return;
      if (!sameVersion(newest, latest)) return setFailure(changed);
      download(
        JSON.stringify({
          format: "venturo.all-saved-shifts.v1",
          practice,
          count: shifts.length,
          shifts,
        }),
        "venturo-all-saved-shifts.json",
        "application/json",
      );
      setCount(shifts.length);
    } catch {
      if (active.current) setFailure(retryExport);
    } finally {
      if (active.current) setBusy(false);
    }
  }
  return (
    <div className="dg-strip">
      <button type="button" disabled={locked || busy} onClick={collect}>
        Download all saved shifts (JSON)
      </button>
      <span>
        Up to {maxShifts} of your own shifts across all pages. Latest saved
        versions only. Keep this file private.
      </span>
      <span role="status">
        {busy
          ? "Collecting saved shifts…"
          : count
            ? "Prepared " + count + " shifts. Check your downloads."
            : ""}
      </span>
      {failure && <span role="alert">No file created. {failure}</span>}
    </div>
  );
}

export default function ShiftList({
  memberId,
  shared = false,
  practice = false,
  open,
  locked,
}: {
  memberId: number;
  shared?: boolean;
  practice?: boolean;
  open: (r: SavedRecord) => void;
  locked: boolean;
}) {
  const [pages, setPages] = useState<Boundary[]>([]);
  const [rows, setRows] = useState<SavedRecord[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const title = shared ? "Shared with you" : "Saved shift records";
  useEffect(() => {
    let active = true;
    const query = new URLSearchParams({
      limit: String(pageSize + 1),
      ...pages.at(-1),
    });
    const path = shared ? "costs/shifts/shared" : "costs/shifts";
    request<SavedRecord[]>(path + "?" + query, undefined, memberId)
      .then((data) => {
        if (active) setRows(data);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [memberId, shared, pages, retry]);

  function navigate(next: Boundary[]) {
    setRows(null);
    setFailed(false);
    setPages(next);
  }
  const shown = rows?.slice(0, pageSize) ?? [];
  function older() {
    const last = shown.at(-1);
    if (!last) return;
    // Preserve PostgreSQL microseconds. A JS Date loses precision here.
    navigate([...pages, { before: last.saved_at, before_id: String(last.id) }]);
  }
  function exportPage() {
    if (shared || !shown.length || shown.some((r) => r.read_only)) return;
    const shifts = shown.map(exportFields);
    download(
      JSON.stringify(
        {
          format: "venturo.saved-shifts.v1",
          practice,
          page: pages.length + 1,
          shifts,
        },
        null,
        2,
      ),
      "venturo-saved-shifts-page-" + (pages.length + 1) + ".json",
      "application/json",
    );
  }
  return (
    <section aria-label={title}>
      <div className="dg-strip">
        <strong>{title}</strong>
        <span>
          {shared
            ? "Read-only shifts shared with you."
            : "Your records, most recently updated first."}
        </span>
      </div>
      {failed ? (
        <p role="alert">
          {shared
            ? "Shared records unavailable."
            : "Saved shift records unavailable."}{" "}
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              setRetry((n) => n + 1);
            }}
          >
            Retry
          </button>
        </p>
      ) : !rows ? (
        <p>Loading shifts…</p>
      ) : !shown.length ? (
        <p>
          {pages.length
            ? "No older records on this page."
            : shared
              ? "No shift records shared with you."
              : "No saved shift records yet."}
        </p>
      ) : (
        <ul className="dg-cost-records">
          {shown.map((record) => (
            <li key={record.id}>
              <span>
                {record.label || "Unnamed shift"} ·{" "}
                {shared
                  ? "shared by " + (record.shared_by || "owner")
                  : new Date(record.shift_start).toLocaleString()}{" "}
                · revision {record.revision} ·{" "}
                {formatDuration(record.eligible_seconds)} ·{" "}
                {record.estimated_cost_minor === null
                  ? "cost unknown"
                  : formatMinor(record.estimated_cost_minor, record.currency)}
              </span>
              <button
                type="button"
                disabled={locked}
                onClick={() => open(record)}
              >
                {shared ? "Open shared record" : "Open"}
              </button>
            </li>
          ))}
        </ul>
      )}
      {(pages.length > 0 || (rows && rows.length > pageSize)) && (
        <div className="dg-strip">
          {pages.length > 0 && (
            <button type="button" onClick={() => navigate(pages.slice(0, -1))}>
              Newer shifts
            </button>
          )}
          <span aria-live="polite">Page {pages.length + 1}</span>
          {rows && rows.length > pageSize && (
            <button type="button" onClick={older}>
              Older shifts
            </button>
          )}
        </div>
      )}
      {!shared && shown.length > 0 && (
        <div className="dg-strip">
          <button type="button" onClick={exportPage} disabled={locked}>
            Download saved shifts (JSON)
          </button>
          <span>
            Only the{" "}
            {shown.length === 1
              ? "saved record"
              : shown.length + " saved records"}{" "}
            on this page. Excludes unsaved edits and past revisions. Keep this
            file private.
          </span>
        </div>
      )}
      {!shared &&
        rows &&
        shown.length > 0 &&
        (pages.length > 0 || rows.length > pageSize) && (
          <AllShifts
            practice={practice}
            key={memberId}
            memberId={memberId}
            locked={locked}
          />
        )}
    </section>
  );
}
