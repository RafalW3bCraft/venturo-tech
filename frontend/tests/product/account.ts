import { expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

export async function register(page: Page) {
  const email = randomUUID() + "@example.invalid";
  await page.goto("/account");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(randomUUID());
  await page.getByRole("button", { name: "Register" }).click();
  await expect(
    page.getByRole("heading", { name: "My workspace" }),
  ).toBeVisible();
  return email;
}
