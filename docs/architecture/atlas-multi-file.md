# Atlas multi-file optimization

## Authorization and scope

Phase 11A is an operator-run extension to the isolated verification workflow. It is limited to the local Atlas revision cited by encrypted investigation 5a7da2bc-a635-492f-b381-9c770599b0a7. The runner verifies the authenticated report, exact pinned commit, rule and layout line. The local operator grants four paths independently of the template manifest. There is no HTTP input, branch write or GitHub publication capability in this runner. Existing API and worker job contracts still require their original single-line edits.

| Authorized path | Deterministic change |
| --- | --- |
| next.config.mjs | Generate one JSON per region under a content-versioned directory. Embed only the region codes, path and default labels. |
| src/app/layout.tsx | Remove the blocking script. |
| src/app/page.tsx | Keep IN local, cache successful responses in memory, abort stale fetches and ignore late results. Announce progress and failures and offer keyboard retry. |
| tests/atlas.test.mjs | Check generated translations, region count, default parity and known labels. |

The [server-side patch module](../../packages/config/src/atlas.ts) accepts only the exact eight-file snapshot and exact four-file authorization. It hashes every original blob and every trusted replacement template. No model or repository input supplies executable commands, paths or replacement text. New manifests require a code review. A private copy becomes visible only after all checks pass. Originals are never mutated. Failure or completion discards the overlay. The runner checks rollback against the original snapshot, and checks Git HEAD again during execution. The base commit, timestamps, output digests, stages, checks, bounded logs and Lighthouse reports are preserved in encrypted artifacts.

## Verification

The existing isolated worker rebuilds the patch from the manifest. It stages pinned dependencies and executes both variants under the same Docker policy. Both TSX files must be listed by TypeScript and ESLint. The Node test and Next build exercise the generator and test module. Playwright checks Enter and Space on both builds. The candidate also exercises local default rendering, lowercase input, repeat visits without refetch, malformed responses, rejected fetch, retry, a delayed request superseded by IN and invalid input. The expected deliberate abort is scoped to the delayed request. The timed DE lookup is a loopback smoke observation, not a field latency metric.

Before benchmarking, parse the original static dictionary as JSON without running JavaScript. Compare every label of all 280 versioned JSON files with that original and reject any missing, duplicate or extra region or remaining global script. Use the same tested static assets for the [matched protocol](../testing/benchmark-methodology.md). The [independent verifier](../../apps/worker/tests/atlas-verify.ts) reopens all six encrypted reports. Neither the threshold rules nor the publication service were changed.

## Local operator procedure

Keep the original ignored Atlas repository, audit key and investigation artifact. Follow [sandbox setup](../testing/regression-tests.md). From the monorepo root run the following in PowerShell, substituting the new run ID in the final command.

~~~powershell
npm.cmd run libs
node_modules\.bin\tsx.cmd --env-file=.env apps/worker/tests/atlas-split.ts
node_modules\.bin\tsx.cmd --env-file=.env apps/worker/tests/atlas-verify.ts <run-id>
~~~

The ignored .audit-evidence directory holds the run summary as RUN.bin, the check records as RUN-checks.bin, the event log as RUN-events.bin and the raw reports as RUN-ORDINAL-VARIANT.bin. Recreating a sample commit or losing the evidence key requires new investigation evidence. Never copy credentials into a runner. A local result cannot authorize publication to a remote project.
