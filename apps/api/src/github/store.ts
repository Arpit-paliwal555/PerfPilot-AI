import type { PrismaClient } from "@prisma/client";
import type {
  GitHubIdentity,
  SelectedRepository,
  GitHubRepository,
} from "@perfpilot/shared";
import { matches, AccessError, type Session } from "./domain";
import { openToken, sealToken } from "./credentials";

export type Revocation = {
  installationId?: string;
  removed?: string[];
  userId?: string;
  repositoryId?: string;
};
export function githubStore(db: PrismaClient) {
  return {
    async login(
      user: GitHubIdentity,
      session: Session,
      id: string,
      key: Buffer,
      previous: string,
    ) {
      const binding = {
        id,
        userId: user.id,
        expiresAt: new Date(session.expires),
      };
      await db.$transaction(async (tx) => {
        await tx.user.upsert({
          where: { id: user.id },
          create: user,
          update: { login: user.login, status: "ACTIVE" },
        });
        await tx.githubSession.deleteMany({
          where: { OR: [{ id: previous }, { expiresAt: { lte: new Date() } }] },
        });
        await tx.githubSession.create({
          data: {
            ...binding,
            sealedToken: sealToken(session.token, key, binding),
          },
        });
        await tx.integrationEvent.create({
          data: { actorId: user.id, action: "login" },
        });
      });
    },
    async session(id: string, key: Buffer): Promise<Session | undefined> {
      const row = await db.githubSession.findUnique({
        where: { id },
        include: { user: true },
      });
      if (!row) return;
      if (
        row.expiresAt.getTime() > Date.now() &&
        row.user.status === "ACTIVE"
      ) {
        try {
          return {
            user: { id: row.userId, login: row.user.login },
            expires: row.expiresAt.getTime(),
            token: openToken(row.sealedToken, key, row),
          };
        } catch {
          /* Reject a rotated key or invalid authentication tag. */
        }
      }
      await db.githubSession.deleteMany({ where: { id } });
    },
    async logout(id: string) {
      await db.$transaction(async (tx) => {
        const session = await tx.githubSession.findUnique({ where: { id } });
        if (!session) return;
        const deleted = await tx.githubSession.deleteMany({ where: { id } });
        if (!deleted.count) return;
        await tx.integrationEvent.create({
          data: { action: "logout", actorId: session.userId },
        });
      });
    },
    async disconnect(userId: string, repositoryId?: string) {
      await db.$transaction(async (tx) => {
        const deleted = await tx.selection.deleteMany({
          where: { userId, repositoryId },
        });
        if (repositoryId && !deleted.count) return;
        if (!repositoryId) {
          await tx.githubSession.deleteMany({ where: { userId } });
          await tx.user.update({
            where: { id: userId },
            data: { status: "REVOKED" },
          });
        }
        await tx.integrationEvent.create({
          data: {
            actorId: userId,
            repositoryId,
            action: repositoryId
              ? "repository.disconnect"
              : "account.disconnect",
          },
        });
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
        if (
          found &&
          repo.status === "ACTIVE" &&
          repo.installation.status === "ACTIVE" &&
          (framework === "Next.js" || framework === "React")
        )
          selected.push({
            ...found,
            commit: row.commit,
            framework,
            sourcePaths: row.sourcePaths,
            defaultBranch: repo.defaultBranch ?? undefined,
            isPrivate: repo.isPrivate ?? undefined,
            accountType: repo.installation.accountType ?? undefined,
            repositorySelection:
              repo.installation.repositorySelection ?? undefined,
          });
      }
      return {
        repositories: available,
        selected,
        revoked: selected.length < previous.length,
      };
    },
    async save(userId: string, repo: SelectedRepository, sessionId: string) {
      const { installationId, ownerId, id, name, commit, framework } = repo;
      await db.$transaction(
        async (tx) => {
          const actor = await tx.githubSession.findFirst({
            where: {
              id: sessionId,
              userId,
              expiresAt: { gt: new Date() },
              user: { status: "ACTIVE" },
            },
          });
          if (!actor) throw new AccessError(401);
          const meta = {
            ownerLogin: name.split("/")[0],
            accountType: repo.accountType,
            repositorySelection: repo.repositorySelection,
          };
          const installation = await tx.gitHubInstallation.upsert({
            where: { id: installationId },
            create: { id: installationId, ownerId, ...meta },
            update: { ...meta, status: "ACTIVE" },
          });
          if (installation.ownerId !== ownerId) throw new AccessError(403);
          // A transferred repository must never inherit previous users' selections.
          await tx.selection.deleteMany({
            where: {
              repositoryId: id,
              repository: { installationId: { not: installationId } },
            },
          });
          const fields = {
            name,
            installationId,
            defaultBranch: repo.defaultBranch,
            isPrivate: repo.isPrivate,
          };
          await tx.repository.upsert({
            where: { id },
            create: { id, ...fields },
            update: { ...fields, status: "ACTIVE" },
          });
          const key = { userId, repositoryId: id };
          await tx.selection.upsert({
            where: { userId_repositoryId: key },
            create: {
              ...key,
              commit,
              framework,
              sourcePaths: repo.sourcePaths ?? [],
            },
            update: { commit, framework, sourcePaths: repo.sourcePaths ?? [] },
          });
          await tx.integrationEvent.create({
            data: {
              action: "repository.connect",
              actorId: userId,
              repositoryId: id,
              installationId,
            },
          });
        },
        { isolationLevel: "Serializable" },
      );
    },
    async delivery(id: string, event: Revocation) {
      return db.$transaction(async (tx) => {
        const result = await tx.webhookDelivery.createMany({
          data: [{ id }],
          skipDuplicates: true,
        });
        if (!result.count) return false;
        if (event.userId) {
          await tx.githubSession.deleteMany({
            where: { userId: event.userId },
          });
          await tx.selection.deleteMany({ where: { userId: event.userId } });
          await tx.user.updateMany({
            where: { id: event.userId },
            data: { status: "REVOKED" },
          });
        }
        if (event.installationId && !event.removed)
          await tx.gitHubInstallation.updateMany({
            where: { id: event.installationId },
            data: { status: "REVOKED" },
          });
        if (event.repositoryId || event.installationId) {
          const where = {
            installationId: event.installationId,
            id: event.removed ? { in: event.removed } : event.repositoryId,
          };
          await tx.selection.deleteMany({ where: { repository: where } });
          await tx.repository.updateMany({
            where,
            data: { status: "REVOKED" },
          });
        }
        await tx.integrationEvent.create({
          data: {
            action: Object.keys(event).length
              ? "webhook.revocation"
              : "webhook.received",
            deliveryId: id,
            actorId: event.userId,
            repositoryId: event.repositoryId,
            installationId: event.installationId,
          },
        });
        return true;
      });
    },
  };
}
export type Store = ReturnType<typeof githubStore>;
