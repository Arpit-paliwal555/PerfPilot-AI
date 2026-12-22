import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/browser",
  timeout: 60000,
  use: {
    baseURL: "http://127.0.0.1:3100",
    channel: process.env.BROWSER_CHANNEL,
  },
  webServer: {
    // Port 1 is blocked by fetch. Exercise the real server-side failure path.
    env: { API_URL: "http://127.0.0.1:1" },
    command:
      "node node_modules/next/dist/bin/next start apps/web -H 127.0.0.1 -p 3100",
    url: "http://127.0.0.1:3100/health",
    timeout: 60000,
  },
});
