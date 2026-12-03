import { defineConfig, devices } from "@playwright/test";

const PORT = 8123;
// Set BASE_URL (with a trailing slash) to run the same suite against a deployed site.
const LIVE_URL = process.env.BASE_URL;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: LIVE_URL ?? `http://localhost:${PORT}/`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    // Safari engine (desktop and iPhone) and Firefox: the owner's customers are mostly on phones.
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "mobile-safari", use: { ...devices["iPhone 14"] } },
  ],
  webServer: LIVE_URL
    ? undefined
    : {
        command: "npm run serve",
        url: `http://localhost:${PORT}/`,
        env: { PORT: String(PORT) },
        reuseExistingServer: !process.env.CI,
      },
});
