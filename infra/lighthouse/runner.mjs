import process from "node:process";
import { URL } from "node:url";
import { Buffer } from "node:buffer";
import { setTimeout } from "node:timers";
import { createServer } from "node:net";
import { createServer as http } from "node:http";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import lighthouse from "lighthouse";
import { launch } from "chrome-launcher";

const send = (event) => process.stdout.write(JSON.stringify(event) + "\n");
const input = createInterface({ input: process.stdin });
const sockets = new Map();
let next = 0;
const sample = "http://sample.test/";
async function run(target) {
  const url = new URL(target);
  const server =
    target === sample
      ? http((req, res) => {
          if (req.url !== "/") {
            res.writeHead(404);
            res.end();
            return;
          }
          res.setHeader("Content-Type", "text/html");
          res.end(readFileSync("sample.html"));
        })
      : createServer((socket) => {
          const id = ++next;
          sockets.set(id, socket);
          send({ id });
          socket.on("data", (chunk) =>
            send({ id, data: chunk.toString("base64") }),
          );
          socket.on("error", () => socket.destroy());
          socket.on("close", () => {
            sockets.delete(id);
            send({ id, end: true });
          });
        });
  await new Promise((resolve) => server.listen(8443, "127.0.0.1", resolve));
  const chrome = await launch({
    chromeFlags: [
      "--headless=new",
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--disable-quic",
      "--no-proxy-server",
      "--disable-background-networking",
      "--host-resolver-rules=MAP " +
        url.hostname +
        " 127.0.0.1:8443, MAP * ~NOTFOUND",
    ],
  });
  try {
    const result = await lighthouse(target, {
      port: chrome.port,
      onlyCategories: ["performance"],
      logLevel: "silent",
      maxWaitForLoad: 30000,
    });
    if (!result?.lhr) throw new Error();
    send({ report: result.lhr });
  } finally {
    await chrome.kill();
    server.close();
    input.close();
    process.stdin.destroy();
  }
}
let started = false;
input.on("line", (line) => {
  const event = JSON.parse(line);
  if (!started) {
    started = true;
    run(event.target).catch(() => process.exit(1));
    return;
  }
  const socket = sockets.get(event.id);
  if (event.end) socket?.destroy();
  else socket?.write(Buffer.from(event.data, "base64"));
});
setTimeout(() => process.exit(1), 80000).unref();
