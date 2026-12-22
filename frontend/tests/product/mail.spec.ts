import { expect, test } from "@playwright/test";
import { register } from "./account";

test("Email verification code and alert opt-in flow", async ({ page }) => {
  const email = await register(page);
  await page.goto("/account");
  await page.getByRole("button", { name: "Send verification code" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Check your inbox for a verification code.",
  );
  // The local capture mailbox stands in for the user's inbox in tests.
  const box = await (await page.request.get("/api/work/outbox")).json();
  expect(box).toHaveLength(1);
  expect(box[0].address).toBe(email);
  const code = /\d{8}/.exec(box[0].body)?.[0];
  expect(code).toBeTruthy();
  await page.getByLabel("Verification code").fill(code!);
  await page.getByRole("button", { name: "Verify email" }).click();
  await expect(
    page.getByRole("button", { name: "Enable email" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Enable email" }).click();
  await expect(
    page.getByRole("button", { name: "Disable email" }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Alerts enabled/)).toBeVisible();
  await page.getByRole("button", { name: "Disable email" }).click();
  await expect(
    page.getByRole("button", { name: "Enable email" }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Alerts off/)).toBeVisible();
});
