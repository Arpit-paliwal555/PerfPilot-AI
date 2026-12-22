import { test, expect } from "@playwright/test";
for (const width of [375, 1440]) {
  test("workspace navigation at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await page.getByRole("link", { name: "Open dashboard" }).click();
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    if (width === 375) {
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
      if (width === 375)
        await page.getByRole("button", { name: "Open navigation" }).click();
      const link = page
        .getByRole("navigation")
        .getByRole("link", { name: label, exact: true });
      const href = await link.getAttribute("href");
      await link.click();
      await expect(page).toHaveURL(new RegExp(href + "$"));
      await expect(page.locator("main h1")).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
    await page
      .getByRole("button", { name: "Toggle color theme" })
      .first()
      .click();
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.getByRole("link", { name: "Sign in" }).click();
    await expect(
      page.getByRole("button", { name: "Continue with GitHub" }),
    ).toBeDisabled();
    expect(errors).toEqual([]);
  });
}
