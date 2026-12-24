import { createHash, randomUUID } from "node:crypto";
import { spawn, execFile } from "node:child_process";
import { chmod, mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { z } from "zod";

export const snapshotSchema = z.strictObject({
  files: z.record(z.string(), z.string()),
  framework: z.enum(["React", "Next.js"]),
});
export type Snapshot = z.infer<typeof snapshotSchema>;
export class BuildError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BuildError";
  }
}
const dependency = z.object({
  os: z.array(z.string()).optional(),
  cpu: z.array(z.string()).optional(),
  libc: z.array(z.string()).optional(),
  resolved: z.string(),
  integrity: z.string().regex(/^sha512-[A-Za-z0-9+/]{86}==$/),
});
export function dependencies({ files, framework }: Snapshot) {
  const decode = (name: string) =>
    JSON.parse(
      Buffer.from(files[name] ?? "", "base64").toString("utf8"),
    ) as unknown;
  try {
    const lock = z
      .object({
        lockfileVersion: z.union([z.literal(2), z.literal(3)]),
        packages: z.record(z.string(), z.unknown()),
      })
      .parse(decode("package-lock.json"));
    const packages = Object.entries(lock.packages).filter(
      ([name]) => name !== "",
    );
    if (packages.length > 1500) throw Error();
    const required = framework === "React" ? "vite" : "next";
    if (!Object.hasOwn(lock.packages, "node_modules/" + required))
      throw Error();
    const supported = (list: string[] | undefined, v: string) =>
      !list ||
      (!list.includes("!" + v) &&
        (list.includes(v) || list.every((x) => x.startsWith("!"))));
    return packages.flatMap(([dir, item]) => {
      if (
        dir.length > 500 ||
        !/^node_modules\/(?:@[\w.-]+\/)?[\w.-]+(?:\/node_modules\/(?:@[\w.-]+\/)?[\w.-]+)*$/.test(
          dir,
        ) ||
        dir.includes("..") ||
        dir.split("/").some((s) => s.startsWith("."))
      )
        throw Error();
      const p = dependency.parse(item);
      const u = new URL(p.resolved);
      if (
        u.origin !== "https://registry.npmjs.org" ||
        u.username ||
        u.password ||
        u.search ||
        u.hash ||
        !/^\/(?:@[\w.-]+\/)?[\w.-]+\/-\/[\w.+-]+\.tgz$/.test(u.pathname)
      )
        throw Error();
      if (
        !supported(p.os, "linux") ||
        !supported(p.cpu, "x64") ||
        !supported(p.libc, "glibc")
      )
        return [];
      return [{ dir, url: u.href, integrity: p.integrity }];
    });
  } catch {
    throw new BuildError(
      "Use a root npm lockfile (v2 or v3) with integrity-pinned registry packages and Vite or Next.js.",
    );
  }
}

export async function prepare(snapshot: Snapshot, dir: string) {
  const list = dependencies(snapshot);
  let index = 0,
    total = 0;
  const stop = new AbortController();
  const deadline = AbortSignal.timeout(150000);
  const tasks = Array.from({ length: 8 }, async () => {
    while (index < list.length && !stop.signal.aborted) {
      const n = index++,
        pkg = list[n]!;
      const response = await fetch(pkg.url, {
        redirect: "error",
        signal: AbortSignal.any([
          stop.signal,
          deadline,
          AbortSignal.timeout(40000),
        ]),
      });
      if (!response.ok || !response.body) throw Error();
      const chunks: Buffer[] = [];
      let bytes = 0;
      const hash = createHash("sha512");
      const reader = response.body.getReader();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        total += value.length;
        bytes += value.length;
        if (total > 240_000_000 || bytes > 90_000_000) throw Error();
        hash.update(value);
        chunks.push(Buffer.from(value));
      }
      if ("sha512-" + hash.digest("base64") !== pkg.integrity) throw Error();
      await writeFile(join(dir, n + ".tgz"), Buffer.concat(chunks), {
        flag: "wx",
        mode: 0o644,
      });
    }
  });
  try {
    await Promise.all(tasks);
  } catch (error) {
    stop.abort();
    await Promise.allSettled(tasks);
    if (error instanceof Error && error.name === "TimeoutError")
      throw new SandboxTimeout();
    throw new BuildError(
      "Dependency verification failed. Check npm availability and lockfile integrity.",
    );
  }
  return list.map((x) => x.dir);
}

