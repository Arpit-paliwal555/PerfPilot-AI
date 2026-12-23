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
