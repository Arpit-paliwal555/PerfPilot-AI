import { verifiedEvidence } from "./publication";
import { Prisma, type PrismaClient, type RunStatus } from "@prisma/client";
import { repositoryTarget } from "@perfpilot/config/dist/audit";
import {
  supportedFindings,
  type WorkflowStep,
  type WorkflowItem,
  type SelectedRepository,
} from "@perfpilot/shared";
import { z } from "zod";
import { suite } from "./regression";
import { AccessError, selection } from "./github/domain";

const last = { orderBy: { createdAt: "desc" }, take: 1 } as const;
const run = { id: true, status: true, createdAt: true } as const;
const fields = {
  ...run,
  score: true,
  repositoryId: true,
  commit: true,
  target: true,
  failure: true,
  executions: {
    select: { ...run, findingKey: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  },
  findings: {
    where: { rule: { in: supportedFindings }, status: "SUCCEEDED" },
    select: {
      id: true,
      rule: true,
      analyses: {
        ...last,
        where: { status: "SUCCEEDED", report: { not: Prisma.DbNull } },
        select: {
          report: true,
          optimizations: {
            ...last,
            where: { status: "SUCCEEDED" },
            select: {
              patches: {
                ...last,
                select: {
                  revision: true,
                  status: true,
                  pullRequest: {
                    select: { status: true, updatedAt: true, url: true },
                  },
                  tests: {
                    ...last,
                    where: { suite: { startsWith: "regression-v2/" } },
                    select: { ...run, suite: true, exitCode: true },
                  },
                  verifications: {
                    ...last,
                    where: { revision: { not: null } },
                    select: {
                      ...run,
                      revision: true,
                      summary: true,
                      _count: { select: { artifacts: true } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
} satisfies Prisma.AuditSelect;
type Audit = Prisma.AuditGetPayload<{ select: typeof fields }>;
type Operation = { id: string; status: RunStatus; createdAt: Date };
type State = Pick<WorkflowItem, "step" | "status" | "detail" | "cancel">;
function pending(step: WorkflowStep, detail: string): State {
  return { step, status: "Awaiting approval", detail };
}
export function operation(
  step: WorkflowStep,
  r: Operation | undefined,
  minutes: number,
  kind?: NonNullable<State["cancel"]>["kind"],
): State | undefined {
  if (!r || r.status === "SUCCEEDED") return;
  if (r.status === "CANCELLED")
    return {
      step,
      status: "Cancelled",
      detail: "Cancelled. Review before retrying.",
    };
  if (
    r.status === "FAILED" ||
    Date.now() - r.createdAt.getTime() > minutes * 60000
  )
    return {
      step,
      status: "Failed",
      detail:
        step +
        " failed or timed out. Review access and results before retrying.",
    };
  if (r.status === "PENDING")
    return {
      step,
      status: "Queued",
      detail: "Waiting for a worker",
      cancel: kind ? { kind, id: r.id } : undefined,
    };
  return { step, status: "Running", detail: step + " in progress" };
}
function state(a: Audit, f?: Audit["findings"][number]): State {
  const audit = operation("Audit", a, 15, "audit");
  if (audit) return { ...audit, detail: a.failure || audit.detail };
  if (!f)
    return {
      step: "Audit",
      status: "Completed",
      detail: "No supported AI investigation for this audit.",
    };
  const agent = (key: string) => a.executions.find((x) => x.findingKey === key);
  const analysis = f.analyses[0];
  if (!analysis)
    return (
      operation("Investigation", agent(f.id), 4) ??
      pending(
        "Investigation",
        "Review the finding and authorize AI investigation.",
      )
    );
  if (
    !z
      .object({ references: z.array(z.unknown()).min(1) })
      .safeParse(analysis.report).success
  )
    return {
      step: "Investigation",
      status: "Completed",
      detail: "Audit-only hypothesis. No source evidence for a patch.",
    };
  const p = analysis.optimizations[0]?.patches[0];
  if (!p)
    return (
      operation("Optimization", agent("patch:" + f.id), 4) ??
      pending(
        "Optimization",
        "Review the hypothesis and request a targeted edit.",
      )
    );
  const pr = p.pullRequest;
  if (pr?.url)
    return {
      step: "Draft",
      status: "Completed",
      detail: "Pull request created. Review on GitHub.",
    };
  if (p.status !== "SUCCEEDED")
    return p.revision === 1
      ? pending(
          "Optimization",
          "Review the proposed change and apply in isolation.",
        )
      : {
          step: "Optimization",
          status: "Cancelled",
          detail: "Patch rolled back. Reapply for a new revision.",
        };
  const t = p.tests[0];
  if (!t || t.suite !== suite(p.revision))
    return pending(
      "Tests",
      "Run isolated checks for revision " + p.revision + ".",
    );
  const test = operation("Tests", t, 20, "tests");
  if (test) return test;
  if (t.exitCode !== 0)
    return {
      step: "Tests",
      status: "Failed",
      detail: "Review the unsuccessful test run.",
    };
  const e = p.verifications[0];
  if (!e || e.revision !== p.revision)
    return pending(
      "Benchmark",
      "Review checks and run the matched comparison.",
    );
  const comparison = operation("Benchmark", e, 45, "experiment");
  if (comparison) return comparison;
  const summary = z
    .object({
      conclusion: z.enum([
        "Verified improvement",
        "Inconclusive",
        "Regression",
        "No meaningful change",
        "Verification failed",
      ]),
    })
    .safeParse(e.summary);
  if (!summary.success || summary.data.conclusion === "Verification failed")
    return {
      step: "Benchmark",
      status: "Failed",
      detail: "Verification unavailable. Inspect the measurements.",
    };
  if (summary.data.conclusion !== "Verified improvement")
    return {
      step: "Benchmark",
      status: "Completed",
      detail: summary.data.conclusion + ". Publishing blocked.",
    };
  if (!verifiedEvidence(e.summary, e._count.artifacts))
    return {
      step: "Benchmark",
      status: "Failed",
      detail:
        "Incomplete or inconsistent benchmark evidence. Publishing blocked.",
    };
  if (pr) {
    if (pr.status === "PENDING" && Date.now() - pr.updatedAt.getTime() < 300000)
      return {
        step: "Draft",
        status: "Running",
        detail: "Confirming branch and draft.",
      };
    return {
      step: "Draft",
      status: "Failed",
      detail: "Publication unconfirmed. Inspect GitHub before retrying.",
    };
  }
  return pending(
    "Draft",
    process.env.GITHUB_DRAFTS === "true"
      ? "Review the evidence and approve publishing."
      : "Publishing disabled. Review the verified change.",
  );
}
export async function workflows(
  db: PrismaClient,
  userId: string,
  repos: SelectedRepository[],
): Promise<WorkflowItem[]> {
  if (!repos.length) return [];
  const rows = await db.audit.findMany({
    where: {
      userId,
      target: { not: null },
      OR: repos.map((r) => ({ repositoryId: r.id, commit: r.commit })),
    },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: fields,
  });
  return rows.flatMap((a) => {
    const repo = repos.find(
      (r) => r.id === a.repositoryId && r.commit === a.commit,
    )!;
    return (a.findings.length ? a.findings : [undefined]).map(
      (f): WorkflowItem => ({
        score: a.score,
        repository: repo.name,
        repositoryId: repo.id,
        commit: a.commit,
        auditId: a.id,
        started: a.createdAt.toISOString(),
        mode: a.target === repositoryTarget ? "repository" : "url",
        findingId: f?.id,
        rule: f?.rule,
        ...state(a, f),
      }),
    );
  });
}
export const cancellation = z.strictObject({
  repositoryId: selection.shape.id,
  kind: z.enum(["audit", "tests", "experiment"]),
  id: z.string().cuid(),
});
export async function cancel(
  db: PrismaClient,
  userId: string,
  repo: SelectedRepository,
  kind: z.infer<typeof cancellation>["kind"],
  id: string,
) {
  const audit = { userId, repositoryId: repo.id, commit: repo.commit };
  const owner = { optimization: { analysis: { finding: { audit } } } };
  const queued = { id, status: "PENDING" as const };
  const status = "CANCELLED" as const;
  const result =
    kind === "audit"
      ? await db.audit.updateMany({
          where: { ...queued, ...audit, target: { not: null } },
          data: { status, sessionHash: null },
        })
      : kind === "tests"
        ? await db.testRun.updateMany({
            where: {
              ...queued,
              patch: owner,
              suite: { startsWith: "regression-v2/" },
            },
            data: { status, reportRef: null },
          })
        : await db.verificationRun.updateMany({
            where: { ...queued, patch: owner, revision: { not: null } },
            data: { status, sessionHash: null },
          });
  if (!result.count) throw new AccessError(422);
}
