ALTER TABLE "PullRequest"
  ADD COLUMN "url" TEXT,
  ADD COLUMN "headSha" TEXT,
  ADD COLUMN "experimentId" TEXT,
  ADD COLUMN "approvedBy" TEXT,
  ADD COLUMN "approvedAt" TIMESTAMP(3),
  ADD COLUMN "baseBranch" TEXT,
  ADD COLUMN "revision" INTEGER;
