import { test, expect, type Page } from "@playwright/test";

async function fitsViewport(page: Page, width: number) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
    page.url(),
  ).toBeLessThanOrEqual(width);
}

for (const width of [320, 375, 768, 1440]) {
  test("workspace navigation at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.name));
    page.on("console", (message) => {
      if (message.type() === "error") {
        const source = new URL(
          message.location().url || page.url(),
          page.url(),
        );
        const resource =
          source.origin === new URL(page.url()).origin
            ? source.pathname
            : "external resource";
        const code = message.text().match(/status of (\d{3})/)?.[1];
        errors.push(`Console error on ${resource} (${code ?? "runtime"})`);
      }
    });
    await page.goto("/");
    await fitsViewport(page, width);
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: "Skip to content" }),
    ).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main$/);
    await page.getByRole("link", { name: "Open dashboard" }).press("Enter");
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    await fitsViewport(page, width);
    const status = page.locator("section").filter({
      has: page.getByRole("heading", { name: "System status" }),
    });
    await expect(status.locator("dd")).toHaveText([
      "● Online",
      "● Unknown",
      "● Unknown",
    ]);
    await expect(status).toContainText("Some checks could not be confirmed");
    if (width < 1024) {
      const menu = page.getByRole("button", { name: "Open navigation" });
      await menu.press("Enter");
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(menu).toBeFocused();
    }
    for (const label of [
      "Repositories",
      "Repository details",
      "Performance audit",
      "AI analysis",
      "Optimization",
      "Test results",
      "Pull request",
      "Settings",
    ]) {
      if (width < 1024)
        await page
          .getByRole("button", { name: "Open navigation" })
          .press("Enter");
      const link = page
        .getByRole("navigation")
        .getByRole("link", { name: label, exact: true });
      const href = await link.getAttribute("href");
      await link.press("Enter");
      await expect(page).toHaveURL(new RegExp(href + "$"));
      await expect(page.locator("main h1")).toBeVisible();
      if (label === "Repositories") {
        await expect(
          page.getByRole("heading", { name: "No connected repositories" }),
        ).toBeVisible();
        await expect(page.locator("main article")).toHaveCount(0);
      }
      await fitsViewport(page, width);
    }
    const headerToggle = page.getByRole("button", {
      name: "Toggle color theme",
    });
    const appearance = page.locator("main");
    await appearance
      .getByRole("button", { name: "Switch theme" })
      .press("Enter");
    await expect(appearance).toContainText("Saved light theme");
    await headerToggle.click();
    await expect(appearance).toContainText("Saved dark theme");
    await headerToggle.click();
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(status).toContainText("Some checks could not be confirmed");
    await page.getByRole("link", { name: "Sign in" }).click();
    await expect(
      page.getByRole("button", { name: "Continue with GitHub" }),
    ).toBeDisabled();
    await fitsViewport(page, width);
    expect(errors).toEqual([]);
  });
}
