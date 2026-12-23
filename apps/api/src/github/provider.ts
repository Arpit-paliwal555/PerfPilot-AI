import { z } from "zod";
import { readProject, readSnapshot } from "./source";
import type { GitHubRepository } from "@perfpilot/shared";
import type { AppConfig } from "./config";
import { AccessError, type Provider, type Session } from "./domain";

const id = z.number().int().positive().transform(String);
const owner = z.object({
  id,
  login: z.string().regex(/^[a-zA-Z0-9-]+$/),
  type: z.string().optional(),
});
const repository = z.object({
  id,
  owner,
  name: z.string().regex(/^[a-zA-Z0-9_.-]+$/),
  permissions: z
    .object({ pull: z.boolean(), admin: z.boolean().optional() })
    .optional(),
});
const installation = z.object({
  id,
  app_id: id,
  account: owner.nullable(),
  suspended_at: z.string().nullable(),
  repository_selection: z.enum(["all", "selected"]).optional(),
});
const sha = z.string().regex(/^[a-f0-9]{40}$/);
type RequestGitHub = (
  token: string,
  route: string,
  params?: Record<string, unknown>,
) => Promise<unknown>;

function controls(userId: string, repo: z.infer<typeof repository>) {
  return (
    repo.permissions?.pull === true &&
    (repo.owner.id === userId || repo.permissions.admin === true)
  );
}

export async function pages<T>(fetchPage: (page: number) => Promise<T[]>) {
  const all: T[] = [];
  for (let page = 1; page <= 20; page++) {
    const rows = await fetchPage(page);
    all.push(...rows);
    if (rows.length < 100) return all;
  }
  throw new AccessError(429);
}

export function githubProvider(
  config: AppConfig,
  transport: typeof fetch = fetch,
): Provider {
  const request: RequestGitHub = async (token, route, params = {}) => {
    const { Octokit } = await import("@octokit/core");
    const client = new Octokit({
      auth: token,
      log: { debug() {}, info() {}, warn() {}, error() {} },
      request: { fetch: transport },
    });
    try {
      const res = await client.request(route, {
        ...params,
        request: { signal: AbortSignal.timeout(8000), redirect: "error" },
      });
      return res.data;
    } catch (e) {
      const status = typeof e === "object" && e && "status" in e ? e.status : 0;
      if (status === 401 || status === 403 || status === 429)
        throw new AccessError(status);
      if (status === 404) throw new AccessError(403);
      if (status === 409 || status === 422) throw new AccessError(422);
      throw new AccessError(503);
    }
  };
  async function identity(token: string) {
    const { id, login } = owner.parse(await request(token, "GET /user"));
    return { id, login };
  }
  async function discover({ token, user }: Session) {
    const deadline = Date.now() + 15000;
    function checkDeadline() {
      if (Date.now() >= deadline) throw new AccessError(503);
    }
    if ((await identity(token)).id !== user.id) throw new AccessError(403);
    const installs = await pages(async (page) => {
      checkDeadline();
      return z.object({ installations: z.array(installation) }).parse(
        await request(token, "GET /user/installations", {
          per_page: 100,
          page,
        }),
      ).installations;
    });
    const repos: GitHubRepository[] = [];
    for (const item of installs) {
      if (
        item.suspended_at ||
        item.app_id !== String(config.appId) ||
        !item.account
      )
        continue;
      const rows = await pages(async (page) => {
        checkDeadline();
        return z
          .object({ repositories: z.array(repository) })
          .parse(
            await request(
              token,
              "GET /user/installations/{installation_id}/repositories",
              { installation_id: item.id, page, per_page: 100 },
            ),
          ).repositories;
      });
      for (const repo of rows) {
        if (repo.owner.id !== item.account.id || !controls(user.id, repo))
          continue;
        repos.push({
          id: repo.id,
          ownerId: item.account.id,
          installationId: item.id,
          name: repo.owner.login + "/" + repo.name,
        });
      }
    }
    return repos;
  }
  return {
    async login(code, verifier) {
      const response = await transport(
        "https://github.com/login/oauth/access_token",
        {
          method: "POST",
          redirect: "error",
          signal: AbortSignal.timeout(8000),
          headers: {
            accept: "application/json",
            "content-type": "application/json",
          },
          body: JSON.stringify({
            client_id: config.clientId,
            client_secret: config.clientSecret,
            redirect_uri: config.callback,
            code,
            code_verifier: verifier,
          }),
        },
      );
      if (!response.ok) throw new AccessError(401);
      const { access_token, expires_in } = z
        .object({
          access_token: z.string().min(1),
          expires_in: z.number().positive().optional(),
        })
        .parse(await response.json());
      return {
        user: await identity(access_token),
        token: access_token,
        expires: Date.now() + 1000 * Math.min(expires_in ?? 3600, 3600),
      };
    },
    discover,
    draftRequest: request,
    async inspect(session, repo, investigation) {
      const [account, name] = repo.name.split("/");
      const path = { owner: account, repo: name };
      const details = repository
        .extend({ default_branch: z.string().min(1), private: z.boolean() })
        .parse(await request(session.token, "GET /repos/{owner}/{repo}", path));
      if (
        details.id !== repo.id ||
        details.owner.id !== repo.ownerId ||
        !controls(session.user.id, details) ||
        details.owner.login + "/" + details.name !== repo.name
      )
        throw new AccessError(403);
      const { createAppAuth } = await import("@octokit/auth-app");
      const auth = createAppAuth({
        appId: config.appId,
        privateKey: config.privateKey,
      });
      const jwt = (await auth({ type: "app" })).token;
      const current = installation.parse(
        await request(jwt, "GET /repos/{owner}/{repo}/installation", path),
      );
      if (
        current.id !== repo.installationId ||
        current.account?.id !== repo.ownerId ||
        current.suspended_at ||
        current.app_id !== String(config.appId)
      )
        throw new AccessError(403);
      const grant = z.object({ token: z.string().min(1) }).parse(
        await request(
          jwt,
          "POST /app/installations/{installation_id}/access_tokens",
          {
            installation_id: current.id,
            repository_ids: [Number(repo.id)],
            permissions: { contents: "read" },
          },
        ),
      );
      const commit = investigation
        ? sha.parse(investigation.commit)
        : z
            .object({ object: z.object({ sha, type: z.literal("commit") }) })
            .parse(
              await request(
                grant.token,
                "GET /repos/{owner}/{repo}/git/ref/heads/{branch}",
                { ...path, branch: details.default_branch },
              ),
            ).object.sha;
      const get = (route: string, params: Record<string, string>) =>
        request(grant.token, "GET /repos/{owner}/{repo}/git/" + route, {
          ...path,
          ...params,
        });
      const project = await readProject(commit, get, investigation?.visit);
      if (investigation?.snapshot)
        investigation.snapshot(await readSnapshot(commit, get));
      return {
        ...repo,
        commit,
        ...project,
        defaultBranch: details.default_branch,
        isPrivate: details.private,
        accountType: current.account.type,
        repositorySelection: current.repository_selection,
      };
    },
  };
}
