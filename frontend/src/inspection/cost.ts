export type IntervalStatus = "confirmed" | "suspected" | "dismissed";
export type Span = {
  id: string;
  start: string;
  end: string;
  status: IntervalStatus;
  label: string;
};
export type BreakSpan = { id: string; start: string; end: string };
export type CostInput = {
  shiftStart: string;
  shiftEnd: string;
  intervals: Span[];
  breaks: BreakSpan[];
  rateMinor: number | null;
  currency: string;
  basis: string;
};
export type CostResult = {
  errors: string[];
  confirmedSeconds: number;
  plannedExcludedSeconds: number;
  eligibleSeconds: number;
  suspectedSeconds: number;
  estimatedCostMinor: number | null;
};
const MAX_SPAN_SECONDS = 48 * 3600;
const zone = /(?:Z|[+-]\d{2}:\d{2})$/i;
export function parseStamp(value: string): number | null {
  const text = value.trim();
  if (!zone.test(text)) return null;
  const ms = Date.parse(text);
  if (!Number.isFinite(ms) || ms % 1000 !== 0) return null;
  return ms / 1000;
}
function merge(spans: [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  for (const [start, end] of [...spans].sort((a, b) => a[0] - b[0])) {
    if (out.length && start <= out[out.length - 1][1])
      out[out.length - 1][1] = Math.max(out[out.length - 1][1], end);
    else out.push([start, end]);
  }
  return out;
}
function subtract(
  spans: [number, number][],
  cuts: [number, number][],
): [number, number][] {
  let out = spans;
  for (const [cutStart, cutEnd] of cuts) {
    const next: [number, number][] = [];
    for (const [start, end] of out) {
      if (cutEnd <= start || cutStart >= end) {
        next.push([start, end]);
        continue;
      }
      if (cutStart > start) next.push([start, cutStart]);
      if (cutEnd < end) next.push([cutEnd, end]);
    }
    out = next;
  }
  return out;
}
function clip(
  spans: [number, number][],
  start: number,
  end: number,
): [number, number][] {
  return merge(
    spans
      .map(([s, e]): [number, number] => [Math.max(start, s), Math.min(end, e)])
      .filter(([s, e]) => e > s),
  );
}
function total(spans: [number, number][]) {
  return spans.reduce((sum, [start, end]) => sum + end - start, 0);
}
// Round half up in integer minor units: eligible_seconds * rate_minor / 60.
export function costMinor(
  eligibleSeconds: number,
  rateMinor: number | null,
): number | null {
  if (rateMinor === null) return null;
  // Keep the remainder exact even for a 48-hour shift at the maximum rate.
  return Number((BigInt(eligibleSeconds) * BigInt(rateMinor) + 30n) / 60n);
}
export function computeCost(input: CostInput): CostResult {
  const errors: string[] = [];
  const shiftStart = parseStamp(input.shiftStart);
  const shiftEnd = parseStamp(input.shiftEnd);
  if (shiftStart === null || shiftEnd === null)
    errors.push("Use timezone-aware shift times with whole seconds.");
  else if (shiftEnd <= shiftStart)
    errors.push("The shift must end after it starts.");
  else if (shiftEnd - shiftStart > MAX_SPAN_SECONDS)
    errors.push("Keep each shift record within 48 hours.");
  if (input.rateMinor !== null) {
    if (
      !Number.isSafeInteger(input.rateMinor) ||
      input.rateMinor < 0 ||
      input.rateMinor > 10 ** 12
    )
      errors.push("Enter a non-negative rate with at most two decimals.");
    if (!input.basis.trim())
      errors.push("Enter a basis for the supplied rate.");
  }
  if (!/^[A-Z]{3}$/.test(input.currency))
    errors.push("Choose a three-letter currency code.");
  const confirmed: [number, number][] = [];
  const suspected: [number, number][] = [];
  for (const item of input.intervals) {
    const start = parseStamp(item.start);
    const end = parseStamp(item.end);
    if (start === null || end === null) {
      errors.push(
        "Each interruption needs timezone-aware start and end times.",
      );
      continue;
    }
    if (end <= start) {
      errors.push("Each interruption must end after it starts.");
      continue;
    }
    if (item.status === "confirmed") confirmed.push([start, end]);
    else if (item.status === "suspected") suspected.push([start, end]);
  }
  const breaks: [number, number][] = [];
  for (const item of input.breaks) {
    const start = parseStamp(item.start);
    const end = parseStamp(item.end);
    if (start === null || end === null) {
      errors.push(
        "Each planned break needs timezone-aware start and end times.",
      );
      continue;
    }
    if (end <= start) {
      errors.push("Each planned break must end after it starts.");
      continue;
    }
    breaks.push([start, end]);
  }
  if (errors.length || shiftStart === null || shiftEnd === null)
    return {
      errors,
      confirmedSeconds: 0,
      plannedExcludedSeconds: 0,
      eligibleSeconds: 0,
      suspectedSeconds: 0,
      estimatedCostMinor: null,
    };
  const union = clip(confirmed, shiftStart, shiftEnd);
  const planned = clip(breaks, shiftStart, shiftEnd);
  const eligible = subtract(union, planned);
  const confirmedSeconds = total(union);
  const eligibleSeconds = total(eligible);
  return {
    errors,
    confirmedSeconds,
    plannedExcludedSeconds: confirmedSeconds - eligibleSeconds,
    eligibleSeconds,
    suspectedSeconds: total(clip(suspected, shiftStart, shiftEnd)),
    estimatedCostMinor: costMinor(eligibleSeconds, input.rateMinor),
  };
}
export function parseRateToMinor(text: string): number | null | "invalid" {
  const value = text.trim();
  if (!value) return null;
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(value)) return "invalid";
  const [whole, fraction = ""] = value.split(".");
  const minor = Number(whole) * 100 + Number((fraction + "00").slice(0, 2));
  if (!Number.isSafeInteger(minor) || minor > 10 ** 12) return "invalid";
  return minor;
}
const symbols: Record<string, string> = { INR: "₹", USD: "$", EUR: "€" };
function grouped(whole: number, currency: string) {
  const text = String(whole);
  if (currency !== "INR") return text.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  if (text.length <= 3) return text;
  const last = text.slice(-3),
    rest = text.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return rest + "," + last;
}
export function formatMinor(
  minor: number | null,
  currency: string,
  unknown = "Unknown",
): string {
  if (minor === null) return unknown;
  const symbol = symbols[currency] ?? currency + " ";
  return (
    symbol +
    grouped(Math.floor(minor / 100), currency) +
    "." +
    String(minor % 100).padStart(2, "0")
  );
}
export function formatDuration(seconds: number) {
  if (seconds < 60) return seconds + "s";
  const minutes = Math.floor(seconds / 60),
    rest = seconds % 60;
  if (minutes < 60) return rest ? minutes + "m " + rest + "s" : minutes + "m";
  const hours = Math.floor(minutes / 60),
    mins = minutes % 60;
  return [hours + "h", mins && mins + "m", rest && rest + "s"]
    .filter(Boolean)
    .join(" ");
}
export function toLocalInput(iso: string) {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    date.getFullYear() +
    "-" +
    pad(date.getMonth() + 1) +
    "-" +
    pad(date.getDate()) +
    "T" +
    pad(date.getHours()) +
    ":" +
    pad(date.getMinutes()) +
    ":" +
    pad(date.getSeconds())
  );
}
export function fromLocalInput(value: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}
