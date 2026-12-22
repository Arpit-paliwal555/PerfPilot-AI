ALTER TABLE "Audit"
  ADD COLUMN "target" TEXT,
  ADD COLUMN "sessionHash" TEXT,
  ADD COLUMN "metrics" JSONB,
  ADD COLUMN "sealedReport" BYTEA,
  ADD COLUMN "failure" TEXT;
CREATE UNIQUE INDEX "one_active_lighthouse_per_user" ON "Audit" ("userId")
  WHERE "target" IS NOT NULL AND "status" IN ('PENDING','RUNNING');
