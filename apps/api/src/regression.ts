import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { Prisma, type PrismaClient } from "@prisma/client";
import type { Queue } from "bullmq";
import type {
  PatchReview,
  RegressionView,
  SelectedRepository,
  RegressionCheck,
} from "@perfpilot/shared";
import { eligible } from "@perfpilot/shared";
import { proof } from "@perfpilot/config/dist/audit";
import { openReport } from "./ai/evidence";
import { readPatch } from "./ai/optimization";
import { apply } from "./ai/patch";
import {
  AccessError,
  matches,
  type Provider,
  type Session,
} from "./github/domain";
import type { Store } from "./github/store";

export const suite = (revision: number) => "regression-v2/" + revision;
const active = ["PENDING", "RUNNING"] as const;
const expiry = () => new Date(Date.now() - 1200000);
export async function testsFor(
  db: PrismaClient,
  patch: PatchReview,
  request?: { queue: Queue; sessionHash: string; userId: string },
): Promise<RegressionView> {
  if (!patch.applied) throw new AccessError(422);
  const where = { patchId: patch.id, suite: suite(patch.revision) };
  const pending = { status: { in: [...active] } };
  await db.testRun.updateMany({
    where: { ...where, ...pending, createdAt: { lt: expiry() } },
    data: { status: "FAILED", reportRef: "timed out" },
  });
  const last = () =>
    db.testRun.findFirst({ where, orderBy: { createdAt: "desc" } });
  let run = await last();
  if (
    request &&
    (!run || run.status === "FAILED" || run.status === "CANCELLED")
  ) {
    const created = await db
      .$transaction(
        async (tx) => {
          const patchRow = await tx.codePatch.findFirst({
            where: {
              id: patch.id,
              revision: patch.revision,
              status: "SUCCEEDED",
            },
          });
          if (!patchRow) throw new AccessError(422);
          const owner = {
            suite: { startsWith: "regression-v2/" },
            patch: {
              optimization: {
                analysis: { finding: { audit: { userId: request.userId } } },
              },
            },
          };
          if (
            (await tx.testRun.count({
              where: { ...owner, ...pending, createdAt: { gte: expiry() } },
            })) ||
            (await tx.testRun.count({
              where: {
                ...owner,
                createdAt: { gte: new Date(Date.now() - 3600000) },
              },
            })) >= 6
          )
            throw new AccessError(429);
          return tx.testRun.create({
            data: { ...where, reportRef: request.sessionHash },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      )
      .catch((error) => {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2034"
        )
          throw new AccessError(429);
        throw error;
      });
    try {
      await request.queue.add(
        "regression",
        { id: created.id },
        {
          jobId: created.id,
          attempts: 1,
          removeOnComplete: 100,
          removeOnFail: 100,
        },
      );
    } catch {
      await db.testRun.updateMany({
        where: { id: created.id, status: "PENDING" },
        data: { status: "FAILED", reportRef: null },
      });
      throw new AccessError(503);
    }
    run = created;
  }
  let checks: RegressionCheck[] = [];
  if (run?.reportRef?.startsWith("sealed:")) {
    const data = openReport(
      "regression:" + run.id,
      Buffer.from(run.reportRef.slice(7), "base64"),
    ) as { checks: RegressionCheck[] };
    checks = data.checks;
  }
  const passed =
    run?.status === "SUCCEEDED" && run.exitCode === 0 && eligible(checks);
  const outcome = passed
    ? "passed"
    : !run ||
        run.status === "CANCELLED" ||
        run.status === "PENDING" ||
        run.status === "RUNNING"
      ? null
      : ((
          [
            "failed",
            "timed out",
            "infrastructure error",
            "unsupported",
          ] as const
        ).find(
          (state) =>
            run.reportRef === state || checks.some((c) => c.status === state),
        ) ?? "infrastructure error");
  return {
    outcome,
    patchId: patch.id,
    revision: patch.revision,
    commit: patch.commit,
    runId: run?.id ?? null,
    status: run?.status ?? "idle",
    checks,
    eligible: passed,
  };
}

export async function regressionInput(
  db: PrismaClient,
  provider: Provider,
  store: Store,
  key: Buffer,
  selected: (s: Session, id: string) => Promise<SelectedRepository>,
  body: unknown,
  signature: string,
) {
  const { id, snapshot, experiment } = z
    .strictObject({
      id: z.string().cuid(),
      snapshot: z.boolean(),
      experiment: z.literal(true).optional(),
    })
    .parse(body);
  if (
    !/^[a-f0-9]{64}$/.test(signature) ||
    !timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(
        proof((experiment ? "experiment:" : "tests:") + snapshot + ":" + id),
      ),
    )
  )
    throw new AccessError(403);
  const query = {
    where: {
      id,
      status: "RUNNING",
      createdAt: {
        gte: experiment ? new Date(Date.now() - 2700000) : expiry(),
      },
    },
    include: {
      patch: {
        include: {
          optimization: {
            include: {
              analysis: { include: { finding: { include: { audit: true } } } },
            },
          },
        },
      },
    },
  } as const;
  const run = experiment
    ? await db.verificationRun.findFirst(query)
    : await db.testRun.findFirst(query);
  const digest =
    run && ("sessionHash" in run ? run.sessionHash : run.reportRef);
  if (
    !run ||
    !digest ||
    ("suite" in run
      ? run.suite !== suite(run.patch.revision)
      : run.revision !== run.patch.revision) ||
    run.patch.status !== "SUCCEEDED"
  )
    throw new AccessError(403);
  const analysis = run.patch.optimization.analysis;
  const audit = analysis.finding.audit;
  const session = await store.session(digest, key);
  if (
    !session ||
    !audit.repositoryId ||
    session.user.id !== audit.userId ||
    audit.status !== "SUCCEEDED"
  )
    throw new AccessError(403);
  const repo = await selected(session, audit.repositoryId);
  if (repo.commit !== audit.commit) throw new AccessError(403);
  let result;
  if (snapshot) {
    const artifact = readPatch(
      run.patch.artifactRef,
      JSON.stringify(["patch", analysis.id, audit.commit, run.patch.revision]),
    );
    if (!artifact.working || artifact.commit !== repo.commit)
      throw new AccessError(422);
    let files: Record<string, string> | undefined;
    const project = await provider.inspect(session, repo, {
      commit: repo.commit,
      visit: () => {},
      snapshot: (data) => {
        files = data;
      },
    });
    if (
      !files ||
      !matches(repo, project) ||
      repo.commit !== project.commit ||
      project.framework !== repo.framework
    )
      throw new AccessError(403);
    const original = apply(
      artifact.working,
      artifact.edit,
      [artifact.edit],
      true,
    );
    if (
      files[original.path] !== Buffer.from(original.source).toString("base64")
    )
      throw new AccessError(422);
    result = {
      snapshot: { files, framework: repo.framework },
      path: original.path,
      base: artifact.edit.base,
      digest: createHash("sha256")
        .update(artifact.working.source)
        .digest("hex"),
      line: artifact.edit.line,
      replacement: Buffer.from(artifact.working.source).toString("base64"),
    };
  }
  if (
    (await store.session(digest, key))?.user.id !== session.user.id ||
    !(await db.codePatch.count({
      where: {
        id: run.patchId,
        revision: run.patch.revision,
        status: "SUCCEEDED",
      },
    }))
  )
    throw new AccessError(403);
  return result;
}
