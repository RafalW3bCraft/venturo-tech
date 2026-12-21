import { expect, test } from "@playwright/test";
import fs from "node:fs";
import { register } from "./account";

test("Source presets save, reopen, apply and delete in the browser", async ({
  page,
}) => {
  await register(page);
  await page.goto("/inspect");
  await page.getByLabel("Inspection area").selectOption("centre");
  await page.getByLabel("Preset name").fill("Line 2");
  await page.getByRole("button", { name: "Save preset" }).click();
  await expect(page.getByRole("status")).toContainText("Preset saved.");
  await expect(page.getByText("MY SOURCE PRESETS · 1/12")).toBeVisible();

  // Reload proves the preset is stored server-side for this account.
  await page.reload();
  const saved = page.getByLabel("Saved presets");
  await expect(saved).toBeVisible();
  await page.getByLabel("Inspection area").selectOption("full");
  await expect(
    saved.locator("option", { hasText: "Line 2 · Recording · 18%" }),
  ).toHaveCount(1);
  await saved.selectOption({ index: 1 });
  await expect(page.locator(".vt-presets")).toContainText(
    "Recording · Centre 50% · 18%",
  );
  await page.getByRole("button", { name: "Apply preset" }).click();
  await expect(page.getByLabel("Inspection area")).toHaveValue("centre");
  await expect(page.getByRole("status")).toContainText("Settings applied");

  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Delete preset" }).click();
  await expect(page.getByRole("status")).toContainText("Preset deleted.");
  await expect(page.getByText("MY SOURCE PRESETS · 0/12")).toBeVisible();
  await page.reload();
  await expect(page.getByText("MY SOURCE PRESETS · 0/12")).toBeVisible();
});

test("Interval scoring validates labels, scores playback and downloads", async ({
  page,
}) => {
  await register(page);
  await page.goto("/inspect");
  await page.getByLabel("Choose video").setInputFiles("public/capping.webm");
  await expect(
    page.getByRole("button", { name: "Capture decision" }),
  ).toBeEnabled();
  await page.waitForTimeout(6500);
  await page.getByRole("button", { name: "Compare labeled intervals" }).click();
  const labels = page.getByLabel("Interval labels (CSV)");
  await labels.fill("bad");
  await page.getByRole("button", { name: "Score intervals" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Start with start_s,end_s,label",
  );
  await labels.fill("start_s,end_s,label\n1,3,normal\n3,6,event\n");
  await page.getByRole("button", { name: "Score intervals" }).click();
  await expect(page.locator(".vt-check").getByRole("status")).toContainText(
    /hit|miss/,
  );
  await expect(page.locator(".vt-check")).toContainText("Scored");
  await expect(page.locator(".vt-check")).toContainText("2 / 2");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download full validation" }).click();
  const download = await downloadPromise;
  const file = await download.path();
  const text = fs.readFileSync(file!, "utf8");
  expect(text).toContain("Venturo Tech | Screening validation");
  expect(text).toContain("1–3 s");
  expect(text).toContain("3–6 s");
});

test("Saved observations can be cleared after confirmation", async ({
  page,
}) => {
  await register(page);
  await page.goto("/inspect");
  await page.getByLabel("Choose video").setInputFiles("public/capping.webm");
  await expect(
    page.getByRole("button", { name: "Capture decision" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Alerts", exact: true }).click();
  await page.getByRole("button", { name: "Save observation" }).click();
  await expect(page.getByText(/Saved · /)).toBeVisible();
  await page.goto("/account");
  await expect(page.getByText("1 saved")).toBeVisible();
  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Clear history" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Saved observations deleted.",
  );
  await expect(
    page.getByText(/Open a source and select Save observation/),
  ).toBeVisible();
});
