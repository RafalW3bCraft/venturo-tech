import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import Handover from "./Handover";
import { request } from "./work";
vi.mock("./work", () => ({ request: vi.fn(), download: vi.fn() }));
const properties = {
  me: {
    id: 10,
    email: "operator@example.invalid",
    role: "viewer" as const,
    alerts: false,
    verified: false,
    mail: false,
    voice: false,
    nim: false,
  },
  result: {
    confirmedSeconds: 60,
    plannedExcludedSeconds: 10,
    eligibleSeconds: 50,
    suspectedSeconds: 40,
    estimatedCostMinor: 50000,
    errors: [],
  },
  cost: "₹500.00",
  windowText: "10:00 to 10:02",
};
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it("keeps confirmed totals local when translation is unavailable", () => {
  render(<Handover {...properties} />);
  fireEvent.click(screen.getByText("Shift handover in Hindi or Tamil"));
  expect(screen.getByText(/50 सेकंड/)).toBeVisible();
  fireEvent.change(screen.getByLabelText("Handover language"), {
    target: { value: "ta-IN" },
  });
  expect(screen.getByText(/50 விநாடிகள்/)).toBeVisible();
  expect(screen.getByText(/₹500.00/)).toBeVisible();
  expect(request).not.toHaveBeenCalled();
});
it("sends only the confirmed note and discards a stale translation", async () => {
  vi.mocked(request).mockResolvedValueOnce({
    text: "जाँच करें",
    target: "hi-IN",
    elapsed_ms: 32,
    characters: 5,
  });
  render(<Handover {...properties} me={{ ...properties.me, sarvam: true }} />);
  fireEvent.click(screen.getByText("Shift handover in Hindi or Tamil"));
  const input = screen.getByLabelText("English note for the next shift");
  fireEvent.change(input, { target: { value: "Check" } });
  expect(request).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Translate note with Sarvam AI"));
  expect(await screen.findByText("जाँच करें")).toBeVisible();
  expect(request).toHaveBeenCalledWith(
    "handover/translate",
    { target: "hi-IN", text: "Check" },
    10,
  );
  fireEvent.change(input, { target: { value: "Updated instructions" } });
  expect(screen.queryByText("जाँच करें")).toBeNull();
});
