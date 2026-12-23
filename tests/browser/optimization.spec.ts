import { test, expect } from "@playwright/test";
import type { PatchReview } from "@perfpilot/shared";
test("fixture review requires consent and supports isolated apply and rollback", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.name));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.type());
  });
  const findingId = "c" + "a".repeat(24);
  const draft: PatchReview = {
    id: "c" + "b".repeat(24),
    commit: "e".repeat(40),
    revision: 1,
    applied: false,
    rule: "render-blocking-insight",
    observed: "Fixture measurement",
    plan: "Defer the external script",
    risk: "Check script order",
    explanation: "The script delays parsing.",
    impact: "Parsing could resume earlier.",
    path: "app/layout.tsx",
    line: 3,
    before: '<script src="/widget.js"></script>',
    after: '<script defer src="/widget.js"></script>',
  };
  let patch: PatchReview | null = null;
  const actions: string[] = [];
  await page.route("**/api/github/optimization*", async (route) => {
    const req = route.request();
    if (req.method() === "POST") {
      const data = req.postDataJSON();
      actions.push(data.action);
      if (!patch) {
        expect(data).toEqual({ action: "generate", consent: true, findingId });
        patch = draft;
      } else {
        expect(data).toEqual({
          findingId,
          action: patch.applied ? "rollback" : "apply",
          revision: patch.revision,
          id: patch.id,
        });
        patch = {
          ...patch,
          applied: !patch.applied,
          revision: patch.revision + 1,
        };
      }
    }
    await route.fulfill({ json: { configured: true, patch } });
  });
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/dashboard/optimization?findingId=" + findingId);
  const button = page.getByRole("button", { name: "Generate patch" });
  await expect(button).toBeDisabled();
  await page.getByRole("checkbox", { name: /authorize/ }).check();
  await button.click();
  await expect(page.getByLabel("Modified code")).toContainText(draft.after);
  await page.getByRole("button", { name: "Apply in isolation" }).click();
  await expect(page.getByText(/Applied in isolation/)).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Roll back patch" }).click();
  await expect(page.getByText(/Revision 3/)).toBeVisible();
  expect(actions).toEqual(["generate", "apply", "rollback"]);
  expect(errors).toEqual([]);
});
