import { expect, test } from "@playwright/test";
import { register } from "./account";

test("Recording review, replay, calibration and saved observation", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await register(page);
  await page.goto("/inspect");
  await page.getByLabel("Choose video").setInputFiles("public/capping.webm");
  await expect(
    page.getByRole("button", { name: "Capture decision" }),
  ).toBeEnabled();
  // Let enough samples accumulate for calibration (4 samples/second).
  await page.waitForTimeout(4000);
  await page.getByRole("button", { name: "Capture decision" }).click();
  await expect(page.getByText("Decision log (1)")).toBeVisible();

  // Calibration proposes a threshold from recent normal readings.
  await page.getByRole("button", { name: "Alerts", exact: true }).click();
  await page.getByRole("button", { name: "Auto-calibrate" }).click();
  await expect(page.getByRole("log")).toContainText("Set change threshold to");

  // Save observation writes the reading to personal history.
  await page.getByRole("button", { name: "Alerts", exact: true }).click();
  await page.getByRole("button", { name: "Save observation" }).click();
  await expect(page.getByText(/Saved · /)).toBeVisible();

  // Replay frame pauses the recording at the captured media time.
  const entry = page.locator(".dg-log details").first();
  await entry.locator("summary").click();
  await entry.getByRole("button", { name: "Replay frame" }).click();
  await expect
    .poll(() =>
      page.locator("video").evaluate((v: HTMLVideoElement) => v.paused),
    )
    .toBe(true);
  const pausedAt = await page
    .locator("video")
    .evaluate((v: HTMLVideoElement) => v.currentTime);
  expect(pausedAt).toBeGreaterThan(0);

  await page.goto("/account");
  await expect(page.getByText("1 saved")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Download history" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Email alerts" }),
  ).toBeVisible();
  await expect(
    page.getByText("Email delivery needs a verified sender"),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("Keyboard-only navigation reaches source and assistant controls", async ({
  page,
}) => {
  await register(page);
  await page.goto("/inspect");
  // Alert controls stay disabled until a source is connected.
  await page.getByRole("button", { name: "Alerts", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Auto-calibrate" }),
  ).toBeDisabled();
  await expect(page.getByRole("button", { name: "Test voice" })).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Save observation" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Chat", exact: true }).click();
  const recording = page.getByRole("button", { name: "Recording" });
  await recording.focus();
  await expect(recording).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Camera" })).toBeFocused();
  const alerts = page.getByRole("button", { name: "Alerts", exact: true });
  await alerts.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Source controls" }),
  ).toBeVisible();
  await expect(alerts).toHaveAttribute("aria-pressed", "true");
  const chat = page.getByRole("button", { name: "Chat", exact: true });
  await chat.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Message Venturo Assistant")).toBeVisible();
});
