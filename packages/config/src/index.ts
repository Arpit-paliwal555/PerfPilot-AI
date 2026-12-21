import { isIPv6 } from "node:net";

function port(value: string | undefined, fallback: number) {
  if (value === undefined) return fallback;
  if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 65535)
    throw new Error("Invalid TCP port");
  return Number(value);
}
export function databaseUrl(env: NodeJS.ProcessEnv = process.env) {
  const value = env.DATABASE_URL;
  if (!value) throw new Error("Missing DATABASE_URL");
  const url = URL.parse(value);
  if (
    !url ||
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !url.hostname ||
    url.pathname.length < 2 ||
    url.port === "0" ||
    url.hash
  ) {
    throw new Error("Invalid or missing DATABASE_URL");
  }
  return value;
}
export function settings(env: NodeJS.ProcessEnv = process.env) {
  const host = env.REDIS_HOST ?? "127.0.0.1";
  if (!host || /[\s/@?#]/.test(host) || (host.includes(":") && !isIPv6(host))) {
    throw new Error("Invalid REDIS_HOST");
  }
  if (env.REDIS_PASSWORD !== undefined && !env.REDIS_PASSWORD.trim()) {
    throw new Error("Invalid REDIS_PASSWORD");
  }
  return {
    port: port(env.API_PORT, 4000),
    connection: {
      host,
      port: port(env.REDIS_PORT, 16379),
      password: env.REDIS_PASSWORD,
    },
  };
}
export function log(service: string, event: string, error?: unknown) {
  console.log(
    JSON.stringify({
      time: new Date().toISOString(),
      service,
      event,
      level: error ? "error" : "info",
      error: error instanceof Error ? error.name : undefined,
    }),
  );
}
