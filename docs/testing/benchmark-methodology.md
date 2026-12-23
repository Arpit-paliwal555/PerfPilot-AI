# Matched Lighthouse protocol v1

## Reproduce

Provision the [verification environment](regression-tests.md). Stop other resource-intensive workloads on the runner. From the workspace root run `npm run test:experiment`. The harness uses the real React reading-list fixture, a controlled priority edit validated by the Phase 6 code, both production builds and Playwright. It needs locked public dependencies and the audit key. It does not call a model, deploy a site or write to GitHub. Each raw report is encrypted locally as .audit-evidence/{id}-{ordinal}-{variant}.bin. The encrypted summary and check logs use .audit-evidence/{id}.bin. Local evidence stays out of Git.

## Matching and variability

- A is the original version. B is the modified version. Use three pairs in order AB, BA, AB. Both variants use identical inputs apart from the overlay, and each variant is built once. Run fresh Chromium and Lighthouse on the same isolated HTTP root. Keep the Lighthouse settings and host browser version fingerprint identical. Record the worker platform, Node version, container CPU and memory limits, browser and Lighthouse versions, emulation and throttling method.
- Require the requested and displayed URLs and the successful document response to match. Missing metrics, an incomplete series, a failed resource or settings drift prevent a positive verdict. Invalid reports are retained. Failed functional verification prevents measurement.
- For each metric report the middle of three observations and the range (maximum minus minimum). Signed change is modified median minus original median. Relative change is 100 times that change divided by the original median, omitted at zero. Higher scores are better. Lower timing and shift values are better.

## Decision rules set before measurement

| Metric | Minimum absolute change |
| --- | ---: |
| Performance score | 3 points |
| LCP | 150 ms |
| FCP | 100 ms |
| Total blocking time | 50 ms |
| CLS | 0.02 |
| Speed Index | 150 ms |

Use the larger of the absolute floor and 5% of baseline for every metric except score, which uses the fixed three-point budget. A change reaching this budget needs two of three pairs meeting the same directional budget and a magnitude at least as large as the larger within-variant range. A range above the larger of twice the budget and 15% of baseline is excessive. For score, a range above six points is excessive.

1. **Verification failed** covers a failed prerequisite or interrupted job.
2. **Inconclusive** covers incomplete or unmatched measurements.
3. **Regression** takes precedence if any stable metric worsens beyond its budget with pair support.
4. **Inconclusive** also applies when a metric has excessive spread or an above-budget movement lacks support.
5. **Verified improvement** requires a supported gain without a flagged regression or uncertainty.
6. **No meaningful change** means every median change is below budget with acceptable variability.

These are engineering decision thresholds, not a significance test. Three observations cannot establish population performance. Cache, CPU contention and scheduling can affect the outcome. The experiment measures an offline page, not field INP or a live deployment.
