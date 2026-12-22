import express from "express";
import { health } from "@perfpilot/shared";
import { log } from "@perfpilot/config";

export function createApp(check: () => Promise<void>, github?: express.Router) {
  const app = express();
  app.disable("x-powered-by");
  if (github) app.use("/api/github", github);
  app.get("/health", (_req, res) => {
    res.json(health("api"));
  });
  app.get("/ready", async (_req, res) => {
    let timer: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        check(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("Timeout")), 3000);
        }),
      ]);
      res.json(health("api"));
    } catch (error) {
      log("api", "readiness_failed", error);
      res.status(503).json(health("api", false));
    } finally {
      clearTimeout(timer);
    }
  });
  app.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });
  return app;
}
