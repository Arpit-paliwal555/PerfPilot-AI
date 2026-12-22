export type Health = { service: "web" | "api"; status: "ok" | "unavailable" };
export function health(service: Health["service"], ready = true): Health {
  return { service, status: ready ? "ok" : "unavailable" };
}
export const queueName = "perfpilot-health";
export type GitHubIdentity = { id: string; login: string };
export type GitHubRepository = {
  id: string;
  installationId: string;
  ownerId: string;
  name: string;
};
export type SelectedRepository = GitHubRepository & {
  framework: RepositorySummary["framework"];
  commit: string;
  sourcePaths?: string[];
  defaultBranch?: string;
  isPrivate?: boolean;
  accountType?: string;
  repositorySelection?: string;
};
export type GitHubSession = {
  configured: boolean;
  user: GitHubIdentity | null;
  installUrl?: string;
};
export type RepositoryAccess = {
  repositories: GitHubRepository[];
  selected: SelectedRepository[];
  revoked: boolean;
};
export type AuditSample = {
  date: string;
  score: number;
  lcpMs: number;
  inpMs: number | null;
  cls: number;
};
export type RepositorySummary = {
  name: string;
  framework: "React" | "Next.js";
  status: "Not audited" | "Queued" | "Running" | "Completed" | "Failed";
  lastAudit: string | null;
  score: number | null;
};
export type Optimization = {
  summary: string;
  severity: "Low" | "Medium" | "High" | "Critical";
  files: string[];
  explanation: string;
  improvement: string;
  diff: string | null;
  verification: "Pending" | "Verified" | "Failed" | "Inconclusive";
};
export type ProbeResult = { worker: "ok" };
export function processProbe(job: { name: string }): ProbeResult {
  if (job.name !== "ping") throw new Error("Unsupported job");
  return { worker: "ok" };
}
