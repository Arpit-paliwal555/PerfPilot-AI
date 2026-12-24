import { isDeepStrictEqual } from "node:util";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import {
  eligible,
  compare,
  type ExperimentView,
  type PatchReview,
  type RegressionView,
} from "@perfpilot/shared";
import { AccessError, matches } from "./github/domain";
import { sendDraft } from "./github/draft";
import { readPatch, review } from "./ai/optimization";
import { apply, reject } from "./ai/patch";
import type { RequestContext } from "./ai/service";
import { history } from "./experiments";
import { testsFor } from "./regression";

export const approval = z.strictObject({
  findingId: z.string().cuid(),
  digest: z.string().regex(/^[0-9a-f]{64}$/),
  approveBranchAndDraft: z.literal(true),
});
export function verifiedEvidence(summary: unknown, completed: number) {
  const s = summary as ExperimentView["summary"];
  if (
    completed !== 6 ||
    s?.conclusion !== "Verified improvement" ||
    !Array.isArray(s.checks) ||
    !s.checks.every(Boolean) ||
    !eligible(s.checks) ||
    !Array.isArray(s.samples) ||
    !s.samples.every(Boolean)
  )
    return false;
  const result = compare(s.samples);
  return (
    result.conclusion === s.conclusion &&
    isDeepStrictEqual(result.comparison, s.comparison)
  );
}
export function publishable(p: PatchReview, e?: ExperimentView) {
  return (
    p.applied &&
    e?.revision === p.revision &&
    e.status === "SUCCEEDED" &&
    verifiedEvidence(e.summary, e.completed)
  );
}
export function describe(
  p: PatchReview,
  e: ExperimentView,
  hypothesis: string,
  repository: string,
  base: string,
  findingId: string,
) {
  const s = e.summary!;
  const title = "perf: " + p.plan.replace(/\.$/, "");
  const body = [
    "## Performance problem",
    p.rule + " at `" + p.path + ":" + p.line + "`",
    "## Root cause hypothesis",
    hypothesis,
    "## Change",
    p.plan + " " + p.explanation,
    "## Files modified",
    "- `" + p.path + "`",
    "## Risks",
    p.risk,
    "## " + s.conclusion,
    "Three matched pairs (AB, BA, AB), cold Lighthouse runs on / with the same browser configuration. Medians below. Practical thresholds and spread checks only. No statistical significance or field impact claimed.",
    "Metric | Original | Modified\n---|---:|---:\n" +
      s.comparison
        .map((r) => [r.metric, r.baseline, r.candidate].join(" | "))
        .join("\n"),
    "## Functional checks",
    s.checks
      .map(
        (c) =>
          "- " +
          c.variant +
          " " +
          c.check +
          ": " +
          c.status +
          " (" +
          c.ms +
          " ms)",
      )
      .join("\n"),
    "## Evidence",
    "[Original source](https://github.com/" +
      repository +
      "/blob/" +
      p.commit +
      "/" +
      p.path +
      "#L" +
      p.line +
      ")",
    "PerfPilot experiment `" + e.id + "` (authorized access required).",
    ...(process.env.WEB_ORIGIN?.startsWith("https://")
      ? [
          "[Test results and comparisons](" +
            new URL(process.env.WEB_ORIGIN).origin +
            "/dashboard/tests?findingId=" +
            findingId +
            ")",
        ]
      : []),
  ].join("\n\n");
  const digest = createHash("sha256")
    .update(
      JSON.stringify([
        p.id,
        p.revision,
        p.commit,
        p.path,
        p.before,
        p.after,
        e.id,
        repository,
        base,
        title,
        body,
      ]),
    )
    .digest("hex");
  return {
    repository,
    base,
    title,
    body,
    digest,
    experimentId: e.id,
    before: p.before,
    after: p.after,
  };
}
async function load(ctx: RequestContext, p: PatchReview) {
  const row = await ctx.db.codePatch.findFirstOrThrow({
    where: { id: p.id, revision: p.revision, status: "SUCCEEDED" },
    include: {
      optimization: {
        include: {
          analysis: { include: { finding: { include: { audit: true } } } },
        },
      },
    },
  });
  const analysis = row.optimization.analysis;
  const audit = analysis.finding.audit;
  if (
    !audit.repositoryId ||
    audit.userId !== ctx.session.user.id ||
    analysis.findingId !== ctx.findingId ||
    audit.commit !== p.commit
  )
    throw new AccessError(403);
  const repo = await ctx.access(audit.repositoryId);
  return { row, analysis, repo };
}
export async function draftState(
  ctx: RequestContext,
  p: PatchReview,
  e: ExperimentView | undefined,
  passed: boolean,
): Promise<RegressionView["draft"]> {
  const prior = await ctx.db.pullRequest.findUnique({
    where: { patchId: p.id },
  });
  if (prior?.url) return { url: prior.url };
  if (prior && (prior.experimentId !== e?.id || prior.revision !== p.revision))
    return {
      blocked:
        "A previous publish attempt belongs to another experiment. Check GitHub before further publication.",
    };
  if (!passed || !publishable(p, e))
    return {
      blocked:
        (e?.summary?.conclusion
          ? "Latest experiment: " + e.summary.conclusion + ". "
          : "") +
        "Publishing requires passing checks and a verified improvement on this revision.",
    };
  if (process.env.GITHUB_DRAFTS !== "true")
    return { blocked: "Draft publishing is disabled on this server." };
  const { analysis, repo } = await load(ctx, p);
  if (!repo.defaultBranch || !analysis.explanation)
    return { blocked: "Refresh repository metadata and analysis." };
  return {
    preview: describe(
      p,
      e!,
      analysis.explanation,
      repo.name,
      repo.defaultBranch,
      ctx.findingId,
    ),
  };
}
export async function publish(
  ctx: RequestContext,
  input: z.infer<typeof approval>,
) {
  const { db, provider, session } = ctx;
  const request = provider.draftRequest;
  if (
    !request ||
    !input.approveBranchAndDraft ||
    input.findingId !== ctx.findingId ||
    process.env.GITHUB_DRAFTS !== "true"
  )
    throw new AccessError(403);
  const patch = await review(ctx);
  if (!patch?.applied) return reject();
  async function current(p: PatchReview) {
    const [e] = await history(db, p);
    const state = await draftState(ctx, p, e, (await testsFor(db, p)).eligible);
    if (!state?.preview || state.preview.digest !== input.digest)
      return reject();
    return state.preview;
  }
  const existing = await db.pullRequest.findUnique({
    where: { patchId: patch.id },
  });
  if (existing?.url) return { url: existing.url };
  const preview = await current(patch);
  const { row, analysis, repo } = await load(ctx, patch);
  const a = readPatch(
    row.artifactRef,
    JSON.stringify(["patch", analysis.id, patch.commit, patch.revision]),
  );
  if (!a.working || a.working.path !== patch.path) return reject();
  const original = apply(a.working, a.edit, [a.edit], true);
  const actorId = session.user.id;
  const data = {
    approvedAt: new Date(),
    approvedBy: actorId,
    revision: patch.revision,
    experimentId: preview.experimentId,
    baseBranch: preview.base,
    status: "PENDING" as const,
  };
  const record = await db
    .$transaction(async (tx) => {
      if (
        existing &&
        (existing.revision !== patch.revision ||
          existing.baseBranch !== preview.base ||
          existing.experimentId !== preview.experimentId)
      )
        return reject();
      await tx.codePatch.update({
        where: { id: patch.id, revision: patch.revision, status: "SUCCEEDED" },
        data: { updatedAt: new Date() },
      });
      const saved = existing
        ? await tx.pullRequest.update({
            where: {
              id: existing.id,
              updatedAt: existing.updatedAt,
              OR: [
                { status: "FAILED" },
                {
                  status: "PENDING",
                  updatedAt: { lt: new Date(Date.now() - 300000) },
                },
              ],
            },
            data,
          })
        : await tx.pullRequest.create({
            data: {
              ...data,
              patchId: patch.id,
              branch: "perfpilot/" + randomUUID(),
            },
          });
      await tx.integrationEvent.create({
        data: {
          actorId,
          repositoryId: repo.id,
          action: "draft.approved." + saved.id,
        },
      });
      return saved;
    })
    .catch((err) => {
      if (err instanceof AccessError) throw err;
      if (
        err instanceof Error &&
        "code" in err &&
        (err.code === "P2002" || err.code === "P2025")
      )
        throw new AccessError(429);
      throw new AccessError(503);
    });
  const where = {
    id: record.id,
    status: "PENDING" as const,
    approvedAt: data.approvedAt,
  };
  try {
    const result = await sendDraft(request, session.token, {
      preview,
      repoId: repo.id,
      branch: record.branch,
      parent: patch.commit,
      path: patch.path,
      source: a.working.source,
      original: original.source,
      head: record.headSha,
      async save(headSha) {
        await db.pullRequest.update({ where, data: { headSha } });
      },
      async guard() {
        const live = await provider.inspect(session, repo);
        if (
          !matches(repo, live) ||
          live.commit !== patch.commit ||
          live.name !== preview.repository ||
          live.defaultBranch !== preview.base ||
          session.expires <= Date.now() ||
          !(await db.pullRequest.count({ where }))
        )
          throw new AccessError(403);
        await current(patch);
        if (Date.now() - data.approvedAt.getTime() > 170000)
          throw new AccessError(503);
      },
    });
    await db.pullRequest.update({
      where,
      data: { ...result, status: "DRAFT" },
    });
    return { url: result.url };
  } catch (err) {
    await db.pullRequest.updateMany({ where, data: { status: "FAILED" } });
    throw err instanceof AccessError ? err : new AccessError(503);
  }
}
