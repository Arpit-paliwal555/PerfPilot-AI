export type Health = { service: "web" | "api"; status: "ok" | "unavailable" };
export function health(service: Health["service"], ready = true): Health {
  return { service, status: ready ? "ok" : "unavailable" };
}
export const queueName = "perfpilot-health";
export const auditQueue = "perfpilot-lighthouse";
export type LabMetrics = {
  fcpMs: number;
  lcpMs: number;
  speedIndexMs: number;
  tbtMs: number;
  cls: number;
};
export type AuditView = {
  mode: "repository" | "url";
  stage?: string;
  id: string;
  repositoryId: string | null;
  commit: string;
  createdAt: string;
  status: "PENDING" | "RUNNING" | "SUCCEEDED" | "FAILED" | "CANCELLED";
  score: number | null;
  metrics: LabMetrics | null;
  failure: string | null;
  findings: { id: string; rule: string; severity: string; summary: string }[];
};
export type LabDetails = {
  version: string;
  requests: number;
  bytes: number;
  missing: number;
  checks: { id: string; title: string; score: number | null; value: string }[];
};
export type Investigation = {
  findingId: string;
  rule: string;
  metric: string;
  observed: string;
  commit: string;
  references: { path: string; start: number; end: number }[];
  hypothesis: string;
  confidence: "low" | "medium";
  priority: "high" | "medium" | "low";
  benefit: string;
  fix: string;
  risks: string;
  validation: string;
  uncertainty: string;
};
export const supportedFindings = [
  "image-delivery-insight",
  "unused-javascript",
  "bootup-time",
  "render-blocking-insight",
];
export type GitHubIdentity = { id: string; login: string };
export type GitHubRepository = {
  id: string;
  installationId: string;
  ownerId: string;
  name: string;
};
export type SelectedRepository = GitHubRepository & {
  latestAudit?: Pick<AuditView, "status" | "createdAt" | "score">;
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
  status:
    "Cancelled" | "Not audited" | "Queued" | "Running" | "Completed" | "Failed";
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

export type PatchReview = {
  id: string;
  revision: number;
  applied: boolean;
  commit: string;
  rule: string;
  path: string;
  line: number;
  before: string;
  after: string;
  plan: string;
  risk: string;
  explanation: string;
  impact: string;
  observed: string;
};

export const requiredChecks = [
  "integrity",
  "typecheck",
  "lint",
  "project",
  "build",
  "functional",
] as const;
export type RegressionCheck = {
  variant: "baseline" | "candidate";
  check: (typeof requiredChecks)[number];
  command: string;
  log: string;
  status:
    "passed" | "failed" | "timed out" | "unsupported" | "infrastructure error";
  exit: number | null;
  ms: number;
  detail: string;
};
export type DraftPreview = {
  before: string;
  after: string;
  repository: string;
  base: string;
  title: string;
  body: string;
  experimentId: string;
  digest: string;
};
export type RegressionView = {
  draft?: { url?: string; preview?: DraftPreview; blocked?: string };

  applied?: boolean;
  experiments?: ExperimentView[];
  patchId: string;
  revision: number;
  commit: string;
  runId: string | null;
  status: "idle" | "CANCELLED" | "PENDING" | "RUNNING" | "FAILED" | "SUCCEEDED";
  outcome: RegressionCheck["status"] | null;
  checks: RegressionCheck[];
  eligible: boolean;
};

export function eligible(checks: RegressionCheck[]) {
  return (
    checks.length === 2 * requiredChecks.length &&
    ["baseline", "candidate"].every((v) =>
      requiredChecks.every((k) =>
        checks.some(
          (r) =>
            r.variant === v &&
            r.check === k &&
            r.status === "passed" &&
            r.exit === 0,
        ),
      ),
    )
  );
}

export const metricNames = [
  "score",
  "lcpMs",
  "fcpMs",
  "tbtMs",
  "cls",
  "speedIndexMs",
] as const;
export type MetricName = (typeof metricNames)[number];
export type Variant = "baseline" | "candidate";
export type Observation = LabMetrics & {
  score: number;
  variant: Variant;
  ordinal: number;
};
export type Conclusion =
  | "Verified improvement"
  | "No meaningful change"
  | "Regression"
  | "Inconclusive"
  | "Verification failed";
export type Comparison = {
  metric: MetricName;
  baseline: number;
  candidate: number;
  delta: number;
  percent: number | null;
  baselineRange: number;
  candidateRange: number;
  threshold: number;
};
export type ExperimentSummary = {
  conclusion: Conclusion;
  reason: string;
  checks: RegressionCheck[];
  samples: Observation[];
  comparison: Comparison[];
  environment?: {
    lighthouse: string;
    chrome: string;
    formFactor: string;
    throttling: string;
    fingerprint: string;
    platform: string;
    node: string;
    cpus: number;
    memoryMiB: number;
  };
};
export type ExperimentView = {
  id: string;
  createdAt: string;
  revision: number;
  status: string;
  summary: ExperimentSummary | null;
  completed: number;
};

export type WorkflowStatus =
  | "Queued"
  | "Running"
  | "Awaiting approval"
  | "Completed"
  | "Failed"
  | "Cancelled";
export type WorkflowStep =
  "Audit" | "Investigation" | "Optimization" | "Tests" | "Benchmark" | "Draft";
export type WorkflowItem = {
  score: number | null;
  repositoryId: string;
  repository: string;
  commit: string;
  auditId: string;
  mode: AuditView["mode"];
  started: string;
  findingId?: string;
  rule?: string;
  step: WorkflowStep;
  status: WorkflowStatus;
  detail: string;
  cancel?: { kind: "audit" | "tests" | "experiment"; id: string };
};
