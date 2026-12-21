import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

const ADMIN = {
  email: "owner@example.invalid",
  password: "playwright-test-admin-password-123456",
};

async function signUp(page: Page, password: string) {
  const email = "flow-" + randomUUID() + "@example.invalid";
  await page.goto("/account");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Register" }).click();
  await expect(
    page.getByRole("heading", { name: "My workspace" }),
  ).toBeVisible();
  return email;
}

async function signIn(
  page: Page,
  email: string,
  password: string,
  path = "/account",
) {
  await page.goto(path);
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("Sessions, password rotation and cross-tab sign-out", async ({
  browser,
}) => {
  const password = "correct-horse-battery-staple";
  const replacement = "brand-new-passphrase-987654321";
  const context = await browser.newContext();
  const page = await context.newPage();
  const email = await signUp(page, password);

  // A second browser session for the same account.
  const second = await browser.newContext();
  const other = await second.newPage();
  await signIn(other, email, password);
  await expect(
    other.getByRole("heading", { name: "My workspace" }),
  ).toBeVisible();

  // Both sessions are listed; ending others closes the second browser.
  await page.goto("/account");
  await expect(page.getByText(/^This session/)).toBeVisible();
  await expect(page.getByText(/^Other session/)).toBeVisible();
  await page.getByRole("button", { name: "Sign out other sessions" }).click();
  await other.goto("/account");
  await expect(other.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await other.close();
  await second.close();

  // Password rotation succeeds and is required for the next sign-in.
  await page.getByLabel("Current password").fill(password);
  await page.getByLabel("New password").fill(replacement);
  await page.getByLabel("Repeat password").fill(replacement);
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.getByRole("status")).toContainText("Password changed");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await signIn(page, email, password);
  await expect(page.getByRole("alert")).toContainText("Sign-in failed");
  await signIn(page, email, replacement);
  await expect(
    page.getByRole("heading", { name: "My workspace" }),
  ).toBeVisible();
  await context.close();
});

test("Viewer credits, admin approval and role changes", async ({ browser }) => {
  const password = "correct-horse-battery-staple";
  const viewerContext = await browser.newContext();
  const viewer = await viewerContext.newPage();
  const email = await signUp(viewer, password);

  // Viewer sees the daily credit balance and can request extras once per day.
  await expect(viewer.getByText("AI trial credits")).toBeVisible();
  await expect(viewer.getByText(/5 \/ 5/)).toBeVisible();
  await viewer.getByText("Request extra credits").click();
  await viewer.getByLabel("Credits requested (1–60)").fill("7");
  await viewer.getByRole("button", { name: "Send request" }).click();
  await expect(viewer.getByRole("status")).toContainText(
    "Latest request · 7 credits · pending",
  );

  // The administrator reviews the request and promotes the viewer.
  const adminContext = await browser.newContext();
  const admin = await adminContext.newPage();
  await signIn(admin, ADMIN.email, ADMIN.password, "/admin");
  await expect(
    admin.getByRole("heading", { name: "Access management" }),
  ).toBeVisible();
  admin.on("dialog", (d) => d.accept());
  const request = admin.locator(".credit-item").filter({ hasText: email });
  await expect(request).toContainText("7 credits");
  await request.getByRole("button", { name: "Approve" }).click();
  await expect(admin.getByRole("status")).toContainText("approved");

  const member = admin.locator(".vt-row").filter({ hasText: email });
  await member.getByLabel("Role for " + email).selectOption("operator");
  await member.getByLabel("Status for " + email).selectOption("yes");
  await member.getByRole("button", { name: "Apply access" }).click();
  await expect(admin.getByText("Access history")).toBeVisible();
  await expect(admin.getByText(/operator/).first()).toBeVisible();

  // The role change closed the viewer's session; signing in again shows the
  // operator role and no credit request section for operators.
  await signIn(viewer, email, password);
  await expect(
    viewer.getByRole("heading", { name: "My workspace" }),
  ).toBeVisible();
  await expect(viewer.getByText(/OPERATOR \/ /)).toBeVisible();
  await expect(viewer.getByText("Request extra credits")).toHaveCount(0);

  // Suspended members cannot sign in.
  await member.getByLabel("Role for " + email).selectOption("operator");
  await member.getByLabel("Status for " + email).selectOption("no");
  await member.getByRole("button", { name: "Apply access" }).click();
  await signIn(viewer, email, password);
  await expect(viewer.getByRole("alert")).toContainText("Sign-in failed");
  await adminContext.close();
  await viewerContext.close();
});

test("Administration redirect and duplicate registration refusal", async ({
  page,
}) => {
  const password = "correct-horse-battery-staple";
  const email = await signUp(page, password);
  // A viewer cannot open the administration page (server-side refusal).
  await page.goto("/admin");
  await expect(page.getByText(/Administrator access required/)).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Access management" }),
  ).toHaveCount(0);
  await page.goto("/account");
  await expect(
    page.getByRole("heading", { name: "My workspace" }),
  ).toBeVisible();
  // Registering the same address again is refused with a clear message.
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Register" }).click();
  await expect(page.getByRole("alert")).toContainText("Address unavailable");
});
