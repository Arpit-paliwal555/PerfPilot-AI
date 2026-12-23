ALTER TABLE "VerificationRun"
 ADD COLUMN "revision" INTEGER CHECK ("revision" > 0),
 ADD COLUMN "sessionHash" TEXT,
 ADD COLUMN "summary" JSONB;
CREATE INDEX "VerificationRun_patchId_revision_createdAt_idx" ON "VerificationRun" ("patchId", "revision", "createdAt");
CREATE UNIQUE INDEX "one_active_experiment" ON "VerificationRun" ("patchId") WHERE "revision" IS NOT NULL AND "status" IN ('PENDING','RUNNING');
CREATE TABLE "ExperimentArtifact" (
 "id" TEXT PRIMARY KEY,
 "verificationId" TEXT NOT NULL REFERENCES "VerificationRun"("id") ON UPDATE CASCADE ON DELETE CASCADE,
 "ordinal" INTEGER NOT NULL CHECK ("ordinal" BETWEEN 1 AND 6),
 "variant" TEXT NOT NULL CHECK ("variant" IN ('baseline','candidate')),
 "sealedReport" BYTEA NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "ExperimentArtifact_verificationId_ordinal_key" ON "ExperimentArtifact" ("verificationId","ordinal");
