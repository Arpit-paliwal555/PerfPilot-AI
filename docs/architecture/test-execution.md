# Automated patch verification

Phase 7B replaces the six-check gate with regression-v2. Older TestRun records cannot qualify. Start from an applied patch in Optimization review, then choose **Test this revision** and **Run regression checks**. The tests API, serializable submission, job ID, live access checks and encrypted storage follow the [queue workflow](regression.md).

The API authenticates the encrypted overlay, reverses the recorded change and compares the restored file with the pinned GitHub blob. The worker checks the base and replacement SHA-256 digests and single changed line before staging dependencies. The candidate overlays one allowed file. Unmodified files, framework, dependency archives and execution limits are identical. Nothing is pushed.

| Required check per variant | Gate |
| --- | --- |
| Patch integrity | Both hashes and line constraints match |
| TypeScript | Root tsconfig, locked compiler, no emit, target listed, zero exit |
| ESLint | Locked ESLint, flat JS configuration, zero warnings, target present in results |
| Project | Exact node --test manifest script, complete TAP summary, at least one pass, no skips, todos, failures or cancellations |
| Build | Vite dist or Next static out with a nonempty index.html |
| Playwright | Successful homepage with no browser errors, then a collapsed button opens its controlled region with Enter and closes with Space |

Each result includes a command summary, elapsed milliseconds, exit code when available, diagnostic summary and outcome. Passed, failed, timed out, unsupported and infrastructure error are distinct. Missing prerequisites never pass. Aborted jobs with no usable report block verification. A failed build has no functional result to promote. The shared eligibility predicate requires twelve distinct passing checks with zero exits. It controls advancement to performance comparison. There is no deployment action in this phase.

Only approved React/Vite and Next static projects within the [snapshot limits](audit-engine.md) are supported. Tests use the repository's locked tools and configuration. An untested target, unsupported script, missing accessible interaction or unavailable dependency cannot qualify. See [sandboxing](../security/sandboxing.md) and [controlled regression tests](../testing/regression-tests.md).
