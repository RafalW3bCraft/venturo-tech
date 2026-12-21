import { expect, test, type Page } from "@playwright/test";
import { register } from "./account";

// Records the FORGE demonstration video from the real local build. The video
// artifact is copied into docs/forge-2027/demo/ after the run.
test.use({
  video: { mode: "on", size: { width: 1280, height: 720 } },
});

// Recording a video on every suite run wastes artifacts; opt in explicitly
// with DEMO_RECORD=1 when the demonstration video should be produced.
test.skip(!process.env.DEMO_RECORD, "Set DEMO_RECORD=1 to record the demo");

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

async function setDateTime(page: Page, label: string, iso: string) {
  const field = page.getByLabel(label);
  const value = localInput(iso);
  try {
    await field.fill(value);
  } catch {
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

test("Records the supervised inspection and impact demonstration", async ({
  page,
  browser,
}) => {
  // A second reviewer account exists for the handover share.
  const reviewerContext = await browser.newContext();
  const reviewer = await reviewerContext.newPage();
  const reviewerEmail = await register(reviewer);
  await reviewerContext.close();

  const email = await register(page);
  expect(email).toBeTruthy();

  // Failure recovery: an unsafe gateway address is refused with guidance.
  await page.goto("/inspect");
  await page.getByRole("button", { name: "Network CCTV" }).click();
  await page.getByLabel("HTTPS feed").fill("http://127.0.0.1:9/feed.m3u8");
  await page.getByRole("button", { name: "Connect CCTV" }).click();
  await expect(page.getByRole("alert")).toContainText("HTTPS");

  // Authorized local recording: watch, capture and save an observation.
  await page.getByRole("button", { name: "Recording" }).click();
  await page.getByLabel("Choose video").setInputFiles("public/capping.webm");
  await expect(
    page.getByRole("button", { name: "Capture decision" }),
  ).toBeEnabled();
  await page.waitForTimeout(3000);
  await page.getByRole("button", { name: "Capture decision" }).click();
  await expect(page.getByText("Decision log (1)")).toBeVisible();
  await page.getByRole("button", { name: "Alerts", exact: true }).click();
  await page.getByRole("button", { name: "Auto-calibrate" }).click();
  await expect(page.getByRole("log")).toContainText("Set change threshold to");
  // Calibration returns to the chat tab; reopen Alerts to save the reading.
  await page.getByRole("button", { name: "Alerts", exact: true }).click();
  await page.getByRole("button", { name: "Save observation" }).click();
  await expect(page.getByText(/Saved · /)).toBeVisible();

  // Confirmed interruption and direct cost with a documented basis.
  await page.getByLabel("Shift name").fill("Line 2 · Shift A");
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
  await page.getByLabel("Cost rate per minute").fill("600");
  await page.getByLabel("Rate basis").fill("Supervisor estimate");
  await expect(
    page
      .locator(".dg-cost-result div")
      .filter({ hasText: "Estimated direct cost" }),
  ).toContainText("₹500.00");
  await page.getByRole("button", { name: "Save shift record" }).click();
  await expect(page.locator("#impact").getByRole("status")).toContainText(
    "Saved revision 1",
  );
  await page.getByLabel("Share with account email").fill(reviewerEmail);
  await page.getByRole("button", { name: "Share record" }).click();
  await expect(
    page
      .locator("#impact")
      .getByRole("status")
      .filter({ hasText: "Shared with " + reviewerEmail }),
  ).toBeVisible();

  // Export the shift report for the next shift.
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export report" }).click();
  expect(await (await downloadPromise).suggestedFilename()).toMatch(/venturo/i);
});
