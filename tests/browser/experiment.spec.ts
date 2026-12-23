import { test, expect } from "@playwright/test";
import { compare } from "../../apps/worker/src/experiment";

test("fixture experiment shows signed changes, all runs and failed attempts", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.name));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.type());
  });
  const findingId = "c" + "a".repeat(24),
    patchId = "c" + "b".repeat(24),
    failedId = "c" + "d".repeat(24);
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
    variant,
    ordinal: i + 1,
    score: 90,
    lcpMs: variant === "baseline" ? 2000 : 1600,
    fcpMs: 1200,
    tbtMs: 40,
    cls: 0,
    speedIndexMs: 1450,
  }));
  const failed = {
    status: "FAILED",
    id: failedId,
    revision: 2,
    createdAt: new Date().toISOString(),
    completed: 1,
    summary: null,
  };
  const success = {
    ...failed,
    id: "c" + "f".repeat(24),
    status: "SUCCEEDED",
    completed: 6,
    summary: { ...compare(samples), samples, checks: [] },
  };
  let started = false;
  await page.route("**/api/github/tests*", async (route) => {
    if (route.request().method() === "POST") {
      expect(route.request().postDataJSON()).toEqual({
        findingId,
        patchId,
        revision: 2,
        previousExperiment: failedId,
      });
      started = true;
      return route.fulfill({ status: 204 });
    }
    return route.fulfill({
      json: {
        patchId,
        revision: 2,
        commit: "e".repeat(40),
        eligible: true,
        checks: [],
        status: "SUCCEEDED",
        draft: started
          ? {
              preview: {
                repository: "fixture/site",
                base: "main",
                title: "fixture",
                body: "example",
                digest: "a".repeat(64),
                experimentId: success.id,
              },
            }
          : undefined,
        experiments: started ? [success, failed] : [failed],
      },
    });
  });
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/dashboard/tests?findingId=" + findingId);
  await expect(
    page.getByRole("heading", { name: "Verification failed" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Run comparison" }).click();
  await expect(
    page.getByRole("heading", { name: "Verified improvement" }),
  ).toBeVisible();
  await expect(page.getByText("-400 ms", { exact: true })).toBeVisible();
  await expect(page.getByText("-20.0%")).toBeVisible();
  await expect(page.getByText("N/A", { exact: true })).toBeVisible();
  await page.getByText("Individual Lighthouse runs").click();
  await expect(page.getByText("6 / Modified")).toBeVisible();
  await page.route("**/api/github/draft", (route) => {
    expect(route.request().postDataJSON()).toEqual({
      findingId,
      digest: "a".repeat(64),
      approveBranchAndDraft: true,
    });
    return route.fulfill({
      json: { url: "https://github.com/fixture/site/pull/1" },
    });
  });
  await page
    .getByRole("button", { name: "Approve branch push and draft PR" })
    .click();
  await expect(
    page.getByRole("link", { name: "View pull request on GitHub" }),
  ).toBeVisible();
  await page.getByLabel("Experiment history").selectOption(failedId);
  await expect(page.getByText(/Run interrupted/)).toBeVisible();
  expect(errors).toEqual([]);
});

test("recorded sample displays measured variation without offering a live action", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.name));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.type());
  });
  await page.goto("/dashboard/tests/sample");
  await expect(
    page.getByRole("heading", { name: "Inconclusive" }),
  ).toBeVisible();
  await expect(page.getByText(/6\/6 reports saved/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Run comparison" }),
  ).toHaveCount(0);
  await page.getByLabel("Chart metric").selectOption("tbtMs");
  await page.getByText("Individual Lighthouse runs").click();
  await expect(page.getByText("6 / Modified")).toBeVisible();
  expect(errors).toEqual([]);
});
