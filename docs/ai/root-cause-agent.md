# Root cause investigation

Run the [audit engine](../architecture/audit-engine.md) with a connected repository. Apply migrations with `npm run migrate`. Configure OPENAI_API_KEY on the API server and restart it. Keep AUDIT_KEY available for report decryption. Review your organization's source sharing policy before enabling this integration.

Open a successful audit, select **Investigate finding** and confirm permission to share the diagnostic and selected source lines with OpenAI. Opening the report alone does not trigger a paid request. Completed reports can be reopened without another model call.

## Trust boundaries

GET /api/github/analysis?findingId=… checks identity, ownership and the selected revision. POST /api/github/analysis accepts only a findingId and explicit boolean consent. It uses the same origin and session protections as repository selection.

The API checks successful audit ownership, opens the AES-GCM report with the audit ID, and looks up the exact failing rule and lab measurement. The GitHub reader verifies installation, permissions and framework, then reads regular blobs pinned to the selected commit. It checks up to three supported entry files, each at most 256 KiB. The code is never executed. The selection must still be authorized before inference and again before saving.

A deterministic filter ranks up to ten candidate lines by matching resource names and code patterns. Large lines and common secret indicators are skipped. This heuristic cannot guarantee removal of all secrets. Source excerpts can contain private information. No raw report, repository token or full source file is intentionally submitted. The agent receives a measured observation and untrusted excerpts with opaque reference IDs. It has no tools, write permissions or network access beyond the OpenAI request. SDK tracing is disabled and Responses storage is off. These settings do not establish zero data retention.

## Reading the report

Observed evidence is derived from Lighthouse. The server supplies the finding ID, metric, rule, revision and source ranges. The model returns a tentative hypothesis, qualitative benefit, priority, risks, action and validation method. A strict schema and local checks reject unknown IDs, duplicate citations, extra fields and prohibited prose. A matched basename is only supporting evidence. Confidence is capped at medium and falls to low without a name match. Empty references mean no source connection was established. The measured deployment may differ from the selected revision.

Analysis covers image delivery, unused JavaScript, script execution and render blocking. It does not trace compiled chunks to source maps, inspect the full repository, establish causality, change code or verify gains. Treat all recommendations as review material.

Completed reports are stored in AIAnalysis.report. AgentExecution records lifecycle and model settings. ModelUsageLog records available response metadata. A database constraint prevents concurrent executions for the same finding. An interrupted execution becomes eligible for recovery on a later request after four minutes. The API limits investigations to ten per user per hour. There is no automatic model retry.

## Review constraints

Candidate excerpts are limited to literal resource attributes, background URLs and import expressions. The filter drops lines with query strings, fragments and common comment markers. Resource matching uses the literal basename, so unrelated text such as an alt attribute cannot supply a basename match. This conservative heuristic can miss dynamic and multiline code. A name match alone remains weak evidence.
