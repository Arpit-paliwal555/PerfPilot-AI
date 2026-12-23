import { URL } from "node:url";
import { json } from "node:stream/consumers";
import { createServer } from "node:http";
import process from "node:process";
import { Buffer } from "node:buffer";
import { setTimeout } from "node:timers";
import lighthouse from "lighthouse";
import { launch } from "chrome-launcher";

const files = await json(process.stdin);
const types = {
  html: "text/html",
  js: "application/javascript",
  mjs: "application/javascript",
  css: "text/css",
  svg: "image/svg+xml",
  png: "image/png",
  webp: "image/webp",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  woff2: "font/woff2",
  json: "application/json",
  avif: "image/avif",
};
const server = createServer((req, res) => {
  const path = req.url === "/" ? "/index.html" : req.url.split("?")[0];
  if (!Object.hasOwn(files, path)) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader(
    "content-type",
    types[path.split(".").at(-1)] || "application/octet-stream",
  );
  res.end(Buffer.from(files[path], "base64"));
});
setTimeout(() => process.exit(1), 95000).unref();
await new Promise((resolve) => server.listen(8443, "127.0.0.1", resolve));
if (process.env.PERFPILOT_SMOKE === "1") {
  const { chromium } = await import("playwright-core");
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 800 },
      serviceWorkers: "block",
    });
    const origin = "http://127.0.0.1:8443";
    const errors = new Set();
    page.on("console", (m) => {
      if (m.type() === "error") errors.add("console");
    });
    page.on("pageerror", () => errors.add("exception"));
    page.on("requestfailed", () => errors.add("request"));
    page.on("response", (r) => {
      if (r.status() >= 400) errors.add("http");
    });
    await page.route("**/*", (route) =>
      new URL(route.request().url()).origin === origin
        ? route.continue()
        : route.abort(),
    );
    const response = await page.goto(origin + "/", {
      waitUntil: "networkidle",
      timeout: 20000,
    });
    if (!response?.ok() || page.url() !== origin + "/")
      errors.add("navigation");
    if (!(await page.locator("body").innerText({ timeout: 5000 })).trim())
      errors.add("empty");
    const button = page
      .locator("button[aria-controls][aria-expanded=false]")
      .first();
    let interaction = "unsupported";
    if (await button.count()) {
      const id = await button.getAttribute("aria-controls");
      if (id && /^[a-zA-Z][a-zA-Z0-9_-]{0,79}$/.test(id)) {
        const region = page.locator("#" + id);
        const control = page.locator('button[aria-controls="' + id + '"]');
        try {
          if (await region.isVisible()) throw Error();
          await control.press("Enter", { timeout: 5000 });
          await region.waitFor({ state: "visible", timeout: 5000 });
          if (
            (await control.getAttribute("aria-expanded", { timeout: 5000 })) !==
            "true"
          )
            throw Error();
          await control.press("Space", { timeout: 5000 });
          await region.waitFor({ state: "hidden", timeout: 5000 });
          if (
            (await control.getAttribute("aria-expanded", { timeout: 5000 })) !==
            "false"
          )
            throw Error();
          interaction = "passed";
        } catch (e) {
          interaction = e.name === "TimeoutError" ? "timed out" : "failed";
        }
      }
    }
    process.stdout.write(JSON.stringify({ errors: [...errors], interaction }));
  } catch (error) {
    process.stdout.write(
      JSON.stringify({
        errors: ["navigation"],
        interaction: error.name === "TimeoutError" ? "timed out" : "failed",
      }),
    );
  } finally {
    await browser.close();
    server.close();
  }
} else {
  const chrome = await launch({
    chromeFlags: [
      "--headless=new",
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--no-proxy-server",
      "--disable-background-networking",
      "--host-resolver-rules=MAP repository.test 127.0.0.1:8443, MAP * ~NOTFOUND",
    ],
  });
  try {
    const r = await lighthouse("http://repository.test/", {
      port: chrome.port,
      onlyCategories: ["performance"],
      logLevel: "silent",
      maxWaitForLoad: 30000,
    });
    process.stdout.write(JSON.stringify(r.lhr));
  } finally {
    await chrome.kill();
    server.close();
  }
}
