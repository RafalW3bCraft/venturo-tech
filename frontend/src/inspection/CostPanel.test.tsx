import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import CostPanel from "./CostPanel";
import { request, download } from "./work";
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
    .mockResolvedValueOnce([{ ...saved, revision: 2, label: "Adjusted" }])
    .mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    )
    .mockResolvedValueOnce([{ ...saved, revision: 2, label: "Adjusted" }]);
  render(<CostPanel me={me} onSummary={() => {}} />);
  fireEvent.click(await screen.findByText("Open"));
  fireEvent.change(screen.getByLabelText("Shift name"), {
    target: { value: "Adjusted" },
  });
  fireEvent.click(screen.getByText("Save shift record"));
  await screen.findByText(/Saved revision 2/);
  await screen.findByText("Open");
  fireEvent.click(screen.getByText("Save shift record"));
  expect(screen.getByText("Open")).toBeDisabled();
  expect(api.mock.calls[3][1]).toMatchObject({ expected_revision: 2 });
  finish({ ...saved, revision: 2, label: "Adjusted" });
  await waitFor(() => expect(screen.getByText("Open")).toBeEnabled());
});

it("hides a stale confirmation, disables sharing, and restores it on exact undo", async () => {
  const api = vi.mocked(request);
  api.mockImplementation(async (path) =>
    path === "costs/shifts?limit=6" ? [saved] : [],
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

it("reaches older shifts, retries a failed page, and exports only saved owner rows", async () => {
  const page = Array.from({ length: 6 }, (_, i) => ({
    ...saved,
    id: 10 - i,
    label: "Batch " + (10 - i),
    saved_at: "2026-12-25T10:00:00.123456Z",
  }));
  const api = vi.mocked(request);
  api
    .mockResolvedValueOnce(page)
    .mockRejectedValueOnce(new Error("Offline"))
    .mockResolvedValueOnce(page.slice(5))
    .mockResolvedValueOnce(page);
  render(<CostPanel me={me} onSummary={() => {}} />);
  fireEvent.click(await screen.findByText("Older shifts"));
  expect(await screen.findByRole("alert")).toHaveTextContent("unavailable");
  expect(screen.queryByText(/Download saved shifts/)).toBeNull();
  fireEvent.click(screen.getByText("Retry"));
  await screen.findByText(/Batch 5/);
  expect(api.mock.calls[2][0]).toContain("before_id=6");
  expect(api.mock.calls[2][0]).toContain("123456Z");
  fireEvent.click(screen.getByText("Open"));
  fireEvent.change(screen.getByLabelText("Shift name"), {
    target: { value: "Never saved" },
  });
  fireEvent.click(screen.getByText(/Download saved shifts/));
  const [text] = vi.mocked(download).mock.calls[0];
  expect(JSON.parse(text).practice).toBe(true);
  expect(JSON.parse(text).shifts).toHaveLength(1);
  expect(JSON.parse(text).shifts[0].label).toBe("Batch 5");
  expect(text).not.toMatch(/Never saved|practice@example|trial-shift-1/);
  fireEvent.click(screen.getByText("Newer shifts"));
  expect(await screen.findByText(/Batch 10/)).toBeVisible();
  expect(screen.getByLabelText("Shift name")).toHaveValue("Never saved");
});

it("keeps the recipient's shared pages out of the owner's download", async () => {
  const api = vi.mocked(request);
  const shared = Array.from({ length: 6 }, (_, i) => ({
    ...saved,
    id: 30 - i,
    label: "Shared batch " + i,
    saved_at: "2026-12-25T10:00:00Z",
    read_only: true,
    shared_by: "owner@example.invalid",
  }));
  api.mockImplementation(async (path) =>
    path.startsWith("costs/shifts/shared")
      ? path.includes("before_id=")
        ? shared.slice(5)
        : shared
      : [saved],
  );
  render(<CostPanel me={{ ...me, trial: false }} onSummary={() => {}} />);
  fireEvent.click(await screen.findByText("Older shifts"));
  await screen.findByText(/Shared batch 5/);
  expect(screen.queryByText(/Download all saved shifts/)).toBeNull();
  expect(screen.getAllByText(/Download saved shifts/)).toHaveLength(1);
  fireEvent.click(screen.getByText(/Download saved shifts/));
  const [text] = vi.mocked(download).mock.calls[0];
  expect(text).not.toMatch(/owner@example|Shared batch/);
  expect(JSON.parse(text).shifts[0].label).toBe("Line A");
  fireEvent.click(screen.getByText("Open shared record"));
  expect(screen.getByLabelText("Shift name")).toBeDisabled();
  expect(screen.getByText("Save shift record")).toBeDisabled();
});

const archiveRows = Array.from({ length: 201 }, (_, i) => ({
  ...saved,
  id: 201 - i,
  label: "Shift " + (201 - i),
  saved_at: "2026-12-25T10:00:00.123456Z",
}));
async function startArchive() {
  const view = render(<CostPanel me={me} onSummary={() => {}} />);
  fireEvent.click(await screen.findByText("Download all saved shifts (JSON)"));
  return view;
}
it("collects saved owner rows with precise cursors and checks the newest revision", async () => {
  const rows = archiveRows.slice(0, 51);
  const api = vi
    .mocked(request)
    .mockResolvedValueOnce(rows.slice(0, 6))
    .mockResolvedValueOnce(rows.slice(0, 26))
    .mockResolvedValueOnce(rows.slice(25, 51))
    .mockResolvedValueOnce(rows.slice(50))
    .mockResolvedValueOnce(rows.slice(0, 1));
  await startArchive();
  await waitFor(() => expect(download).toHaveBeenCalledTimes(1));
  const [text, name] = vi.mocked(download).mock.calls[0];
  expect(
    JSON.parse(text).shifts.map((s: { label: string }) => s.label),
  ).toEqual(rows.map((r) => r.label));
  expect(JSON.parse(text).practice).toBe(true);
  expect(JSON.parse(text).count).toBe(51);
  expect(name).toBe("venturo-all-saved-shifts.json");
  expect(text).not.toMatch(/shift_key|trial-shift|practice@example|"id"/);
  expect(api.mock.calls[2][0]).toContain("123456Z&before_id=177");
  expect(api.mock.calls.at(-1)).toEqual([
    "costs/shifts?limit=1",
    undefined,
    me.id,
  ]);
});
it.each(["shared", "duplicate", "missing", "offline", "changed", "over limit"])(
  "refuses a partial all-shifts file when %s",
  async (reason) => {
    const rows = archiveRows.slice(0, 26);
    const api = vi
      .mocked(request)
      .mockResolvedValueOnce(rows.slice(0, 6))
      .mockResolvedValueOnce(rows);
    const last = rows[25];
    if (reason === "offline")
      api.mockRejectedValueOnce(Error("private details"));
    else if (reason === "over limit") {
      for (let i = 25; i < 200; i += 25)
        api.mockResolvedValueOnce(archiveRows.slice(i, i + 26));
    } else
      api
        .mockResolvedValueOnce(
          reason === "missing"
            ? []
            : reason === "duplicate"
              ? [last, rows[2]]
              : [{ ...last, read_only: reason === "shared" }],
        )
        .mockResolvedValueOnce([
          { ...rows[0], revision: reason === "changed" ? 2 : 1 },
        ]);
    await startArchive();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /No file created/,
    );
    expect(screen.getByRole("alert")).not.toHaveTextContent("private details");
    expect(download).not.toHaveBeenCalled();
    expect(screen.getByText("Download saved shifts (JSON)")).toBeEnabled();
  },
);
it("stops an in-flight download when the owner leaves", async () => {
  let finish!: (data: unknown) => void;
  const api = vi
    .mocked(request)
    .mockResolvedValueOnce(archiveRows.slice(0, 6))
    .mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    )
    .mockResolvedValueOnce([archiveRows[0]]);
  const view = await startArchive();
  view.unmount();
  finish(archiveRows.slice(0, 6));
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(api).toHaveBeenCalledTimes(2);
  expect(download).not.toHaveBeenCalled();
});

it("includes the 200th shift without a ninth batch", async () => {
  const rows = archiveRows.slice(0, 200);
  const api = vi.mocked(request).mockResolvedValueOnce(rows.slice(0, 6));
  for (let i = 0; i < 200; i += 25)
    api.mockResolvedValueOnce(rows.slice(i, i + 26));
  api.mockResolvedValueOnce(rows.slice(0, 1));
  await startArchive();
  await waitFor(() => expect(download).toHaveBeenCalledTimes(1));
  const file = JSON.parse(vi.mocked(download).mock.calls[0][0]);
  expect(file.shifts).toHaveLength(200);
  expect(file.shifts[199].label).toBe(rows[199].label);
  expect(api).toHaveBeenCalledTimes(10);
});
