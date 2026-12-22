import { spawn, execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { connect, type Socket } from "node:net";
import { createInterface } from "node:readline";
import { pin, approved } from "@perfpilot/config/dist/audit";

// The container has no external interfaces. This process alone chooses the
// destination. The relay carries opaque TLS bytes, never a caller-provided host.
export async function measure(repositoryId: string, target: string) {
  if (!approved(repositoryId, target)) throw new Error("Unapproved target");
  const address = await pin(target);
  const name = "perfpilot-" + randomUUID();
  const child = spawn(
    "docker",
    [
      "run",
      "--rm",
      "--pull=never",
      "--name",
      name,
      "--network=none",
      "--cap-drop=ALL",
      "--security-opt=no-new-privileges",
      "--read-only",
      "--tmpfs=/tmp:rw,nosuid,nodev,size=384m",
      "--memory=1536m",
      "--memory-swap=1536m",
      "--cpus=2",
      "--pids-limit=180",
      "--init",
      "--log-driver=none",
      "-i",
      "perfpilot-lighthouse:local",
    ],
    { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] },
  );
  const sockets = new Map<number, Socket>();
  return new Promise<unknown>((resolve, reject) => {
    let finished = false,
      bytes = 0,
      count = 0,
      report: unknown;
    const timer = setTimeout(fail, 95000);
    function fail() {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      child.kill();
      execFile(
        "docker",
        ["rm", "-f", name],
        { timeout: 8000, windowsHide: true },
        () => {},
      );
      for (const s of sockets.values()) s.destroy();
      reject(new Error("Isolated audit failed"));
    }
    const send = (data: unknown) => {
      if (finished) return;
      if (child.stdin.writableLength > 16 * 1024 * 1024) return fail();
      child.stdin.write(JSON.stringify(data) + "\n");
    };
    child.stderr.resume();
    child.on("error", fail);
    child.stdin.on("error", () => {
      if (!report) fail();
    });
    child.stdout.on("data", (b: Buffer) => {
      bytes += b.length;
      if (bytes > 48 * 1024 * 1024) fail();
    });
    child.on("close", (code) => {
      if (finished) return;
      if (code !== 0 || !report) return fail();
      finished = true;
      clearTimeout(timer);
      for (const s of sockets.values()) s.destroy();
      resolve(report);
    });
    const lines = createInterface({ input: child.stdout });
    lines.on("error", fail);
    lines.on("line", (line) => {
      if (finished) return;
      try {
        const msg = JSON.parse(line);
        if (msg.report) {
          if (report || line.length > 12 * 1024 * 1024) return fail();
          report = msg.report;
          return;
        }
        const id = msg.id;
        if (!address || !Number.isSafeInteger(id)) return fail();
        if (msg.end) {
          sockets.get(id)?.destroy();
          return;
        }
        if (typeof msg.data === "string") {
          sockets.get(id)?.write(Buffer.from(msg.data, "base64"));
          return;
        }
        if (++count > 128 || sockets.size >= 32 || sockets.has(id))
          return fail();
        const socket = connect({ host: address, port: 443, family: 4 });
        sockets.set(id, socket);
        socket.setTimeout(15000, () => socket.destroy());
        socket.on("error", () => socket.destroy());
        socket.on("data", (buf) => {
          bytes += buf.length;
          if (bytes > 48 * 1024 * 1024) return fail();
          send({ id, data: buf.toString("base64") });
        });
        socket.on("close", () => {
          sockets.delete(id);
          send({ id, end: true });
        });
      } catch {
        fail();
      }
    });
    send({ target });
  });
}
