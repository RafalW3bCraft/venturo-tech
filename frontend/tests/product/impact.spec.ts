import { expect, test } from "@playwright/test";
import fs from "node:fs";
import { register } from "./account";

function localInput(iso: string) {
  const date = new Date(iso);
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

async function setDateTime(
  page: import("@playwright/test").Page,
  label: string,
  iso: string,
) {
  const field = page.getByLabel(label);
  const value = localInput(iso);
  try {
    await field.fill(value);
  } catch {
    // Playwright's fill rejects second precision on datetime-local; set the
    // native value and dispatch the input event a real edit produces.
    await field.evaluate((el, next) => {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!;
      setter.call(el, next);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }, value);
  }
}

test("Confirmed interruption cost agrees across UI, API, database and report", async ({
  page,
  browser,
}) => {
  await register(page);
  await page.goto("/inspect");
  await expect(
    page.getByRole("heading", { name: "Confirmed interruption & impact" }),
  ).toBeVisible();
  await page.getByLabel("Shift name").fill("Line 2 Shift A");
  await setDateTime(page, "Shift start", "2026-12-20T00:00:00Z");
  await setDateTime(page, "Shift end", "2026-12-20T00:02:00Z");
  await page.getByRole("button", { name: "Add interruption" }).click();
  await setDateTime(page, "Interruption 1 start", "2026-12-20T00:00:10Z");
  await setDateTime(page, "Interruption 1 end", "2026-12-20T00:00:40Z");
  await page.getByLabel("Interruption 1 label").fill("Filler jam");
  await page.getByRole("button", { name: "Add interruption" }).click();
  await setDateTime(page, "Interruption 2 start", "2026-12-20T00:00:30Z");
  await setDateTime(page, "Interruption 2 end", "2026-12-20T00:01:10Z");
  await page.getByLabel("Interruption 2 label").fill("Overlap");
  await page.getByRole("button", { name: "Add planned break" }).click();
  await setDateTime(page, "Planned break 1 start", "2026-12-20T00:00:50Z");
  await setDateTime(page, "Planned break 1 end", "2026-12-20T00:01:00Z");
  await page.getByRole("button", { name: "Add interruption" }).click();
  await setDateTime(page, "Interruption 3 start", "2026-12-20T00:01:10Z");
  await setDateTime(page, "Interruption 3 end", "2026-12-20T00:01:50Z");
  await page.getByLabel("Interruption 3 status").selectOption("suspected");
  const result = page.locator(".dg-cost-result");
  await expect(
    result.locator("div").filter({ hasText: "Confirmed interval union" }),
  ).toContainText("60s");
  await expect(
    result.locator("div").filter({ hasText: "Planned breaks excluded" }),
  ).toContainText("10s");
  await expect(
    result.locator("div").filter({ hasText: "Eligible confirmed time" }),
  ).toContainText("50s");
  await expect(
    result.locator("div").filter({ hasText: "Suspected, not counted" }),
  ).toContainText("40s");
  await expect(
    result.locator("div").filter({ hasText: "Estimated direct cost" }),
  ).toContainText("Unknown");
  await page.getByLabel("Cost rate per minute").fill("600");
  await expect(
    page.locator("#impact").getByText("Enter a basis for the supplied rate."),
  ).toBeVisible();
  await page.getByLabel("Rate basis").fill("Supervisor estimate");
  await expect(
    result.locator("div").filter({ hasText: "Estimated direct cost" }),
  ).toContainText("₹500.00");
  await page.getByRole("button", { name: "Save shift record" }).click();
  await expect(page.locator("#impact").getByRole("status")).toContainText(
    "Saved revision 1",
  );
  const api = await page.request.get("/api/work/costs/shifts");
  expect(api.status()).toBe(200);
  const stored = await api.json();
  expect(stored).toHaveLength(1);
  expect(stored[0].confirmed_seconds).toBe(60);
  expect(stored[0].planned_excluded_seconds).toBe(10);
  expect(stored[0].eligible_seconds).toBe(50);
  expect(stored[0].estimated_cost_minor).toBe(50000);
  expect(stored[0].revision).toBe(1);
  // Resubmitting unchanged data must not create another revision.
  await page.getByRole("button", { name: "Save shift record" }).click();
  await expect(page.locator("#impact").getByRole("status")).toContainText(
    "Saved revision 1",
  );

  // Export the shift report and inspect the actual download contents.
  await page.getByLabel("Choose video").setInputFiles("public/capping.webm");
  await expect(
    page.getByRole("button", { name: "Capture decision" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Capture decision" }).click();
  await expect(page.getByText("Decision log (1)")).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export report" }).click();
  const download = await downloadPromise;
  const file = await download.path();
  const text = fs.readFileSync(file!, "utf8");
  expect(text).toContain("Confirmed interruption & direct cost");
  expect(text).toContain("Eligible confirmed unplanned time · 50s (50s)");
  expect(text).toContain("Estimated direct cost · ₹500.00");
  expect(text).toContain("Rate · ₹600.00 per minute");

  // A correction creates a new revision, persists across reload and can reopen.
  await page.getByLabel("Cost rate per minute").fill("700");
  await expect(
    result.locator("div").filter({ hasText: "Estimated direct cost" }),
  ).toContainText("₹583.33");
  await page.getByRole("button", { name: "Save shift record" }).click();
  await expect(page.locator("#impact").getByRole("status")).toContainText(
    "Saved revision 2",
  );
  await page.reload();
  await expect(page.getByText(/Line 2 Shift A/)).toBeVisible();
  await page
    .locator(".dg-cost-records li")
    .filter({ hasText: "Line 2 Shift A" })
    .getByRole("button", { name: "Open" })
    .click();
  await expect(page.getByLabel("Cost rate per minute")).toHaveValue("700");
  await expect(
    result.locator("div").filter({ hasText: "Estimated direct cost" }),
  ).toContainText("₹583.33");
  await expect(page.locator("#impact").getByRole("status")).toContainText(
    "Opened revision 2",
  );

  // Missing rate stays unknown; a zero rate is valid.
  await page.getByLabel("Cost rate per minute").fill("");
  await page.getByLabel("Rate basis").fill("");
  await expect(
    result.locator("div").filter({ hasText: "Estimated direct cost" }),
  ).toContainText("Unknown");
  await page.getByLabel("Cost rate per minute").fill("0");
  await page.getByLabel("Rate basis").fill("No charge for pilot line");
  await expect(
    result.locator("div").filter({ hasText: "Estimated direct cost" }),
  ).toContainText("₹0.00");

  // Another account cannot see this shift record.
  const context = await browser.newContext();
  const other = await context.newPage();
  await register(other);
  await other.goto("/inspect");
  await expect(other.getByText("No saved shift records yet.")).toBeVisible();
  await expect(other.getByText(/Line 2 Shift A/)).toHaveCount(0);
  await context.close();
});
