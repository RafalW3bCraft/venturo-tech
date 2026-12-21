import { expect, test } from "@playwright/test";
import { register } from "./account";

test("Device camera connects, samples frames and disconnects cleanly", async ({
  page,
}) => {
  const issues: string[] = [];
  page.on("pageerror", (e) => issues.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) issues.push(r.url());
  });
  await register(page);
  await page.goto("/inspect");
  await page.getByRole("button", { name: "Camera", exact: true }).click();
  await page.getByRole("button", { name: "Connect camera" }).click();
  await expect(page.getByText(/Device camera · Playing/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Capture decision" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Capture decision" }).click();
  await expect(page.getByText("Decision log (1)")).toBeVisible();
  await page.getByRole("button", { name: "Disconnect", exact: true }).click();
  // The camera tab stays selected after disconnecting.
  await expect(
    page.getByRole("button", { name: "Go to source settings" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Recording" }).click();
  await expect(
    page.getByRole("button", { name: "Browse files" }),
  ).toBeVisible();
  // Disconnect releases the media stream; no track keeps the camera busy.
  const released = await page
    .locator("video")
    .evaluate((v: HTMLVideoElement) => v.srcObject === null);
  expect(released).toBe(true);
  expect(issues).toEqual([]);
});
