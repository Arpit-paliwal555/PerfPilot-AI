import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/browser",
  use: {
    baseURL: "http://127.0.0.1:3100",
    channel: process.env.BROWSER_CHANNEL,
  },
  webServer: {
    command:
      "node node_modules/next/dist/bin/next start apps/web -H 127.0.0.1 -p 3100",
    url: "http://127.0.0.1:3100/health",
    timeout: 60000,
  },
});
