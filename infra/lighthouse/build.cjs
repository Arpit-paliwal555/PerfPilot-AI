/* global require */
/* eslint-disable @typescript-eslint/no-require-imports */
// This program runs only inside a disposable, offline container.
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { json } = require("node:stream/consumers");
const process = require("node:process");
const { Buffer } = require("node:buffer");
const tar = require("/usr/local/lib/node_modules/npm/node_modules/tar");
function linted(bytes, target) {
  try {
    return JSON.parse(bytes.toString()).some(
      (item) =>
        item.filePath === "/tmp/" + target && item.messages.length === 0,
    );
  } catch {
    return false;
  }
}
async function build() {
  const { files, packages, framework, check, target, atlas } = await json(
    process.stdin,
  );
  for (const [name, data] of Object.entries(files)) {
    if (
      !path.resolve(name).startsWith("/tmp/") ||
      name.split("/").some((x) => x.startsWith(".") || x === "node_modules")
    )
      throw Error();
    fs.mkdirSync(path.dirname(name), { recursive: true });
    fs.writeFileSync(name, Buffer.from(data, "base64"), { flag: "wx" });
  }
  for (const [index, dir] of packages.entries()) {
    if (!/^node_modules\/[\w@./-]+$/.test(dir) || dir.includes(".."))
      throw Error();
    fs.mkdirSync(dir, { recursive: true });
    tar.x({
      file: "/input/" + index + ".tgz",
      sync: true,
      cwd: dir,
      strip: 1,
      filter: (_, entry) => ["Directory", "File"].includes(entry.type),
    });
  }
  const next = framework === "Next.js";
  const cli = next
    ? "node_modules/next/dist/bin/next"
    : "node_modules/vite/bin/vite.js";
  const args =
    check === "typecheck"
      ? [
          "node_modules/typescript/bin/tsc",
          "--noEmit",
          "--noCheck",
          "false",
          ...(/\.jsx?$/.test(target) ? ["--allowJs", "--checkJs"] : []),
          "--pretty",
          "false",
          "--listFiles",
          "-p",
          "tsconfig.json",
        ]
      : check === "lint"
        ? [
            "node_modules/eslint/bin/eslint.js",
            "--max-warnings=0",
            "--format",
            "json",
            ".",
            target,
          ]
        : check === "project"
          ? ["--test", "--test-reporter=tap"]
          : [cli, "build"];
  const result = spawnSync(process.execPath, args, {
    timeout: 90000,
    maxBuffer: 1024 * 1024,
    env: {
      ...process.env,
      NEXT_TELEMETRY_DISABLED: "1",
      NODE_OPTIONS: "--max-old-space-size=512",
    },
  });
  const log = check
    ? {
        exit: result.status,
        timeout: result.error?.code === "ETIMEDOUT",
        overflow: result.error?.code === "ENOBUFS",
        included: (atlas ? [target, "src/app/layout.tsx"] : [target]).every(
          (target) =>
            check === "typecheck"
              ? result.stdout
                  ?.toString()
                  .split(/\r?\n/)
                  .includes("/tmp/" + target)
              : check === "lint"
                ? linted(result.stdout, target)
                : true,
        ),
        stdout: result.stdout?.toString().slice(-16384) ?? "",
        stderr: result.stderr?.toString().slice(-16384) ?? "",
      }
    : undefined;
  if (check && (check !== "build" || result.status !== 0)) {
    process.stdout.write(JSON.stringify({ log }));
    return;
  }
  if (result.status !== 0) throw Error();
  const root = next ? "out" : "dist";
  if (check && !fs.existsSync(root)) {
    process.stdout.write(JSON.stringify({ log }));
    return;
  }
  const out = Object.create(null);
  let total = 0;
  for (const file of fs.readdirSync(root, { recursive: true })) {
    const full = path.join(root, file);
    if (
      !fs.lstatSync(full).isFile() ||
      !fs.realpathSync(full).startsWith("/tmp/" + root + "/")
    )
      continue;
    if (
      !/^[\w@./ -]+\.(?:html|css|m?js|json|txt|svg|ico|png|webp|jpe?g|avif|gif|woff2?|ttf)$/i.test(
        file,
      )
    )
      continue;
    total += fs.statSync(full).size;
    if (total > 20000000) throw Error();
    out["/" + file] = fs.readFileSync(full, "base64");
  }
  if (!check && !out["/index.html"]) throw Error();
  process.stdout.write(JSON.stringify(check ? { log, assets: out } : out));
}
build().catch(() => process.exit(1));