export class SandboxTimeout extends Error {}
export async function isolated(
  input: Buffer,
  dir?: string,
  smoke: boolean | "atlas" = false,
) {
  const name = "perfpilot-" + randomUUID();
  const script = await readFile(
    join(
      __dirname,
      "../../../infra/lighthouse",
      dir ? "build.cjs" : "static.mjs",
    ),
    "utf8",
  );
  const args = [
    "run",
    "--rm",
    "--name",
    name,
    "--pull=never",
    "--privileged=false",
    "--network=none",
    "--ipc=private",
    "--ulimit=nofile=1024:1024",
    ...[
      "HTTP_PROXY",
      "HTTPS_PROXY",
      "NO_PROXY",
      "FTP_PROXY",
      "ALL_PROXY",
    ].flatMap((k) => ["-e", k + "=", "-e", k.toLowerCase() + "="]),
    "--cap-drop=ALL",
    "--security-opt=no-new-privileges",
    "--read-only",
    "--tmpfs=/tmp:rw,nosuid,nodev,exec,size=768m",
    "--memory=1536m",
    "--memory-swap=1536m",
    "--cpus=2",
    "--pids-limit=180",
    "--init",
    "--log-driver=none",
    "--user=node",
    "-e",
    "HOME=/tmp",
    "--entrypoint=node",
    "-i",
  ];
  if (smoke === "atlas") args.push("-e", "PERFPILOT_ATLAS=1");
  if (smoke) args.push("-e", "PERFPILOT_SMOKE=1");
  if (dir)
    args.push(
      "--mount",
      "type=bind,source=" + dir + ",target=/input,readonly",
      "-w",
      "/tmp",
    );
  args.push(
    dir
      ? "node:24-bookworm-slim"
      : smoke
        ? "perfpilot-regression:local"
        : "perfpilot-lighthouse:local",
    dir ? "--input-type=commonjs" : "--input-type=module",
    "-e",
    script,
  );
  return new Promise<Buffer>((resolve, reject) => {
    const child = spawn("docker", args, {
      windowsHide: true,
      stdio: ["pipe", "pipe", "ignore"],
    });
    let timedOut = false;
    const timer = setTimeout(
      () => {
        timedOut = true;
        fail();
      },
      dir ? 145000 : 110000,
    );
    let size = 0,
      finished = false;
    const chunks: Buffer[] = [];
    function fail() {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      child.kill();
      execFile(
        "docker",
        ["rm", "-f", name],
        { windowsHide: true, timeout: 10000 },
        () => {},
      );
      reject(
        timedOut
          ? new SandboxTimeout("Sandbox deadline exceeded")
          : new BuildError(
              dir
                ? "Offline build failed. Check dependencies, the standard output directory and Docker resources."
                : "Lighthouse could not measure the isolated page.",
            ),
      );
    }
    child.on("error", fail);
    child.stdin.on("error", fail);
    child.stdout.on("error", fail);
    child.stdout.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > (dir ? 28_000_000 : 12_000_000)) return fail();
      chunks.push(chunk);
    });
    child.on("close", (code) => {
      if (finished) return;
      if (code !== 0 || !size) return fail();
      finished = true;
      clearTimeout(timer);
      resolve(Buffer.concat(chunks));
    });
    child.stdin.end(input);
  });
}

export async function auditBuild(
  snapshot: Snapshot,
  verify: () => Promise<void>,
  progress: (label: string) => Promise<void>,
) {
  await progress("Verifying locked dependencies");
  const dir = await mkdtemp(join(tmpdir(), "perfpilot-"));
  try {
    const packages = await prepare(snapshot, dir);
    if (process.platform !== "win32") await chmod(dir, 0o755);
    await verify();
    await progress("Building the selected commit offline");
    const dist = await isolated(
      Buffer.from(JSON.stringify({ ...snapshot, packages })),
      dir,
    );
    const assets = z
      .record(z.string(), z.string())
      .parse(JSON.parse(dist.toString()));
    if (!assets["/index.html"])
      throw new BuildError("No static landing page found.");
    await verify();
    await progress("Measuring the isolated page with Lighthouse");
    return JSON.parse((await isolated(dist)).toString()) as unknown;
  } finally {
    await rm(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}
