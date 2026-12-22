BEGIN;

-- CreateEnum
CREATE TYPE "IntegrationStatus" AS ENUM ('ACTIVE', 'REVOKED');

-- CreateEnum
CREATE TYPE "RunStatus" AS ENUM ('PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "Severity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "PRStatus" AS ENUM ('PENDING', 'DRAFT', 'OPEN', 'CLOSED', 'MERGED', 'FAILED');

-- AlterTable
ALTER TABLE "GithubUser" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "status" "IntegrationStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "Installation" ADD COLUMN     "accountType" TEXT,
ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "ownerLogin" TEXT,
ADD COLUMN     "repositorySelection" TEXT,
ADD COLUMN     "status" "IntegrationStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "Repository" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "defaultBranch" TEXT,
ADD COLUMN     "isPrivate" BOOLEAN,
ADD COLUMN     "status" "IntegrationStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "Selection" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "sourcePaths" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "GithubSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sealedToken" BYTEA NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GithubSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntegrationEvent" (
    "id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "actorId" TEXT,
    "repositoryId" TEXT,
    "installationId" TEXT,
    "deliveryId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IntegrationEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Audit" (
    "id" TEXT NOT NULL,
    "status" "RunStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT,
    "repositoryId" TEXT,
    "commit" CHAR(40) NOT NULL,
    "score" INTEGER,
    "reportRef" TEXT,

    CONSTRAINT "Audit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditFinding" (
    "id" TEXT NOT NULL,
    "status" "RunStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "auditId" TEXT NOT NULL,
    "rule" TEXT NOT NULL,
    "severity" "Severity" NOT NULL,
    "summary" TEXT NOT NULL,

    CONSTRAINT "AuditFinding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AIAnalysis" (
    "id" TEXT NOT NULL,
    "status" "RunStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "findingId" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "explanation" TEXT,

    CONSTRAINT "AIAnalysis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Optimization" (
    "id" TEXT NOT NULL,
    "status" "RunStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "analysisId" TEXT NOT NULL,
    "summary" TEXT NOT NULL,

    CONSTRAINT "Optimization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CodePatch" (
    "id" TEXT NOT NULL,
    "status" "RunStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "optimizationId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "artifactRef" TEXT NOT NULL,

    CONSTRAINT "CodePatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TestRun" (
    "id" TEXT NOT NULL,
    "status" "RunStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "patchId" TEXT NOT NULL,
    "suite" TEXT NOT NULL,
    "exitCode" INTEGER,
    "reportRef" TEXT,

    CONSTRAINT "TestRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationRun" (
    "id" TEXT NOT NULL,
    "status" "RunStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "patchId" TEXT NOT NULL,
    "baselineScore" INTEGER,
    "candidateScore" INTEGER,
    "reportRef" TEXT,

    CONSTRAINT "VerificationRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PullRequest" (
    "id" TEXT NOT NULL,
    "status" "PRStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "patchId" TEXT NOT NULL,
    "branch" TEXT NOT NULL,
    "githubId" TEXT,
    "number" INTEGER,

    CONSTRAINT "PullRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentExecution" (
    "id" TEXT NOT NULL,
    "status" "RunStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "auditId" TEXT NOT NULL,
    "agent" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "AgentExecution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModelUsageLog" (
    "id" TEXT NOT NULL,
    "status" "RunStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "executionId" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "requestId" TEXT,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "costUsd" DECIMAL(16,8),

    CONSTRAINT "ModelUsageLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GithubSession_userId_idx" ON "GithubSession"("userId");

-- CreateIndex
CREATE INDEX "GithubSession_expiresAt_idx" ON "GithubSession"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationEvent_deliveryId_key" ON "IntegrationEvent"("deliveryId");

-- CreateIndex
CREATE INDEX "IntegrationEvent_actorId_createdAt_idx" ON "IntegrationEvent"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "IntegrationEvent_repositoryId_createdAt_idx" ON "IntegrationEvent"("repositoryId", "createdAt");

-- CreateIndex
CREATE INDEX "IntegrationEvent_installationId_createdAt_idx" ON "IntegrationEvent"("installationId", "createdAt");

-- CreateIndex
CREATE INDEX "Audit_repositoryId_createdAt_idx" ON "Audit"("repositoryId", "createdAt");

-- CreateIndex
CREATE INDEX "Audit_userId_createdAt_idx" ON "Audit"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Audit_status_createdAt_idx" ON "Audit"("status", "createdAt");

-- CreateIndex
CREATE INDEX "AuditFinding_auditId_severity_idx" ON "AuditFinding"("auditId", "severity");

-- CreateIndex
CREATE INDEX "AuditFinding_status_createdAt_idx" ON "AuditFinding"("status", "createdAt");

-- CreateIndex
CREATE INDEX "AIAnalysis_findingId_createdAt_idx" ON "AIAnalysis"("findingId", "createdAt");

-- CreateIndex
CREATE INDEX "AIAnalysis_status_createdAt_idx" ON "AIAnalysis"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Optimization_analysisId_createdAt_idx" ON "Optimization"("analysisId", "createdAt");

-- CreateIndex
CREATE INDEX "Optimization_status_createdAt_idx" ON "Optimization"("status", "createdAt");

-- CreateIndex
CREATE INDEX "CodePatch_status_createdAt_idx" ON "CodePatch"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "CodePatch_optimizationId_revision_key" ON "CodePatch"("optimizationId", "revision");

-- CreateIndex
CREATE INDEX "TestRun_patchId_createdAt_idx" ON "TestRun"("patchId", "createdAt");

-- CreateIndex
CREATE INDEX "TestRun_status_createdAt_idx" ON "TestRun"("status", "createdAt");

-- CreateIndex
CREATE INDEX "VerificationRun_patchId_createdAt_idx" ON "VerificationRun"("patchId", "createdAt");

-- CreateIndex
CREATE INDEX "VerificationRun_status_createdAt_idx" ON "VerificationRun"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PullRequest_patchId_key" ON "PullRequest"("patchId");

-- CreateIndex
CREATE UNIQUE INDEX "PullRequest_githubId_key" ON "PullRequest"("githubId");

-- CreateIndex
CREATE INDEX "PullRequest_status_createdAt_idx" ON "PullRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "AgentExecution_auditId_createdAt_idx" ON "AgentExecution"("auditId", "createdAt");

-- CreateIndex
CREATE INDEX "AgentExecution_status_createdAt_idx" ON "AgentExecution"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ModelUsageLog_requestId_key" ON "ModelUsageLog"("requestId");

-- CreateIndex
CREATE INDEX "ModelUsageLog_executionId_createdAt_idx" ON "ModelUsageLog"("executionId", "createdAt");

-- CreateIndex
CREATE INDEX "ModelUsageLog_status_createdAt_idx" ON "ModelUsageLog"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Installation_ownerId_idx" ON "Installation"("ownerId");

-- AddForeignKey
ALTER TABLE "GithubSession" ADD CONSTRAINT "GithubSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "GithubUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Audit" ADD CONSTRAINT "Audit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "GithubUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Audit" ADD CONSTRAINT "Audit_repositoryId_fkey" FOREIGN KEY ("repositoryId") REFERENCES "Repository"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditFinding" ADD CONSTRAINT "AuditFinding_auditId_fkey" FOREIGN KEY ("auditId") REFERENCES "Audit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AIAnalysis" ADD CONSTRAINT "AIAnalysis_findingId_fkey" FOREIGN KEY ("findingId") REFERENCES "AuditFinding"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Optimization" ADD CONSTRAINT "Optimization_analysisId_fkey" FOREIGN KEY ("analysisId") REFERENCES "AIAnalysis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CodePatch" ADD CONSTRAINT "CodePatch_optimizationId_fkey" FOREIGN KEY ("optimizationId") REFERENCES "Optimization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TestRun" ADD CONSTRAINT "TestRun_patchId_fkey" FOREIGN KEY ("patchId") REFERENCES "CodePatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationRun" ADD CONSTRAINT "VerificationRun_patchId_fkey" FOREIGN KEY ("patchId") REFERENCES "CodePatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PullRequest" ADD CONSTRAINT "PullRequest_patchId_fkey" FOREIGN KEY ("patchId") REFERENCES "CodePatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentExecution" ADD CONSTRAINT "AgentExecution_auditId_fkey" FOREIGN KEY ("auditId") REFERENCES "Audit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModelUsageLog" ADD CONSTRAINT "ModelUsageLog_executionId_fkey" FOREIGN KEY ("executionId") REFERENCES "AgentExecution"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Selection" ADD CONSTRAINT "selection_revision" CHECK ("commit" ~ '^[0-9a-f]{40}$' AND "framework" IN ('Next.js','React'));
ALTER TABLE "Audit" ADD CONSTRAINT "audit_bounds" CHECK ("score" BETWEEN 0 AND 100 AND "commit" ~ '^[0-9a-f]{40}$');
ALTER TABLE "VerificationRun" ADD CONSTRAINT "score_bounds" CHECK ("baselineScore" BETWEEN 0 AND 100 AND "candidateScore" BETWEEN 0 AND 100);
ALTER TABLE "CodePatch" ADD CONSTRAINT "positive_revision" CHECK ("revision" > 0);
ALTER TABLE "PullRequest" ADD CONSTRAINT "positive_number" CHECK ("number" > 0);
ALTER TABLE "AgentExecution" ADD CONSTRAINT "execution_order" CHECK ("finishedAt" IS NULL OR ("startedAt" IS NOT NULL AND "finishedAt" >= "startedAt"));
ALTER TABLE "ModelUsageLog" ADD CONSTRAINT "usage_bounds" CHECK ("inputTokens" >= 0 AND "outputTokens" >= 0 AND "costUsd" >= 0);
COMMIT;
