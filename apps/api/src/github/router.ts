import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import { createHash, randomBytes } from "node:crypto";
import { parse } from "cookie";
import { z } from "zod";
import type { GitHubSession } from "@perfpilot/shared";
import { log } from "@perfpilot/config";
import type { AppConfig } from "./config";
import {
  AccessError,
  authorize,
  selection,
  type Provider,
  type Session,
} from "./domain";
import { githubProvider } from "./provider";
import type { Store } from "./store";
import { validSignature, revocation } from "./webhook";
import { sessionDigest } from "./credentials";
import { auditRoutes, type AuditServices } from "../audits";

const random = () => randomBytes(32).toString("base64url");
const base = "/api/github";
const key = (req: Request, name: string) =>
  parse(req.headers.cookie ?? "")[name] ?? "";
const limit = async <T>(job: Promise<T>) => {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      job,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new AccessError(503)), 24000);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
};
export function githubRouter(
  store: Store,
  config?: AppConfig,
  source?: Provider,
  audits?: AuditServices,
) {
  const router = express.Router();
  const sessionId = (req: Request) => sessionDigest(key(req, "pp_session"));
  const pending = new Map<
    string,
    { state: string; verifier: string; expires: number }
  >();
  const provider = source ?? (config && githubProvider(config));
  const options = {
    path: base,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: config?.web.startsWith("https:") ?? false,
  };
  async function current(req: Request) {
    if (config && /^[\w-]{43}$/.test(key(req, "pp_session")))
      return store.session(sessionId(req), config.tokenKey);
  }
  async function requireSession(req: Request) {
    const session = await current(req);
    if (!session || session.expires <= Date.now()) throw new AccessError(401);
    return session;
  }
  router.use((req, res, next) => {
    res.set({ "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
    for (const [id, entry] of pending)
      if (entry.expires <= Date.now()) pending.delete(id);
    if (
      req.method === "POST" &&
      req.path !== "/webhook" &&
      (!config || req.get("origin") !== config.web)
    ) {
      res.status(403).json({ error: 403 });
      return;
    }
    next();
  });
  router.get("/session", async (req, res) => {
    const state: GitHubSession = {
      configured: !!config,
      user: (await current(req))?.user ?? null,
      installUrl: config
        ? `https://github.com/apps/${config.slug}/installations/new`
        : undefined,
    };
    res.json(state);
  });
  if (!config || !provider) return router;
  if (audits)
    router.use(
      auditRoutes(
        audits,
        store,
        provider,
        config.tokenKey,
        requireSession,
        sessionId,
      ),
    );
  router.get("/start", (_req, res) => {
    if (pending.size >= 1000) {
      res.sendStatus(429);
      return;
    }
    const binding = random(),
      state = random(),
      verifier = random();
    pending.set(binding, { state, verifier, expires: Date.now() + 600000 });
    res.cookie("pp_oauth", binding, { ...options, maxAge: 600000 });
    const params = new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: config.callback,
      state,
      code_challenge_method: "S256",
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    });
    res.redirect("https://github.com/login/oauth/authorize?" + params);
  });
  router.get("/callback", async (req, res) => {
    const binding = key(req, "pp_oauth");
    const flow = pending.get(binding);
    pending.delete(binding);
    res.clearCookie("pp_oauth", options);
    const fail = () => res.redirect(config.web + "/auth?failed=1");
    if (
      !flow ||
      req.query.state !== flow.state ||
      typeof req.query.code !== "string" ||
      !req.query.code ||
      req.query.code.length > 512
    )
      return fail();
    try {
      const session = await limit(
        provider.login(req.query.code, flow.verifier),
      );
      const id = random();
      await store.login(
        session.user,
        session,
        sessionDigest(id),
        config.tokenKey,
        sessionId(req),
      );
      res.cookie("pp_session", id, {
        ...options,
        maxAge: session.expires - Date.now(),
      });
      res.redirect(config.web + "/dashboard/repositories");
    } catch {
      log("api", "github_login_failed", new AccessError(401));
      fail();
    }
  });
  router.post("/logout", async (req, res) => {
    await store.logout(sessionId(req));
    res.clearCookie("pp_session", options).sendStatus(204);
  });
  router.post(
    "/disconnect",
    express.json({ limit: "2kb", inflate: false }),
    async (req, res) => {
      const session = await requireSession(req);
      const choice = z
        .union([
          z.object({ repositoryId: selection.shape.id }).strict(),
          z.object({ account: z.literal(true) }).strict(),
        ])
        .parse(req.body);
      const repositoryId =
        "repositoryId" in choice ? choice.repositoryId : undefined;
      await store.disconnect(session.user.id, repositoryId);
      if (!repositoryId) res.clearCookie("pp_session", options);
      res.sendStatus(204);
    },
  );
  router.post(
    "/webhook",
    express.raw({ type: "application/json", limit: "2mb", inflate: false }),
    async (req, res) => {
      const delivery = req.get("x-github-delivery");
      if (
        !Buffer.isBuffer(req.body) ||
        !validSignature(
          req.body,
          req.get("x-hub-signature-256") ?? "",
          config.webhookSecret,
        )
      ) {
        res.sendStatus(401);
        return;
      }
      if (!delivery || !z.uuid().safeParse(delivery).success) {
        res.sendStatus(400);
        return;
      }
      const change = revocation(
        req.get("x-github-event") ?? "",
        JSON.parse(req.body.toString("utf8")),
      );
      await store.delivery(delivery, change);
      res.sendStatus(204);
    },
  );
  async function assertActive(req: Request, session: Session) {
    if ((await requireSession(req)).user.id !== session.user.id)
      throw new AccessError(401);
  }
  router.get("/repositories", async (req, res) => {
    const session = await requireSession(req);
    const available = await limit(provider.discover(session));
    const result = await store.read(session.user.id, available);
    if (audits && result.selected.length) {
      const latest = await audits.db.audit.findMany({
        where: {
          userId: session.user.id,
          target: { not: null },
          repositoryId: { in: result.selected.map((r) => r.id) },
        },
        select: {
          repositoryId: true,
          commit: true,
          createdAt: true,
          score: true,
          status: true,
        },
        orderBy: { createdAt: "desc" },
        distinct: ["repositoryId", "commit"],
      });
      for (const repo of result.selected) {
        const row = latest.find(
          (r) => r.repositoryId === repo.id && r.commit === repo.commit,
        );
        if (row)
          repo.latestAudit = {
            createdAt: row.createdAt.toISOString(),
            score: row.score,
            status: row.status,
          };
      }
    }
    await assertActive(req, session);
    res.json(result);
  });
  router.post(
    "/repositories",
    express.json({ limit: "2kb", inflate: false }),
    async (req, res) => {
      const session = await requireSession(req);
      const wanted = selection.parse(req.body);
      const repo = await limit(authorize(provider, session, wanted));
      await assertActive(req, session);
      await store.save(session.user.id, repo, sessionId(req));
      res.json(repo);
    },
  );
  router.use(
    async (
      error: unknown,
      req: Request,
      res: Response,
      _next: NextFunction,
    ) => {
      void _next;
      if (error instanceof Error && "type" in error) {
        if (error.type === "entity.too.large") {
          res.status(413).json({ error: 413 });
          return;
        }
        if (
          error.type === "encoding.unsupported" ||
          error.type === "charset.unsupported"
        ) {
          res.status(415).json({ error: 415 });
          return;
        }
      }
      const status =
        error instanceof AccessError
          ? error.status
          : error instanceof z.ZodError || error instanceof SyntaxError
            ? 400
            : 503;
      if (status === 401) {
        await store
          .logout(sessionId(req))
          .catch(() =>
            log("api", "session_cleanup_failed", new AccessError(503)),
          );
        res.clearCookie("pp_session", options);
      }
      if (status === 503)
        log("api", "github_unavailable", new AccessError(503));
      res.status(status).json({ error: status });
    },
  );
  return router;
}
