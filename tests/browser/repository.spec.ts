import { test, expect } from "@playwright/test";

test("repository fixture submits without a URL and restores diagnostics", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.name));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.type());
  });
  await page.route("**/api/github/session", (route) =>
    route.fulfill({
      json: { configured: true, user: { id: "41", login: "fixture" } },
    }),
  );
  let status = "";
  await page.route("**/api/github/audits*", (route) => {
    if (route.request().method() === "POST") {
      expect(route.request().postDataJSON()).toEqual({
        mode: "repository",
        repositoryId: "51",
      });
      status = "RUNNING";
      return route.fulfill({ status: 202, json: { id: "fixture" } });
    }
    return route.fulfill({
      json: status
        ? [
            {
              id: "fixture",
              commit: "a".repeat(40),
              createdAt: new Date().toISOString(),
              mode: "repository",
              status,
              stage: "Building fixture",
              score: 80,
              metrics: {
                fcpMs: 900,
                lcpMs: 1200,
                speedIndexMs: 1300,
                tbtMs: 200,
                cls: 0,
              },
              findings: [],
            },
          ]
        : [],
    });
  });
  await page.route("**/api/github/report*", (route) =>
    route.fulfill({
      json: {
        version: "fixture",
        requests: 3,
        bytes: 1234,
        missing: 1,
        checks: [],
      },
    }),
  );
  await page.goto("/dashboard/audit?id=51");
  await expect(
    page.getByRole("radio", { name: /Build from GitHub/ }),
  ).toBeChecked();
  await page.getByRole("button", { name: /Start audit/i }).click();
  await expect(page.getByText(/Building fixture/)).toBeVisible();
  status = "SUCCEEDED";
  await page.getByRole("button", { name: "Refresh audits" }).click();
  const report = page.getByText(/Detailed report/);
  await expect(report).toBeVisible();
  await page.reload();
  await expect(report).toBeVisible();
  await expect(page.getByText(/Missing resources/)).toBeVisible();
  await page.getByRole("radio", { name: /Deployed website/ }).check();
  await expect(report).toHaveCount(0);
  expect(errors).toEqual([]);
});
