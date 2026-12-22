import { randomUUID, randomBytes } from "node:crypto";
import { sessionDigest } from "../src/github/credentials";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { githubStore } from "../src/github/store";
import { databaseUrl } from "@perfpilot/config";

async function verify() {
  const db = new PrismaClient({ datasourceUrl: databaseUrl() });
  const store = githubStore(db);
  const key = "fixture-" + randomUUID();
  const tokenKey = randomBytes(32);
  const sid = sessionDigest(randomUUID());
  const user = { id: key, login: "fixture" };
  const session = { user, token: randomUUID(), expires: Date.now() + 300000 };
  const item = {
    id: key,
    ownerId: key,
    installationId: key,
    name: "fixture/site",
    framework: "React" as const,
    commit: "a".repeat(40),
    sourcePaths: ["src/main.tsx"],
    accountType: "Organization",
    repositorySelection: "selected",
    defaultBranch: "main",
    isPrivate: true,
  };
  try {
    await store.login(user, session, sid, tokenKey, "none");
    const row = await db.githubSession.findUniqueOrThrow({
      where: { id: sid },
    });
    assert.ok(!Buffer.from(row.sealedToken).includes(session.token));
    assert.deepEqual(await githubStore(db).session(sid, tokenKey), session);
    await store.save(key, item, sid);
    await store.save(key, item, sid);
    assert.deepEqual((await store.read(key, [item])).selected, [item]);
    assert.equal((await store.read(key + "other", [item])).selected.length, 0);
    assert.equal((await store.read(key, [])).revoked, true);
    await store.disconnect(key + "other", key);
    assert.equal((await store.read(key, [item])).selected.length, 1);
    await store.disconnect(key, key);
    await store.disconnect(key, key);
    assert.equal(
      await db.integrationEvent.count({
        where: { repositoryId: key, action: "repository.disconnect" },
      }),
      1,
    );
    assert.equal((await store.read(key, [item])).selected.length, 0);
    await store.save(key, item, sid);
    const audit = await db.audit.create({
      data: {
        id: key,
        userId: key,
        repositoryId: key,
        commit: item.commit,
        findings: {
          create: {
            rule: "fixture",
            severity: "LOW",
            summary: "fixture",
            analyses: {
              create: {
                model: "fixture",
                optimizations: {
                  create: {
                    summary: "fixture",
                    patches: {
                      create: {
                        id: key,
                        revision: 1,
                        artifactRef: key,
                        tests: { create: { suite: "fixture" } },
                        verifications: { create: {} },
                        pullRequest: { create: { branch: key } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        executions: {
          create: {
            agent: "fixture",
            usage: { create: { model: "fixture", requestId: key } },
          },
        },
      },
    });
    assert.equal(audit.status, "PENDING");
    await assert.rejects(
      db.audit.update({ where: { id: key }, data: { score: 101 } }),
    );
    await assert.rejects(
      db.modelUsageLog.update({
        where: { requestId: key },
        data: { inputTokens: -1 },
      }),
    );
    await assert.rejects(db.audit.delete({ where: { id: key } }), {
      code: "P2003",
    });
    assert.equal(
      await store.delivery(key, { installationId: key, removed: [key] }),
      true,
    );
    assert.equal(
      await store.delivery(key, { installationId: key, removed: [key] }),
      false,
    );
    assert.equal((await store.read(key, [item])).selected.length, 0);
    assert.equal(
      (await db.repository.findUniqueOrThrow({ where: { id: key } })).status,
      "REVOKED",
    );
    await store.disconnect(key);
    assert.equal(await store.session(sid, tokenKey), undefined);
    await assert.rejects(store.save(key, item, sid), { status: 401 });
    assert.equal(
      await db.integrationEvent.count({ where: { deliveryId: key } }),
      1,
    );
    assert.equal(await db.audit.count({ where: { id: key } }), 1);
    await db.pullRequest.delete({ where: { patchId: key } });
    await db.audit.delete({ where: { id: key } });
    assert.equal(
      await db.modelUsageLog.count({ where: { requestId: key } }),
      0,
    );
    console.log("Onboarding database fixture passed");
  } finally {
    try {
      await db.pullRequest.deleteMany({ where: { patchId: key } });
      await db.audit.deleteMany({ where: { id: key } });
      await db.gitHubInstallation.deleteMany({ where: { id: key } });
      await db.user.deleteMany({ where: { id: key } });
      await db.integrationEvent.deleteMany({
        where: {
          OR: [{ actorId: { in: [key, key + "other"] } }, { deliveryId: key }],
        },
      });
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
