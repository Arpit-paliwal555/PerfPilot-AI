import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { githubStore } from "../src/github/store";
import { databaseUrl } from "@perfpilot/config";

async function verify() {
  const db = new PrismaClient({ datasourceUrl: databaseUrl() });
  const store = githubStore(db);
  const key = "fixture-" + randomUUID();
  const item = {
    id: key,
    ownerId: key,
    installationId: key,
    name: "fixture/site",
    framework: "React" as const,
    commit: "a".repeat(40),
  };
  try {
    await store.login({ id: key, login: "fixture" });
    await store.save(key, item);
    await store.save(key, item);
    assert.deepEqual((await store.read(key, [item])).selected, [item]);
    assert.equal((await store.read(key + "other", [item])).selected.length, 0);
    assert.equal((await store.read(key, [])).revoked, true);
    assert.equal(
      await store.delivery(key, { installationId: key, removed: [key] }),
      true,
    );
    assert.equal(
      await store.delivery(key, { installationId: key, removed: [key] }),
      false,
    );
    assert.equal((await store.read(key, [item])).selected.length, 0);
    console.log("Onboarding database fixture passed");
  } finally {
    try {
      await db.installation.deleteMany({ where: { id: key } });
      await db.githubUser.deleteMany({ where: { id: key } });
      await db.webhookDelivery.deleteMany({ where: { id: key } });
    } finally {
      await db.$disconnect();
    }
  }
}
verify().catch(() => {
  console.error("Onboarding database check failed");
  process.exitCode = 1;
});
