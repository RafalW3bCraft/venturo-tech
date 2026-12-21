import { expect, test } from "@playwright/test";
import { createHmac, randomUUID } from "node:crypto";

function base32Decode(input: string) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of input.replace(/=+$/, "").toUpperCase()) {
    const index = alphabet.indexOf(ch);
    if (index < 0) throw new Error("Invalid base32 secret");
    bits += index.toString(2).padStart(5, "0");
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8)
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

function totp(secret: string) {
  const counter = BigInt(Math.floor(Date.now() / 1000 / 30));
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(counter);
  const digest = createHmac("sha1", base32Decode(secret)).update(buf).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const value = digest.readUInt32BE(offset) & 0x7fffffff;
  return String(value % 1_000_000).padStart(6, "0");
}

test("Two-factor authentication setup, sign-in challenge and disable", async ({
  page,
}) => {
  const email = "mfa-" + randomUUID() + "@example.invalid";
  const password = "correct-horse-battery-staple";
  await page.goto("/account");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Register" }).click();
  await expect(
    page.getByRole("heading", { name: "My workspace" }),
  ).toBeVisible();

  const section = page.locator("section.dg-audit").filter({
    has: page.getByRole("heading", { name: "Two-factor authentication" }),
  });
  await section.getByRole("button", { name: "Set up authenticator" }).click();
  await expect(section.getByRole("status")).toContainText(
    "Authenticator secret created",
  );
  const secret = (
    await section.getByLabel("Authenticator secret").innerText()
  ).trim();
  expect(secret.length).toBeGreaterThan(15);

  // A wrong code is rejected before MFA is enabled.
  const wrong = String((Number(totp(secret)) + 1) % 1_000_000).padStart(6, "0");
  await section.getByLabel("Authenticator code").fill(wrong);
  await section.getByRole("button", { name: "Enable two-factor" }).click();
  await expect(section.getByRole("alert")).toContainText(
    "Check the 6-digit code",
  );
  await section.getByLabel("Authenticator code").fill(totp(secret));
  await section.getByRole("button", { name: "Enable two-factor" }).click();
  await expect(section.getByRole("status")).toContainText(
    "Two-factor authentication enabled",
  );
  await expect(section).toContainText("Two-factor authentication is on");
  const recoveryList = section.getByLabel("Recovery codes").locator("li");
  await expect(recoveryList).toHaveCount(8);
  const recoveryCodes = (await recoveryList.allInnerTexts()).map((code) =>
    code.trim(),
  );

  // Signing in without a code is refused; a recovery code works once.
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Authenticator code required or invalid.",
  );
  await page.getByLabel("Authenticator code").fill(recoveryCodes[0]);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("heading", { name: "My workspace" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Authenticator code").fill(recoveryCodes[0]);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Authenticator code required or invalid.",
  );
  await page.getByLabel("Authenticator code").fill(totp(secret));
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("heading", { name: "My workspace" }),
  ).toBeVisible();

  // Regenerating recovery codes and disabling require password plus code.
  await section.getByLabel("Current password").fill(password);
  await section.getByLabel("Authenticator or recovery code").fill(totp(secret));
  await section
    .getByRole("button", { name: "Regenerate recovery codes" })
    .click();
  await expect(section.getByRole("status")).toContainText(
    "Recovery codes regenerated",
  );
  await expect(recoveryList).toHaveCount(8);
  const regenerated = await recoveryList.allInnerTexts();
  expect(regenerated[0].trim()).not.toBe(recoveryCodes[1]);
  await section.getByLabel("Current password").fill(password);
  await section.getByLabel("Authenticator or recovery code").fill(totp(secret));
  await section.getByRole("button", { name: "Disable two-factor" }).click();
  await expect(section.getByRole("status")).toContainText(
    "Two-factor authentication disabled",
  );
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("heading", { name: "My workspace" }),
  ).toBeVisible();
});
