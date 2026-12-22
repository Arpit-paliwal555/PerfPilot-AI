import type { PrismaClient } from "@prisma/client";
import type {
  GitHubIdentity,
  SelectedRepository,
  GitHubRepository,
} from "@perfpilot/shared";
import { matches, AccessError } from "./domain";

export type Revocation = {
  installationId?: string;
  removed?: string[];
  userId?: string;
  repositoryId?: string;
};
export function githubStore(db: PrismaClient) {
  return {
    async login(user: GitHubIdentity) {
      await db.githubUser.upsert({
        where: { id: user.id },
        create: user,
        update: { login: user.login },
      });
    },
    async read(userId: string, available: GitHubRepository[]) {
      const previous = await db.selection.findMany({
        where: { userId },
        include: { repository: { include: { installation: true } } },
        orderBy: { updatedAt: "desc" },
      });
      const selected: SelectedRepository[] = [];
      for (const row of previous) {
        const { repository: repo, framework } = row;
        const found = available.find((item) =>
          matches(
            {
              id: repo.id,
              installationId: repo.installationId,
              ownerId: repo.installation.ownerId,
            },
            item,
          ),
        );
        if (found && (framework === "Next.js" || framework === "React"))
          selected.push({ ...found, commit: row.commit, framework });
      }
      return {
        repositories: available,
        selected,
        revoked: selected.length < previous.length,
      };
    },
    async save(userId: string, repo: SelectedRepository) {
      const { installationId, ownerId, id, name, commit, framework } = repo;
      await db.$transaction(async (tx) => {
        const installation = await tx.installation.upsert({
          where: { id: installationId },
          create: { id: installationId, ownerId },
          update: {},
        });
        if (installation.ownerId !== ownerId) throw new AccessError(403);
        // A transferred repository must never inherit previous users' selections.
        await tx.repository.deleteMany({
          where: { id, installationId: { not: installationId } },
        });
        await tx.repository.upsert({
          where: { id },
          create: { id, name, installationId },
          update: { name },
        });
        const key = { userId, repositoryId: id };
        await tx.selection.upsert({
          where: { userId_repositoryId: key },
          create: { ...key, commit, framework },
          update: { commit, framework },
        });
      });
    },
    async delivery(id: string, event: Revocation) {
      return db.$transaction(async (tx) => {
        const result = await tx.webhookDelivery.createMany({
          data: [{ id }],
          skipDuplicates: true,
        });
        if (!result.count) return false;
        if (event.userId)
          await tx.githubUser.deleteMany({ where: { id: event.userId } });
        if (event.repositoryId)
          await tx.repository.deleteMany({ where: { id: event.repositoryId } });
        if (event.installationId) {
          if (event.removed)
            await tx.repository.deleteMany({
              where: {
                installationId: event.installationId,
                id: { in: event.removed },
              },
            });
          else
            await tx.installation.deleteMany({
              where: { id: event.installationId },
            });
        }
        return true;
      });
    },
  };
}
export type Store = ReturnType<typeof githubStore>;
