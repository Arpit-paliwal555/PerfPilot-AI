import { z } from "zod";
import type {
  GitHubIdentity,
  GitHubRepository,
  SelectedRepository,
} from "@perfpilot/shared";

export type Session = { user: GitHubIdentity; token: string; expires: number };
export interface Provider {
  draftRequest?: (
    token: string,
    route: string,
    params?: Record<string, unknown>,
  ) => Promise<unknown>;
  login(code: string, verifier: string): Promise<Session>;
  discover(session: Session): Promise<GitHubRepository[]>;
  inspect(
    session: Session,
    repo: GitHubRepository,
    investigation?: {
      commit: string;
      visit: (path: string, source: string) => void;
      snapshot?: (files: Record<string, string>) => void;
    },
  ): Promise<SelectedRepository>;
}
export class AccessError extends Error {
  constructor(public readonly status: 401 | 403 | 422 | 429 | 503) {
    super("GitHub request rejected");
    this.name = "AccessError";
  }
}
export const selection = z
  .object({
    id: z.string().regex(/^[1-9]\d{0,15}$/),
    installationId: z.string().regex(/^[1-9]\d{0,15}$/),
    ownerId: z.string().regex(/^[1-9]\d{0,15}$/),
  })
  .strict();
export function matches(
  a: Pick<GitHubRepository, "id" | "ownerId" | "installationId">,
  b: GitHubRepository,
) {
  return (
    a.id === b.id &&
    a.ownerId === b.ownerId &&
    a.installationId === b.installationId
  );
}
export function detectFramework(raw: string): SelectedRepository["framework"] {
  try {
    const deps = z.record(z.string(), z.string().trim().min(1)).optional();
    const manifest = z
      .object({ dependencies: deps, devDependencies: deps })
      .parse(JSON.parse(raw));
    const all = { ...manifest.devDependencies, ...manifest.dependencies };
    if (
      !all.react ||
      !all["react-dom"] ||
      all["react-native"] ||
      all.nuxt ||
      all["@angular/core"] ||
      all.vue ||
      all.gatsby ||
      all["@remix-run/react"]
    )
      throw new Error();
    return all.next ? "Next.js" : "React";
  } catch {
    throw new AccessError(422);
  }
}
export async function authorize(
  provider: Provider,
  session: Session,
  wanted: z.infer<typeof selection>,
) {
  if (session.expires <= Date.now()) throw new AccessError(401);
  const available = await provider.discover(session);
  const repo = available.find((r) => matches(wanted, r));
  if (!repo) throw new AccessError(403);
  const checked = await provider.inspect(session, repo);
  if (!matches(wanted, checked) || checked.name !== repo.name)
    throw new AccessError(403);
  return checked;
}
