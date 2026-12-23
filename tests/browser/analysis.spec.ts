import { test, expect } from "@playwright/test";

test("fixture investigation requires consent and distinguishes source evidence from advice", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.name));
  page.on("console", (event) => {
    if (event.type() === "error") errors.push(event.type());
  });
  const id = "c123456789012345678901234";
  const report = {
    findingId: id,
    commit: "a".repeat(40),
    rule: "image-delivery-insight",
    metric: "LCP",
    observed: "Image delivery fixture",
    references: [{ path: "src/App.tsx", start: 9, end: 9 }],
    confidence: "low",
    priority: "medium",
    hypothesis: "The banner may delay rendering.",
    uncertainty: "Deployment identity is unverified.",
    benefit: "Faster paint.",
    fix: "Resize the banner.",
    risks: "Reduced quality.",
    validation: "Repeat the audit.",
  };
  let calls = 0;
  await page.route("**/api/github/analysis*", async (route) => {
    if (route.request().method() === "POST") {
      calls++;
      expect(route.request().postDataJSON()).toEqual({
        findingId: id,
        consent: true,
      });
      return route.fulfill({ json: { report } });
    }
    return route.fulfill({
      json: { rule: report.rule, configured: true, report: null },
    });
  });
  await page.goto("/dashboard/analysis?findingId=" + id);
  const button = page.getByRole("button", { name: "Investigate with OpenAI" });
  await button.click();
  expect(calls).toBe(0);
  await page.getByRole("checkbox", { name: /authorize/ }).check();
  await button.click();
  await expect(page.getByText("Observed evidence")).toBeVisible();
  await expect(page.getByText("src/App.tsx · lines 9–9")).toBeVisible();
  await expect(page.getByText("Hypothesis · low confidence")).toBeVisible();
  await expect(
    page.getByText("Recommended action · medium priority"),
  ).toBeVisible();
  expect(calls).toBe(1);
  expect(errors).toEqual([]);
});
