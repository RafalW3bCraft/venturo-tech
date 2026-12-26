import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import Handover from "./Handover";
import { request, download } from "./work";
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
  fireEvent.click(screen.getByText("Download handover"));
  const report = vi.mocked(download).mock.calls.at(-1)![0];
  expect(report).toContain("English original\nCheck");
  expect(report).toContain("Machine translation by Sarvam AI");
  expect(report).toContain("जाँच करें");
  fireEvent.change(input, { target: { value: "Updated instructions" } });
  expect(screen.queryByText("जाँच करें")).toBeNull();
});

it("keeps an English-only fallback clearly labelled after a rejected translation", async () => {
  vi.mocked(request).mockRejectedValueOnce(new Error("Check the numbers."));
  render(<Handover {...properties} me={{ ...properties.me, sarvam: true }} />);
  fireEvent.click(screen.getByText("Shift handover in Hindi or Tamil"));
  fireEvent.change(screen.getByLabelText("English note for the next shift"), {
    target: { value: "Line 2 at 10:30." },
  });
  fireEvent.click(screen.getByText("Translate note with Sarvam AI"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Check the numbers.",
  );
  fireEvent.click(screen.getByText("Download handover"));
  const text = vi.mocked(download).mock.calls.at(-1)![0];
  expect(text).toContain("English original");
  expect(text).toContain("Line 2 at 10:30.");
  expect(text).toContain("No translated note included");
  expect(text).toContain("₹500.00");
});

it("labels trial downloads without claiming provider translation", () => {
  render(<Handover {...properties} me={{ ...properties.me, trial: true }} />);
  fireEvent.click(screen.getByText("Shift handover in Hindi or Tamil"));
  fireEvent.click(screen.getByText("Download handover"));
  const text = vi.mocked(download).mock.calls.at(-1)![0];
  expect(text).toContain("Practice data");
  expect(text).toContain("Local summary");
  expect(text).not.toContain("Sarvam AI");
});
