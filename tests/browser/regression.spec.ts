import { test, expect } from "@playwright/test";
test("fixture results show both variants and block promotion on missing tests", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.name));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.type());
  });
  const findingId = "c" + "a".repeat(24);
  const patchId = "c" + "b".repeat(24);
  let ran = false;
  await page.route("**/api/github/tests*", (route) => {
    if (route.request().method() === "POST") {
      expect(route.request().postDataJSON()).toEqual({
        findingId,
        patchId,
        revision: 2,
      });
      ran = true;
    }
    return route.fulfill({
      json: {
        patchId,
        revision: 2,
        commit: "a".repeat(40),
        status: ran ? "FAILED" : "idle",
        eligible: false,
        checks: ran
          ? ["baseline", "candidate"].map((variant) => ({
              variant,
              check: "project",
              status: "unsupported",
              command: "node --test",
              log: "No eligible tests",
              detail: "Test script missing",
              ms: 0,
              exit: null,
            }))
          : [],
      },
    });
  });
  await page.goto("/dashboard/tests?findingId=" + findingId);
  await page.getByRole("button", { name: "Run regression checks" }).click();
  await expect(page.getByText("Verification blocked")).toBeVisible();
  await page.getByText("Command and log").first().click();
  await expect(page.getByText("No eligible tests").first()).toBeVisible();
  await expect(page.getByText("node --test").first()).toBeVisible();
  await page.reload();
  await expect(page.getByText("Test script missing")).toHaveCount(2);
  expect(errors).toEqual([]);
});
