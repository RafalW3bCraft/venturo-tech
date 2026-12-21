import { expect, test, type Page } from "@playwright/test";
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

test("Owner shares a shift record read-only and can revoke access", async ({
  browser,
}) => {
  const ownerContext = await browser.newContext();
  const owner = await ownerContext.newPage();
  const ownerEmail = await register(owner);
  const reviewerContext = await browser.newContext();
  const reviewer = await reviewerContext.newPage();
  const reviewerEmail = await register(reviewer);

  await owner.goto("/inspect");
  await owner.getByLabel("Shift name").fill("Line 3 Handover");
  await setDateTime(owner, "Shift start", "2026-12-20T00:00:00Z");
  await setDateTime(owner, "Shift end", "2026-12-20T00:02:00Z");
  await owner.getByRole("button", { name: "Add interruption" }).click();
  await setDateTime(owner, "Interruption 1 start", "2026-12-20T00:00:10Z");
  await setDateTime(owner, "Interruption 1 end", "2026-12-20T00:00:40Z");
  await owner.getByLabel("Cost rate per minute").fill("600");
  await owner.getByLabel("Rate basis").fill("Supervisor estimate");
  await owner.getByRole("button", { name: "Save shift record" }).click();
  await expect(owner.locator("#impact").getByRole("status")).toContainText(
    "Saved revision 1",
  );
  await owner.getByLabel("Share with account email").fill(reviewerEmail);
  await owner.getByRole("button", { name: "Share record" }).click();
  await expect(
    owner
      .locator("#impact")
      .getByRole("status")
      .filter({ hasText: "Shared with " + reviewerEmail }),
  ).toBeVisible();
  await expect(
    owner.locator(".dg-cost-records li").filter({ hasText: reviewerEmail }),
  ).toBeVisible();

  // The second authorized reviewer sees the shared record read-only.
  await reviewer.goto("/inspect");
  await expect(
    reviewer
      .locator(".dg-cost-records li")
      .filter({ hasText: "Line 3 Handover" }),
  ).toContainText("shared by " + ownerEmail);
  await reviewer.getByRole("button", { name: "Open shared record" }).click();
  await expect(reviewer.locator(".dg-cost-readonly")).toContainText(
    "Shared by " + ownerEmail,
  );
  await expect(reviewer.locator(".dg-cost-readonly")).toContainText(
    "read-only",
  );
  await expect(reviewer.getByLabel("Cost rate per minute")).toBeDisabled();
  await expect(reviewer.getByLabel("Cost rate per minute")).toHaveValue("600");
  await expect(
    reviewer.getByRole("button", { name: "Save shift record" }),
  ).toBeDisabled();
  await expect(
    reviewer
      .locator(".dg-cost-result div")
      .filter({ hasText: "Estimated direct cost" }),
  ).toContainText("₹300.00");
  await expect(reviewer.locator("#impact")).toContainText(
    "This is a read-only shared record",
  );

  // Revoking removes the reviewer's access.
  await owner
    .getByRole("button", { name: "Revoke share for " + reviewerEmail })
    .click();
  await expect(
    owner
      .locator("#impact")
      .getByRole("status")
      .filter({ hasText: "Revoked access for " + reviewerEmail }),
  ).toBeVisible();
  await reviewer.goto("/inspect");
  await expect(
    reviewer.getByText("No shift records shared with you."),
  ).toBeVisible();
  await expect(reviewer.getByText("Line 3 Handover")).toHaveCount(0);
  await reviewerContext.close();
  await ownerContext.close();
});
