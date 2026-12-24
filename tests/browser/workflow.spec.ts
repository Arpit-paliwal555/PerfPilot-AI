import { test, expect } from "@playwright/test";
import { compare } from "../../apps/worker/src/experiment";
import { requiredChecks } from "@perfpilot/shared";

test("controlled Next.js journey from connected session to explicit draft approval", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.name));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.type());
  });
  const repo = {
    id: "51",
    name: "fixture/next",
    commit: "a".repeat(40),
    installationId: "61",
    ownerId: "71",
    framework: "Next.js",
  };
  const findingId = "c" + "1".repeat(24),
    rule = "unused-javascript",
    path = "src/pages/index.jsx";
  const target = "https://fixture.test/";
  const audit = {
    id: "c" + "2".repeat(24),
    commit: repo.commit,
    mode: "url",
    status: "SUCCEEDED",
    createdAt: new Date().toISOString(),
    score: 80,
    metrics: {
      lcpMs: 1200,
      fcpMs: 800,
      tbtMs: 400,
      cls: 0,
      speedIndexMs: 1400,
    },
    findings: [
      { id: findingId, rule, severity: "HIGH", summary: "Widget fixture" },
    ],
  };
  const before = '<script async src="/widget.js"></script>',
    after = before.replace("async", 'async fetchPriority="low"');
  const patch = {
    id: "c" + "3".repeat(24),
    commit: repo.commit,
    revision: 1,
    applied: false,
    rule,
    path,
    line: 9,
    before,
    after,
    plan: "Reduce widget priority",
    risk: "Timing",
    impact: "Could reduce contention",
    explanation: "Widget fixture",
    observed: "Script",
  };
  const checks = (["baseline", "candidate"] as const).flatMap((variant) =>
    requiredChecks.map((check) => ({
      variant,
      check,
      status: "passed",
      command: "fixture",
      ms: 1,
      exit: 0,
      log: "",
      detail: "Fixture",
    })),
  );
  const samples = (
    [
      "baseline",
      "candidate",
      "candidate",
      "baseline",
      "baseline",
      "candidate",
    ] as const
  ).map((variant, i) => ({
    ...audit.metrics,
    score: 80,
    variant,
    ordinal: i + 1,
    tbtMs: variant === "baseline" ? 400 : 100,
  }));
  const experiment = {
    id: "c" + "4".repeat(24),
    revision: 2,
    status: "SUCCEEDED",
    completed: 6,
    createdAt: audit.createdAt,
    summary: { ...compare(samples), checks, samples },
  };
  const writes: string[] = [];
  let connected = false,
    audited = false,
    tested = false,
    measured = false,
    published = false;
  await page.route("**/api/github/**", async (route) => {
    const req = route.request(),
      action = new URL(req.url()).pathname.split("/").pop()!;
    const post = req.method() === "POST",
      body = post ? req.postDataJSON() : null;
    if (post) writes.push(action);
    const send = (json: unknown) => route.fulfill({ json });
    switch (action) {
      case "session":
        return send({ configured: true, user: { id: "71", login: "fixture" } });
      case "repositories":
        if (post) {
          connected = true;
          return send(repo);
        }
        return send({
          repositories: [repo],
          selected: connected ? [repo] : [],
          revoked: false,
        });
      case "audits":
        if (post) {
          expect(body.target).toBe(target);
          audited = true;
          return send(audit);
        }
        return send(audited ? [audit] : []);
      case "report":
        return send({
          version: "fixture",
          requests: 2,
          bytes: 120,
          checks: [],
        });
      case "analysis":
        return send({
          configured: true,
          rule,
          report: post
            ? {
                findingId,
                rule,
                commit: repo.commit,
                metric: "TBT",
                references: [{ path, start: 9, end: 9 }],
                hypothesis: "Widget may compete for bandwidth.",
              }
            : null,
        });
      case "optimization":
        if (body?.action === "apply") {
          patch.revision++;
          patch.applied = true;
        }
        return send({ configured: true, patch: post ? patch : null });
      case "tests":
        if (post) {
          if (body.previousExperiment === null) {
            measured = true;
            return route.fulfill({ status: 204 });
          }
          tested = true;
        }
        return send({
          patchId: patch.id,
          revision: 2,
          commit: repo.commit,
          status: tested ? "SUCCEEDED" : "idle",
          checks: tested ? checks : [],
          eligible: tested,
          experiments: measured ? [experiment] : [],
          draft: published
            ? { url: "https://github.com/fixture/next/pull/1" }
            : measured
              ? {
                  preview: {
                    repository: repo.name,
                    base: "main",
                    before,
                    after,
                    title: "Fixture",
                    body: "Test",
                    digest: "d".repeat(64),
                  },
                }
              : undefined,
        });
      case "draft":
        expect(body.approveBranchAndDraft).toBe(true);
        published = true;
        return send({ url: "https://github.com/fixture/next/pull/1" });
      case "workflows":
        return send({
          items: [
            {
              repository: repo.name,
              repositoryId: repo.id,
              commit: repo.commit,
              auditId: audit.id,
              mode: "url",
              started: audit.createdAt,
              findingId,
              rule,
              step: "Draft",
              status: published ? "Completed" : "Awaiting approval",
              detail: "Fixture",
            },
          ],
        });
      default:
        throw Error(action);
    }
  });
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const link = (name: string) =>
    page.getByRole("link", { name, exact: true }).click();
  await page.goto("/dashboard/repositories");
  await click("Connect");
  await link("Audit performance");
  await page.getByRole("radio", { name: /Deployed website/ }).check();
  await page.getByLabel(/Approved application URL/).fill(target);
  await click("Start audit");
  await link("Investigate finding");
  await page.getByRole("checkbox").check();
  await click("Investigate with OpenAI");
  await link("Review optimization");
  await page.getByRole("checkbox").check();
  await click("Generate patch");
  await click("Apply in isolation");
  await link("Test this revision");
  await click("Run regression checks");
  await click("Run comparison");
  await expect(
    page.getByText("Verified improvement", { exact: true }),
  ).toBeVisible();
  await page.goto("/dashboard");
  await page.reload();
  await link("Open draft");
  expect(published).toBe(false);
  await click("Approve branch push and draft PR");
  await expect(
    page.getByRole("link", { name: "View pull request on GitHub" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("link", { name: "View pull request on GitHub" }),
  ).toBeVisible();
  expect(writes).toEqual([
    "repositories",
    "audits",
    "analysis",
    "optimization",
    "optimization",
    "tests",
    "tests",
    "draft",
  ]);
  expect(errors).toEqual([]);
});
