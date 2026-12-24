import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { settings } from "@perfpilot/config";
import { proof } from "@perfpilot/config/dist/audit";
import { sealReport } from "./report";
import { eligible, pairSchema, regression } from "./regression";

class UnsupportedSnapshot extends Error {}
export async function authorize(
  id: string,
  snapshot: boolean,
  experiment = false,
) {
  const res = await fetch(
    "http://127.0.0.1:" + settings().port + "/api/github/regression-check",
    {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(snapshot ? 120000 : 26000),
      headers: {
        origin: process.env.WEB_ORIGIN ?? "http://localhost:3000",
        "content-type": "application/json",
        "x-audit-proof": proof(
          (experiment ? "experiment:" : "tests:") + snapshot + ":" + id,
        ),
      },
      body: JSON.stringify({
        id,
        snapshot,
        experiment: experiment || undefined,
      }),
    },
  );
  if (res.status === 422) throw new UnsupportedSnapshot();
  if (res.status !== (snapshot ? 200 : 204))
    throw new Error("Test authorization failed");
  return res;
}

export async function processTests(
  db: PrismaClient,
  job: { data: unknown; id?: string },
  check = authorize,
  execute = regression,
) {
  const { id } = z.strictObject({ id: z.string().cuid() }).parse(job.data);
  if (job.id !== id) throw new Error("Invalid test job");
  const claim = await db.testRun.updateMany({
    where: { id, status: "PENDING", suite: { startsWith: "regression-v2/" } },
    data: { status: "RUNNING" },
  });
  if (!claim.count) return;
  const where = { id, status: "RUNNING" as const };
  try {
    const pair = pairSchema.parse(await (await check(id, true)).json());
    const verify = async () => {
      await check(id, false);
    };
    const result = await execute(pair, verify);
    await verify();
    const pass = eligible(result.checks);
    await db.testRun.updateMany({
      where,
      data: {
        status: pass ? "SUCCEEDED" : "FAILED",
        exitCode: pass ? 0 : 1,
        reportRef:
          "sealed:" + sealReport("regression:" + id, result).toString("base64"),
      },
    });
  } catch (error) {
    const reason =
      error instanceof UnsupportedSnapshot
        ? "unsupported"
        : error instanceof Error && error.name === "TimeoutError"
          ? "timed out"
          : null;
    await db.testRun.updateMany({
      where,
      data: { status: "FAILED", reportRef: reason },
    });
    throw new Error("Regression run unavailable");
  }
}
