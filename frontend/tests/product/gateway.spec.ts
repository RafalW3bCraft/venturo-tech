import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createServer, type Server } from "node:https";

// The local gateway uses a disposable self-signed certificate; only this
// isolated test context ignores TLS errors.
test.use({ ignoreHTTPSErrors: true });

let server: Server;
let mediaDir: string;
const port = 8129;
const feed = `https://127.0.0.1:${port}/stream.m3u8`;

test.beforeAll(async () => {
  mediaDir = fs.mkdtempSync(path.join(os.tmpdir(), "venturo-hls-"));
  const key = path.join(mediaDir, "key.pem");
  const cert = path.join(mediaDir, "cert.pem");
  execFileSync("openssl", [
    "req",
    "-x509",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-keyout",
    key,
    "-out",
    cert,
    "-days",
    "1",
    "-subj",
    "/CN=127.0.0.1",
  ]);
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-i",
    "public/capping.webm",
    "-vf",
    "scale=480:-2,fps=12",
    "-c:v",
    "libvpx-vp9",
    "-b:v",
    "0",
    "-crf",
    "36",
    "-g",
    "12",
    "-t",
    "8",
    "-f",
    "hls",
    "-hls_time",
    "1",
    "-hls_list_size",
    "0",
    "-hls_segment_type",
    "fmp4",
    "-hls_fmp4_init_filename",
    "init.mp4",
    "-hls_segment_filename",
    path.join(mediaDir, "seg%03d.m4s"),
    path.join(mediaDir, "stream.m3u8"),
  ]);
  server = createServer(
    { key: fs.readFileSync(key), cert: fs.readFileSync(cert) },
    (req, res) => {
      const name = decodeURIComponent((req.url || "/").split("?")[0]).slice(1);
      if (!/^[A-Za-z0-9_.-]+$/.test(name)) {
        res.writeHead(404);
        res.end();
        return;
      }
      const file = path.join(mediaDir, name);
      if (!fs.existsSync(file)) {
        res.writeHead(404, { "Access-Control-Allow-Origin": "*" });
        res.end();
        return;
      }
      const type = name.endsWith(".m3u8")
        ? "application/vnd.apple.mpegurl"
        : name.endsWith(".mp4")
          ? "video/mp4"
          : "video/iso.segment";
      res.writeHead(200, {
        "Content-Type": type,
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store",
      });
      fs.createReadStream(file).pipe(res);
    },
  );
  await new Promise<void>((resolve) =>
    server.listen(port, "127.0.0.1", resolve),
  );
});

test.afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  fs.rmSync(mediaDir, { recursive: true, force: true });
});

test("HTTPS HLS gateway plays, rejects unsafe addresses and recovers from failure", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/account");
  await page.getByRole("button", { name: "Create account" }).click();
  await page
    .getByLabel("Email address")
    .fill("gateway-" + crypto.randomUUID() + "@example.invalid");
  await page.getByLabel("Password", { exact: true }).fill(crypto.randomUUID());
  await page.getByRole("button", { name: "Register" }).click();
  await expect(
    page.getByRole("heading", { name: "My workspace" }),
  ).toBeVisible();
  await page.goto("/inspect");
  await page.getByRole("button", { name: "Network CCTV" }).click();

  // Invalid inputs are rejected before any connection attempt.
  const field = page.getByLabel("HTTPS feed");
  for (const bad of [
    "http://127.0.0.1:8129/stream.m3u8",
    "https://user:pass@127.0.0.1:8129/stream.m3u8",
    "https://127.0.0.1:8129/stream.m3u8?token=1",
    "https://www.youtube.com/watch?v=dummy",
  ]) {
    await field.fill(bad);
    await page.getByRole("button", { name: "Connect CCTV" }).click();
    await expect(page.getByRole("alert")).toContainText(
      /HTTPS|YouTube|cannot supply frames/i,
    );
    await expect(field).toHaveValue("");
  }

  // The local HTTPS HLS gateway plays through hls.js and can be captured.
  await field.fill(feed);
  await page.getByRole("button", { name: "Connect CCTV" }).click();
  await expect(page.getByText(/Network CCTV · Playing/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Capture decision" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Capture decision" }).click();
  await expect(page.getByText("Decision log (1)")).toBeVisible();

  // Disconnect releases the source and stale monitoring stops.
  await page.getByRole("button", { name: "Disconnect", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Go to source settings" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Capture decision" }),
  ).toBeDisabled();

  // A missing playlist produces an actionable failure, not a fake success.
  await field.fill(`https://127.0.0.1:${port}/missing.m3u8`);
  await page.getByRole("button", { name: "Connect CCTV" }).click();
  // The desk surfaces either the hls.js manifest failure or the media
  // element error; both are honest recovery messages, never a fake success.
  await expect(page.getByRole("alert")).toContainText(
    /Cannot open this HLS feed|Video unavailable/,
  );

  // Reconnecting to the valid gateway works without duplicate listeners.
  await field.fill(feed);
  await page.getByRole("button", { name: "Connect CCTV" }).click();
  await expect(page.getByText(/Network CCTV · Playing/)).toBeVisible();
  expect(errors).toEqual([]);
});
