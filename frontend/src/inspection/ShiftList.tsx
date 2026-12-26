import { useEffect, useState } from "react";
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

export default function ShiftList({
  memberId,
  shared = false,
  open,
  locked,
}: {
  memberId: number;
  shared?: boolean;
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
    const shifts = shown.map((r) => ({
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
    }));
    download(
      JSON.stringify(
        { format: "venturo.saved-shifts.v1", page: pages.length + 1, shifts },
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
    </section>
  );
}
