function port(value: string | undefined, fallback: number) {
  if (value === undefined) return fallback;
  if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 65535)
    throw new Error("Invalid TCP port");
  return Number(value);
}
export function settings(env: NodeJS.ProcessEnv = process.env) {
  return {
    port: port(env.API_PORT, 4000),
    connection: {
      host: env.REDIS_HOST ?? "127.0.0.1",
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
