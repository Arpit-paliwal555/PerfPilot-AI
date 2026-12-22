import { test, expect } from "@playwright/test";

test("fixture session filters, connects and opens an immutable revision", async ({
  page,
}) => {
  const repo = {
    id: "51",
    installationId: "61",
    ownerId: "71",
    name: "fixture/site",
  };
  const selected = { ...repo, commit: "b".repeat(40), framework: "Next.js" };
  let saved = false;
  await page.route("**/api/github/session", (route) =>
    route.fulfill({
      json: {
        configured: true,
        user: { id: "41", login: "fixture" },
        installUrl: "https://github.com/apps/fixture/installations/new",
      },
    }),
  );
  await page.route("**/api/github/repositories", async (route) => {
    if (route.request().method() === "POST") {
      expect(route.request().postDataJSON()).toEqual({
        id: "51",
        installationId: "61",
        ownerId: "71",
      });
      saved = true;
      return route.fulfill({ json: selected });
    }
    return route.fulfill({
      json: {
        repositories: [repo],
        selected: saved ? [selected] : [],
        revoked: false,
      },
    });
  });
  await page.goto("/dashboard/repositories");
  const filter = page.getByRole("searchbox");
  await filter.fill("no-match");
  await expect(page.getByText("No matches.")).toBeVisible();
  await filter.fill("fixture");
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(page.getByText(/Connected fixture/)).toBeVisible();
  await page.getByRole("link", { name: /View revision/ }).click();
  await expect(page.getByText("Commit " + selected.commit)).toBeVisible();
  await expect(page.getByText("Not audited")).toBeVisible();
  await page.route("**/api/github/disconnect", (route) => {
    expect(route.request().postDataJSON()).toEqual({ repositoryId: "51" });
    saved = false;
    return route.fulfill({ status: 204 });
  });
  await page.goto("/dashboard/repositories");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Disconnect fixture/site" }).click();
  await expect(page.getByText("Disconnected fixture/site")).toBeVisible();
  await expect(page.getByRole("link", { name: /View revision/ })).toHaveCount(0);
});

test("fixture access changes show unsupported and revoked states", async ({
  page,
}) => {
  let revoked = false;
  await page.route("**/api/github/session", (route) =>
    route.fulfill({
      json: { configured: true, user: { id: "41", login: "fixture" } },
    }),
  );
  await page.route("**/api/github/repositories", (route) => {
    if (route.request().method() === "POST")
      return route.fulfill({ status: 422, json: { error: 422 } });
    return route.fulfill({
      json: {
        selected: [],
        repositories: revoked
          ? []
          : [
              {
                id: "5",
                ownerId: "7",
                installationId: "6",
                name: "fixture/native",
              },
            ],
        revoked,
      },
    });
  });
  await page.goto("/dashboard/repositories");
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  const message = page.getByRole("main").getByRole("alert");
  await expect(message).toContainText("Unsupported project");
  revoked = true;
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(message).toContainText("no longer accessible");
  await expect(page.getByText("fixture/native")).toHaveCount(0);
});
