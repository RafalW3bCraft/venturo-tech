import { describe, expect, it } from "vitest";
import {
  computeCost,
  costMinor,
  formatDuration,
  formatMinor,
  fromLocalInput,
  parseRateToMinor,
  type CostInput,
} from "./cost";

const base: CostInput = {
  shiftStart: "2026-12-20T00:00:00Z",
  shiftEnd: "2026-12-20T00:02:00Z",
  intervals: [
    {
      id: "a",
      start: "2026-12-20T00:00:10Z",
      end: "2026-12-20T00:00:40Z",
      status: "confirmed",
      label: "Jam",
    },
    {
      id: "b",
      start: "2026-12-20T00:00:30Z",
      end: "2026-12-20T00:01:10Z",
      status: "confirmed",
      label: "Jam overlap",
    },
  ],
  breaks: [
    {
      id: "br",
      start: "2026-12-20T00:00:50Z",
      end: "2026-12-20T00:01:00Z",
    },
  ],
  rateMinor: 60000,
  currency: "INR",
  basis: "Supervisor estimate for line stoppage",
};

describe("confirmed interruption cost", () => {
  it("matches server rounding at the rate limit and keeps seconds past one hour", () => {
    expect(costMinor(172799, 999999999999)).toBe(2879983333330453);
    expect(formatDuration(3659)).toBe("1h 59s");
    expect(formatDuration(3661)).toBe("1h 1m 1s");
    expect(formatDuration(3600)).toBe("1h");
  });
  it("unions overlapping confirmed intervals and excludes a planned break", () => {
    const result = computeCost(base);
    expect(result.errors).toEqual([]);
    expect(result.confirmedSeconds).toBe(60);
    expect(result.plannedExcludedSeconds).toBe(10);
    expect(result.eligibleSeconds).toBe(50);
    expect(result.estimatedCostMinor).toBe(50000);
    expect(formatMinor(result.estimatedCostMinor, "INR")).toBe("₹500.00");
    expect(formatDuration(result.eligibleSeconds)).toBe("50s");
  });

  it("keeps suspected and dismissed time out of confirmed totals", () => {
    const result = computeCost({
      ...base,
      intervals: [
        ...base.intervals,
        {
          id: "c",
          start: "2026-12-20T00:01:10Z",
          end: "2026-12-20T00:01:50Z",
          status: "suspected",
          label: "Check",
        },
        {
          id: "d",
          start: "2026-12-20T00:00:00Z",
          end: "2026-12-20T00:02:00Z",
          status: "dismissed",
          label: "Dismissed",
        },
      ],
    });
    expect(result.confirmedSeconds).toBe(60);
    expect(result.eligibleSeconds).toBe(50);
    expect(result.suspectedSeconds).toBe(40);
  });

  it("reports unknown cost without a rate and accepts a zero rate", () => {
    expect(
      computeCost({ ...base, rateMinor: null, basis: "" }).estimatedCostMinor,
    ).toBeNull();
    expect(formatMinor(null, "INR", "Unknown")).toBe("Unknown");
    expect(computeCost({ ...base, rateMinor: 0 }).estimatedCostMinor).toBe(0);
    expect(formatMinor(0, "INR")).toBe("₹0.00");
  });

  it("requires a basis when a rate is supplied", () => {
    const result = computeCost({ ...base, basis: "  " });
    expect(result.errors).toContain("Enter a basis for the supplied rate.");
  });

  it("handles overnight shifts and clips intervals to the shift", () => {
    const result = computeCost({
      ...base,
      shiftStart: "2026-12-20T22:00:00+05:30",
      shiftEnd: "2026-12-21T06:00:00+05:30",
      intervals: [
        {
          id: "overnight",
          start: "2026-12-20T21:30:00+05:30",
          end: "2026-12-20T22:05:00+05:30",
          status: "confirmed",
          label: "Straddles start",
        },
      ],
      breaks: [],
    });
    expect(result.errors).toEqual([]);
    expect(result.eligibleSeconds).toBe(300);
  });

  it("rounds minor units half up and validates rate input", () => {
    expect(costMinor(30, 1)).toBe(1);
    expect(costMinor(29, 1)).toBe(0);
    expect(costMinor(50, 60000)).toBe(50000);
    expect(parseRateToMinor("600")).toBe(60000);
    expect(parseRateToMinor("600.5")).toBe(60050);
    expect(parseRateToMinor("600.555")).toBe("invalid");
    expect(parseRateToMinor("-1")).toBe("invalid");
    expect(parseRateToMinor("")).toBeNull();
  });

  it("rejects inverted intervals and naive timestamps", () => {
    const inverted = computeCost({
      ...base,
      intervals: [
        {
          id: "x",
          start: "2026-12-20T00:00:40Z",
          end: "2026-12-20T00:00:10Z",
          status: "confirmed",
          label: "",
        },
      ],
    });
    expect(inverted.errors).toContain(
      "Each interruption must end after it starts.",
    );
    const naive = computeCost({ ...base, shiftStart: "2026-12-20T00:00:00" });
    expect(naive.errors.length).toBeGreaterThan(0);
    expect(fromLocalInput("2026-12-20T00:00")).toMatch(/^2026-12-(19|20)T.*Z$/);
  });
});
