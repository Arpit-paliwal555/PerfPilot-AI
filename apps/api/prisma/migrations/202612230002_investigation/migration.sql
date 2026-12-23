ALTER TABLE "AIAnalysis" ADD COLUMN "report" JSONB;
ALTER TABLE "AgentExecution" ADD COLUMN "model" TEXT, ADD COLUMN "effort" TEXT,
 ADD COLUMN "rationale" TEXT, ADD COLUMN "findingKey" TEXT;
CREATE UNIQUE INDEX "one_running_investigation" ON "AgentExecution" ("findingKey")
 WHERE "status" = 'RUNNING' AND "findingKey" IS NOT NULL;
CREATE UNIQUE INDEX "one_completed_investigation" ON "AIAnalysis" ("findingId")
 WHERE "status" = 'SUCCEEDED' AND "report" IS NOT NULL;
