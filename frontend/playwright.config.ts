import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/product",
  timeout: 180000,
  expect: { timeout: 18000 },
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4173",
    browserName: "chromium",
    viewport: { width: 1440, height: 1000 },
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
      // Chromium's fake media device lets the camera journey run without
      // hardware; physical device tests remain a separate hardware layer.
      args: [
        "--use-fake-device-for-media-stream",
        "--use-fake-ui-for-media-stream",
      ],
    },
    trace: "retain-on-failure",
  },
  webServer: {
    command:
      "python -m uvicorn backend.api.hosted:app --app-dir .. --host 127.0.0.1 --port 4173 --no-access-log",
    url: "http://127.0.0.1:4173/readyz",
    reuseExistingServer: false,
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL || "",
      VENTURO_ORIGIN: "",
      VENTURO_PROVIDER_CHECK: "",
      // Test-only administrator for Access management browser tests.
      VENTURO_ADMIN_EMAIL: "owner@example.invalid",
      VENTURO_ADMIN_PASSWORD: "playwright-test-admin-password-123456",
      // Local capture mailbox for verification and alert journeys; never set
      // in production.
      VENTURO_MAIL_PROVIDER: "local",
      VENTURO_ALLOW_LOCAL_MAIL: "1",
    },
  },
});
