import { defineConfig } from "@playwright/test";

const port = 4318;

export default defineConfig({
  testMatch: "*.spec.mjs",
  // CI gives each of these its own machines. A new file goes to `pages`.
  projects: [
    { name: "hosts", testMatch: "browser.spec.mjs" },
    { name: "pages", testIgnore: "browser.spec.mjs" },
  ],
  outputDir: "../node_modules/.cache/playwright",
  // Pages share one clipboard, so hosts can't be tested in parallel.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  timeout: 20_000,
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    // An installed browser, so nothing is downloaded.
    channel: process.env.E2E_BROWSER_CHANNEL ?? "chrome",
    permissions: ["clipboard-read", "clipboard-write"],
  },
  webServer: {
    command: "node serve.mjs",
    env: { PORT: String(port) },
    url: `http://127.0.0.1:${port}/starlight/`,
  },
});
