import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import CostPanel from "./CostPanel";
import { request } from "./work";
vi.mock("./work", () => ({ request: vi.fn(), download: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
const me = {
  id: 10,
  email: "practice@example.invalid",
  role: "viewer" as const,
  alerts: false,
  verified: false,
  mail: false,
  voice: false,
  nim: false,
  trial: true,
};
const saved = {
  id: 8,
  shift_key: "trial-shift-1",
  revision: 1,
  label: "Line A",
  shift_start: "2026-12-20T00:00:00Z",
  shift_end: "2026-12-20T00:02:00Z",
  intervals: [],
  breaks: [],
  rate_minor: null,
  currency: "INR",
  basis: "",
  eligible_seconds: 0,
  estimated_cost_minor: null,
};
it("keeps the stale draft, refreshes the list and allows a separate unshared copy", async () => {
  const api = vi.mocked(request);
  api
    .mockResolvedValueOnce([saved])
    .mockRejectedValueOnce(
      Object.assign(new Error("The saved shift changed."), {
        conflict: "shift-revision",
      }),
    )
    .mockResolvedValueOnce([{ ...saved, revision: 2, label: "Corrected" }])
    .mockResolvedValueOnce({ ...saved, id: 9, label: "My draft" })
    .mockResolvedValueOnce([]);
  render(<CostPanel me={me} onSummary={() => {}} />);
  fireEvent.click(await screen.findByText("Open"));
  fireEvent.click(screen.getByText("Shift handover in Hindi or Tamil"));
  fireEvent.change(screen.getByLabelText("Handover language"), {
    target: { value: "ta-IN" },
  });
  fireEvent.change(screen.getByLabelText("Shift name"), {
    target: { value: "My draft" },
  });
  fireEvent.click(screen.getByText("Save shift record"));
  expect(await screen.findByText("The saved shift changed.")).toBeVisible();
  expect(api.mock.calls[1][1]).toMatchObject({
    shift_key: saved.shift_key,
    expected_revision: 1,
  });
  expect(await screen.findByText(/Corrected.*revision 2/)).toBeVisible();
  expect(screen.getByLabelText("Shift name")).toHaveValue("My draft");
  fireEvent.click(screen.getByText("Keep draft as a new shift"));
  expect(screen.getByLabelText("Handover language")).toHaveValue("ta-IN");
  fireEvent.click(screen.getByText("Save shift record"));
  await screen.findByText(/Saved revision 1/);
  expect(api.mock.calls[3][1]).toMatchObject({
    expected_revision: 0,
    label: "My draft",
    shift_key: expect.not.stringMatching(/^trial-shift-1$/),
  });
});
it("updates the expected revision after saving and locks Open during the next save", async () => {
  const api = vi.mocked(request);
  let finish!: (r: unknown) => void;
  api
    .mockResolvedValueOnce([saved])
    .mockResolvedValueOnce({ ...saved, revision: 2, label: "Adjusted" })
    .mockResolvedValueOnce([{ ...saved, revision: 2 }])
    .mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    )
    .mockResolvedValueOnce([]);
  render(<CostPanel me={me} onSummary={() => {}} />);
  fireEvent.click(await screen.findByText("Open"));
  fireEvent.change(screen.getByLabelText("Shift name"), {
    target: { value: "Adjusted" },
  });
  fireEvent.click(screen.getByText("Save shift record"));
  await screen.findByText(/Saved revision 2/);
  fireEvent.click(screen.getByText("Save shift record"));
  expect(screen.getByText("Open")).toBeDisabled();
  expect(api.mock.calls[3][1]).toMatchObject({ expected_revision: 2 });
  finish({ ...saved, revision: 2, label: "Adjusted" });
  await waitFor(() => expect(screen.getByText("Open")).toBeEnabled());
});

it("hides a stale confirmation, disables sharing, and restores it on exact undo", async () => {
  const api = vi.mocked(request);
  api.mockImplementation(async (path) =>
    path === "costs/shifts" ? [saved] : [],
  );
  render(<CostPanel me={{ ...me, trial: false }} onSummary={() => {}} />);
  fireEvent.click(await screen.findByText("Open"));
  const email = "reviewer@example.invalid";
  fireEvent.change(screen.getByLabelText("Share with account email"), {
    target: { value: email },
  });
  const share = screen.getByText("Share record");
  const label = screen.getByLabelText("Shift name");
  expect(share).toBeEnabled();
  fireEvent.change(label, { target: { value: "Changed" } });
  expect(share).toBeDisabled();
  expect(screen.queryByText(/Opened revision 1/)).toBeNull();
  expect(screen.getByText(/Unsaved changes/)).toBeVisible();
  fireEvent.change(label, { target: { value: saved.label } });
  expect(share).toBeEnabled();
  fireEvent.click(screen.getByText("Add interruption"));
  expect(share).toBeDisabled();
  fireEvent.click(screen.getByLabelText("Remove interruption 1"));
  expect(share).toBeEnabled();
  api.mockRejectedValueOnce(
    Object.assign(new Error("Review the changed shift."), {
      conflict: "shift-revision",
    }),
  );
  fireEvent.click(share);
  expect(api).toHaveBeenCalledWith(
    "costs/shifts/8/share",
    { email, expected_revision: 1 },
    10,
  );
  expect(await screen.findByText("Review the changed shift.")).toBeVisible();
  expect(screen.getByText("Share record")).toBeDisabled();
});
