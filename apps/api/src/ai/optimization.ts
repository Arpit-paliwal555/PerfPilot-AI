import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { auditKey, repositoryTarget } from "@perfpilot/config/dist/audit";
import { supportedFindings, type PatchReview } from "@perfpilot/shared";
import { matches, AccessError } from "../github/domain";
import { openReport, type Source } from "./evidence";
import { apply, options, explain, decide, reject } from "./patch";
import { optimize, optimizerConfig } from "./agent";
import type { RequestContext } from "./service";

const findingId = z.string().cuid();
export const change = z.union([
  z.strictObject({
    findingId,
    action: z.literal("generate"),
    consent: z.literal(true),
  }),
  z.strictObject({
    findingId,
    action: z.enum(["apply", "rollback"]),
    id: z.string().cuid(),
    revision: z.number().int().positive(),
  }),
]);

type Artifact = ReturnType<typeof decide> & {
  commit: string;
  rule: string;
  observed: string;
  working?: Source;
};
function seal(value: Artifact, binding: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", auditKey(), iv);
  cipher.setAAD(Buffer.from(binding));
  const body = Buffer.concat([
    cipher.update(JSON.stringify(value)),
    cipher.final(),
  ]);
  return (
    "patch-v1:" +
    Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64")
  );
}
export function readPatch(ref: string, binding: string): Artifact {
  if (!ref.startsWith("patch-v1:")) reject();
  const bytes = Buffer.from(ref.slice(9), "base64");
  const cipher = createDecipheriv(
    "aes-256-gcm",
    auditKey(),
    bytes.subarray(0, 12),
  );
  cipher.setAAD(Buffer.from(binding));
  cipher.setAuthTag(bytes.subarray(12, 28));
  return JSON.parse(
    Buffer.concat([
      cipher.update(bytes.subarray(28)),
      cipher.final(),
    ]).toString(),
  );
}
function view(id: string, revision: number, a: Artifact): PatchReview {
  const { edit, explanation, impact, commit, rule, observed } = a;
  const { path, line, before, after } = edit;
  return {
    id,
    revision,
    applied: !!a.working,
    commit,
    rule,
    observed,
    explanation,
    impact,
    path,
    line,
    before,
    after,
    ...explain(edit),
  };
}
export async function review(
  { db, findingId, session, provider, access }: RequestContext,
  command?: z.infer<typeof change>,
  generate = optimize,
) {
  const item = await db.auditFinding.findFirst({
    where: {
      id: findingId,
      status: "SUCCEEDED",
      audit: { status: "SUCCEEDED", userId: session.user.id },
    },
    include: {
      audit: true,
      analyses: {
        where: { status: "SUCCEEDED", report: { not: Prisma.DbNull } },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });
  if (!item?.audit.repositoryId || (command && command.findingId !== findingId))
    throw new AccessError(403);
  const { audit, rule } = item;
  const repoId = item.audit.repositoryId;
  const analysis = item.analyses[0];
  async function current() {
    const repo = await access(repoId);
    if (
      repo.id !== repoId ||
      repo.commit !== audit.commit ||
      session.expires <= Date.now()
    )
      throw new AccessError(403);
    return repo;
  }
  const repo = await current();
  if (!analysis || !audit.sealedReport || !supportedFindings.includes(rule))
    reject();
  const binding = (revision: number) =>
    JSON.stringify(["patch", analysis.id, audit.commit, revision]);
  const existing = () =>
    db.codePatch.findFirst({
      where: { optimization: { analysisId: analysis.id, status: "SUCCEEDED" } },
      orderBy: { createdAt: "desc" },
    });
  const saved = await existing();
  if (!command || (command.action === "generate" && saved)) {
    return saved
      ? view(
          saved.id,
          saved.revision,
          readPatch(saved.artifactRef, binding(saved.revision)),
        )
      : null;
  }
  if (
    command.action !== "generate" &&
    (!saved || saved.id !== command.id || saved.revision !== command.revision)
  )
    reject();
  if (command.action === "generate") {
    if (generate === optimize && !process.env.OPENAI_API_KEY)
      throw new AccessError(503);
    if (
      (await db.agentExecution.count({
        where: {
          agent: "optimizer",
          audit: { userId: session.user.id },
          createdAt: { gt: new Date(Date.now() - 3600000) },
        },
      })) >= 10
    )
      throw new AccessError(429);
  }
  const files: Source[] = [];
  const inspected = await provider.inspect(session, repo, {
    commit: audit.commit,
    visit: (path, source) => files.push({ path, source }),
  });
  if (
    !matches(repo, inspected) ||
    inspected.commit !== audit.commit ||
    inspected.framework !== repo.framework
  )
    throw new AccessError(403);
  // An authenticated patch can still be reversed if eligibility rules change.
  const rollingBack = command.action === "rollback";
  const { edits, observed } = rollingBack
    ? { edits: [], observed: "" }
    : options(
        openReport(audit.id, audit.sealedReport),
        rule,
        files,
        analysis.report,
        audit.commit,
        findingId,
        repo.framework === "Next.js" &&
          !(
            audit.target === repositoryTarget &&
            rule === "image-delivery-insight"
          ),
      );
  if (!rollingBack && !edits.length) reject();
  const base = (path: string) => files.find((f) => f.path === path) ?? reject();
  if (command.action !== "generate") {
    if (!saved) reject();
    const a = readPatch(saved.artifactRef, binding(saved.revision));
    const original = base(a.edit.path);
    if (command.action === "apply") {
      if (a.working) reject();
      a.working = apply(original, a.edit, edits);
    } else {
      if (
        !a.working ||
        apply(a.working, a.edit, [a.edit], true).source !== original.source
      )
        reject();
      delete a.working;
    }
    await current();
    const revision = saved.revision + 1;
    await db.$transaction(async (tx) => {
      const result = await tx.codePatch.updateMany({
        where: {
          id: saved.id,
          revision: saved.revision,
          NOT: {
            pullRequest: {
              is: {
                status: "PENDING",
                updatedAt: { gt: new Date(Date.now() - 300000) },
              },
            },
          },
        },
        data: {
          revision,
          artifactRef: seal(a, binding(revision)),
          status: a.working ? "SUCCEEDED" : "PENDING",
        },
      });
      if (result.count !== 1) reject();
      await tx.integrationEvent.create({
        data: {
          actorId: session.user.id,
          repositoryId: repoId,
          action: "patch." + command.action + "." + saved.id,
        },
      });
    });
    return view(saved.id, revision, a);
  }
  const findingKey = "patch:" + findingId;
  await db.agentExecution.updateMany({
    where: {
      findingKey,
      status: "RUNNING",
      createdAt: { lt: new Date(Date.now() - 240000) },
    },
    data: { status: "FAILED", finishedAt: new Date() },
  });
  const execution = await db.agentExecution
    .create({
      data: {
        auditId: audit.id,
        agent: "optimizer",
        findingKey,
        ...optimizerConfig,
        status: "RUNNING",
        startedAt: new Date(),
      },
    })
    .catch((err) => {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002"
      )
        throw new AccessError(429);
      throw err;
    });
  let attempted = false;
  let usage: Partial<Omit<Awaited<ReturnType<typeof optimize>>, "output">> = {};
  try {
    await current();
    if (await existing()) throw new AccessError(429);
    attempted = true;
    const { output, ...tokens } = await generate(observed, edits);
    usage = tokens;
    const decision = decide(output, edits);
    const { edit } = decision;
    const original = base(edit.path);
    const modified = apply(original, edit, edits);
    if (apply(modified, edit, edits, true).source !== original.source) reject();
    const artifact = { ...decision, rule, observed, commit: audit.commit };
    await current();
    const [patch] = await db.$transaction([
      db.codePatch.create({
        data: {
          revision: 1,
          artifactRef: seal(artifact, binding(1)),
          optimization: {
            create: {
              analysisId: analysis.id,
              status: "SUCCEEDED",
              summary: explain(edit).plan,
            },
          },
        },
      }),
      db.agentExecution.update({
        where: { id: execution.id, status: "RUNNING" },
        data: {
          status: "SUCCEEDED",
          finishedAt: new Date(),
          usage: {
            create: {
              ...usage,
              model: optimizerConfig.model,
              status: "SUCCEEDED",
            },
          },
        },
      }),
    ]);
    return view(patch.id, 1, artifact);
  } catch (error) {
    await db.agentExecution.update({
      where: { id: execution.id },
      data: {
        status: attempted ? "FAILED" : "CANCELLED",
        finishedAt: new Date(),
        ...(attempted
          ? {
              usage: {
                create: {
                  ...usage,
                  model: optimizerConfig.model,
                  status: "FAILED" as const,
                },
              },
            }
          : {}),
      },
    });
    if (error instanceof AccessError) throw error;
    throw new AccessError(503);
  }
}
