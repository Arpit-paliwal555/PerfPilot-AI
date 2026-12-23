# Phase 3 storage

Run `npm run migrate` from the configured workspace before starting the API. The persistence migration reuses the GithubUser and Installation tables through Prisma mappings for User and GitHubInstallation. Back up existing data before deploying. Reverting the application alone does not undo the migration.

Repository records identify GitHub projects. Selection associates a user with a repository, revision and source metadata. Access must be checked again against GitHub. Removing a selection leaves shared identities and historical records intact.

GithubSession stores a digest of the browser session identifier and an authenticated, encrypted user token. IntegrationEvent records integration actions. WebhookDelivery prevents duplicate application of a delivery.

Audit and AuditFinding represent measurements and issues. AIAnalysis and Optimization describe proposed changes. CodePatch represents a revision-specific patch. TestRun and VerificationRun capture testing and performance verification. PullRequest references a patch and restricts deletion of that patch. AgentExecution and ModelUsageLog track execution and usage. These tables provide storage only. No pipeline work is triggered by onboarding.

See the [schema](../../apps/api/prisma/schema.prisma) for relation-specific deletion policies and indexes. The [migration](../../apps/api/prisma/migrations/202612220002_persistence/migration.sql) also enforces SQL checks. Use migrations to reproduce these constraints.

## Phase 4

The Lighthouse migration adds optional target, sessionHash, metrics, failure and sealedReport fields on Audit. A partial unique index allows one pending or running URL audit per user. The report is a private encrypted blob. Historical records may outlive selection removal. Restrict access to the database and backups.

## Phase 5

The investigation migration adds AIAnalysis.report and AgentExecution model, effort, rationale and findingKey. Partial unique indexes enforce one running execution and one successful structured report per finding. ModelUsageLog stores available usage linked by execution ID. No source excerpts are stored by the investigation service.
