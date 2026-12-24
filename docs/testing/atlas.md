# Atlas local acceptance run, 2026-12-24

## Scope and original implementation

The operator selected a local Git baseline. PerfPilot started at 3b7d913afb09a8ec55dd7ad8d1f60e4745b7b1fa. Atlas is a standalone Next.js static export in [tests/fixtures/atlas](../../tests/fixtures/atlas). The local repository under .audit-evidence/atlas has baseline commit 1ae5e004820d0bc7553c41ab128ae95feee844ce. No GitHub installation or deployed site is represented by this local run.

The build uses Intl.DisplayNames to generate localized region names. Users open a disclosure and enter a region code to look up translations. The original [layout, line 7](../../tests/fixtures/atlas/src/app/layout.tsx#L7) loads the entire dictionary synchronously in the head. The table is needed only after interaction. The project test checks real labels and language coverage. Worker Playwright tests exercise the disclosure with Enter and Space. They do not test every language or region.

## Single baseline observation

Audit 1056c7fe-f5f4-4ec5-97a8-c7e6a2ba567c used Lighthouse 13.9.1 and Chrome 156.0.0.0 as reported by the host user agent, simulated mobile throttling, two CPUs and 1536 MiB. The runner saw no failed resource requests. Other local validation activity overlapped this diagnostic. Exclude this observation from paired measurements.

| Lab measure | Baseline |
| --- | ---: |
| Performance | 39 |
| FCP | 5846.131 ms |
| LCP | 5846.131 ms |
| Speed Index | 5846.131 ms |
| TBT | 1290 ms |
| CLS | 0 |

The render-blocking-insight scored zero. Its regions.js row recorded 838864 bytes and 4205 ms estimated waste. Other diagnostics included request chains, unused JavaScript, legacy JavaScript and bootup time. Estimates cannot establish candidate performance.

The full report is stored in the raw field of the encrypted .audit-evidence/1056c7fe-f5f4-4ec5-97a8-c7e6a2ba567c.bin envelope. SHA-256 of JSON.stringify(raw) is 67888f3c13a0f226754a0c6f1445a724095cb8b9ccf28476197ef1364b643f73. Keep the original AUDIT_KEY private. Check logs use the same ID with build, typecheck, lint and project suffixes.

## Reproduce from the workspace root

Follow [sandbox setup](regression-tests.md) and provision an ignored .env with AUDIT_KEY. Use a fresh workspace for initial creation. Never overwrite an existing Atlas repository. Recreating a commit gives a new SHA. Keep all evidence local.

~~~powershell
New-Item -Type Directory -Force .audit-evidence
Copy-Item tests/fixtures/atlas .audit-evidence/atlas -Recurse
git -C .audit-evidence/atlas init -b baseline
git -C .audit-evidence/atlas add .
git -C .audit-evidence/atlas commit -m "Build Atlas Next.js region lookup baseline"
node_modules\.bin\tsx.cmd --env-file=.env apps/worker/tests/atlas.ts --baseline
~~~

The harness reads committed Git blobs and builds in the disposable runner. For an explicitly authorized live request with funded OpenAI access, stop other heavy work, review the source and pass the successful audit UUID to the following command. It may incur model charges and run the isolated experiment. It has no publishing action.

~~~powershell
node_modules\.bin\tsx.cmd --env-file=.env apps/worker/tests/atlas-live.ts <audit-uuid>
~~~
## Live investigation

The authenticated baseline passed the worker build, type checking, lint, dictionary test and browser disclosure check with no browser errors. An initial local evidence read used the wrong additional authenticated data for the passed marker. Correcting the suffix restored authenticated decryption without changing any stored bytes. The agent received a matching source candidate for the measured script. Local execution df20ae4f-5fbc-473e-bf2a-3f08e5e412d0 attempted gpt-5.4-mini with high effort. OpenAI returned HTTP 429 credit_balance_exhausted. The encrypted failure record has suffix -failure.bin. No inference result, provider usage counts, accepted citations, AI hypothesis or AI patch diff are available. No AI candidate passed verification. No branch push, approval request for publication or draft PR URL exists.

## Manual comparison protocol

After the provider rejection the user explicitly approved a separate manual experiment. A human-selected source citation at line 7 goes through the constrained patch validator against the measured resource. The harness checks reversal to the original source before passing the candidate to the isolated worker. The change is held in memory. No AI output or application publication record is created.

~~~diff
-        <script src="/regions.js"></script>
+        <script defer src="/regions.js"></script>
~~~

Hypothesis from manual inspection: the classic script delays parsing even though the dictionary is only used after opening the disclosure. Defer may allow earlier painting. The dictionary still transfers and must be ready before users request translations. Test rapid input on slow connections before any rollout.

~~~powershell
node_modules\.bin\tsx.cmd --env-file=.env apps/worker/tests/atlas-manual.ts 1056c7fe-f5f4-4ec5-97a8-c7e6a2ba567c
node_modules\.bin\tsx.cmd --env-file=.env apps/worker/tests/atlas-verify.ts c7af542e-ac5c-4656-b0b9-eba434cacbd4
~~~

Use the new run IDs on reproduction. The verifier decrypts the six raw reports, checks environment fingerprints and request success, verifies samples, independently recomputes medians, ranges and signed differences and reapplies the [unchanged decision rules](benchmark-methodology.md). The reports use .audit-evidence/<experiment>-<ordinal>-<variant>.bin and the encrypted summary, checks and logs use .audit-evidence/<experiment>.bin.

## Platform validation

Lint, type checking, 60 automated tests, production build, 13 Chrome tests, service probe and onboarding, URL audit and all three regression scenarios passed. The separate URL fixture scored 97. The controlled React experiment 064ee84f-8795-4c24-801d-946b0d080d8a scored 100 to 95 and Next.js b358e357-965c-4266-999e-87e1fce787c0 scored 86 to 92. Both completed six measurements and twelve checks. Both were inconclusive. These suites use controlled edits and do not test live AI. The Next.js fixture ran during some tooling activity.

## Manual result — Inconclusive

Experiment c7af542e-ac5c-4656-b0b9-eba434cacbd4 passed all twelve checks. Integrity, type checking, ESLint, Node tests, static production build and Playwright keyboard interaction passed for both variants. All six sealed reports reopened successfully with matching configurations and no failed resources. The independent verifier reproduced the medians, ranges, signed differences and conclusion.

| Run | Variant | Score | FCP (ms) | LCP (ms) | Speed Index (ms) | TBT (ms) | CLS |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | Baseline | 65 | 5301.32 | 5301.32 | 5301.32 | 159 | 0 |
| 2 | Candidate | 84 | 637.54 | 637.54 | 730.38 | 642 | 0 |
| 3 | Candidate | 82 | 793.91 | 793.91 | 793.91 | 746 | 0 |
| 4 | Baseline | 68 | 5041.93 | 5041.93 | 5041.93 | 76 | 0 |
| 5 | Baseline | 69 | 5002.61 | 5002.61 | 5002.61 | 35.5 | 0 |
| 6 | Candidate | 86 | 885.07 | 885.07 | 885.07 | 551 | 0 |

| Metric | Baseline median | Candidate median | Change | Relative | Baseline range | Candidate range |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Score | 68 | 84 | +16 | +23.5% | 4 | 4 |
| LCP (ms) | 5041.93 | 793.91 | -4248.02 | -84.3% | 298.71 | 247.53 |
| FCP (ms) | 5041.93 | 793.91 | -4248.02 | -84.3% | 298.71 | 247.53 |
| Speed Index (ms) | 5041.93 | 793.91 | -4248.02 | -84.3% | 298.71 | 154.69 |
| TBT (ms) | 76 | 642 | +566 | +744.7% | 123.5 | 195 |
| CLS | 0 | 0 | 0 | undefined | 0 | 0 |

The candidate painted earlier but had higher TBT in every pair. The largest TBT range exceeded the 100 ms variability limit. The unchanged classifier returned Inconclusive. Reject this candidate for publication. A future investigation could test whether loading only the requested region reduces work without delaying interaction. No field INP or statistical significance is claimed.

## Funded follow-up investigation

Local run 5a7da2bc-a635-492f-b381-9c770599b0a7 used the configured investigator with the authenticated audit, pinned layout excerpt and a contextual summary of the manual experiment and source review. Its validated medium-confidence hypothesis linked the head script at src/app/layout.tsx line 7 to delayed paint. It recommended a small local default and cached on-demand chunks. The earlier rejection remains part of the record. This was a separate diagnostic invocation, outside the dashboard, with no optimization agent call.

All six network reports show 838864 transfer bytes for regions.js under both strategies. The script's reported bootup times were 211, 147 and 121 ms on baseline and 141, 147 and 133 ms with defer, rounded. Framework chunks also produced long tasks. The increase in total blocking time cannot be attributed solely to dictionary processing.

An isolated in-memory project test regenerated the dictionary from the pinned config, serialized each region separately and checked round-trip equality for all 280 entries. Two tests passed including the existing dictionary test. The original script was 838699 bytes before HTTP overhead. The default IN JSON contained all 134 labels in 2265 bytes. Median region size was 2669 bytes and maximum 8325 bytes. These are payload sizes only.

Prefer splitting by region because one lookup displays all languages. Keep IN local, emit versioned static JSON for other regions and remove the global head script. Validate codes against generated keys, cache by version and code, cancel stale requests, handle unavailable translations and allow retry. Check rapid code changes, offline failure, keyboard interaction, exact label parity and absence of the full dictionary on cold load. Measure first nondefault lookup latency separately from the six matched Lighthouse runs. This requires coordinated generator, layout, page and test edits beyond the current single-line patch contract. No candidate has been measured for this strategy.

## Phase 11A matched run

Local experiment ec9a26bc-c353-42ee-b2cc-7719bf35db3a used the original Atlas commit and live investigation above. See [architecture and replay](../architecture/atlas-multi-file.md). The bounded recipe changed four files. This was a deterministic implementation of a recommendation. No new AI request was made.

The runner recorded twelve passing outcomes, six per variant. Both passed integrity checks, TypeScript, ESLint, project tests, static production build and keyboard interaction. The candidate also passed the loading, cache, malformed payload, offline retry, delayed response and invalid code scenarios. The first German lookup took 633 ms in one Playwright observation on loopback, including automation overhead. This is not field INP. All 280 built region objects exactly matched the original dictionary. No candidate cold load requested a separate region script or JSON. Summed transfer sizes were 1305538 bytes on each baseline load and 470730 on each candidate load.

Lighthouse 13.9.1 and reported Chrome 156.0.0.0 used simulated mobile throttling with the same configuration fingerprint on all six runs. Durations below are milliseconds. All six CLS values were zero.

| Order | Build | Score | FCP | LCP | Speed Index | TBT |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | Baseline | 50 | 5115.59 | 5115.59 | 5115.59 | 772 |
| 2 | Candidate | 83 | 709.50 | 709.50 | 952.52 | 704.5 |
| 3 | Candidate | 83 | 790.06 | 790.06 | 877.83 | 710 |
| 4 | Baseline | 68 | 5106.72 | 5106.72 | 5106.72 | 93 |
| 5 | Baseline | 68 | 5026.07 | 5026.07 | 5026.07 | 101 |
| 6 | Candidate | 79 | 802.57 | 802.57 | 945.06 | 930 |

| Metric | Baseline median | Candidate median | Delta | Relative | Baseline range | Candidate range |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Score | 68 | 83 | +15 | +22.1% | 18 | 4 |
| FCP | 5106.72 | 790.06 | -4316.65 | -84.5% | 89.52 | 93.07 |
| LCP | 5106.72 | 790.06 | -4316.65 | -84.5% | 89.52 | 93.07 |
| Speed Index | 5106.72 | 945.06 | -4161.65 | -81.5% | 89.52 | 74.69 |
| TBT | 101 | 710 | +609 | +603.0% | 679 | 225.5 |
| CLS | 0 | 0 | 0 | undefined | 0 | 0 |

The independent verifier reopened all six reports and reproduced the unchanged classifier's **Inconclusive** verdict because of variation in score and TBT. Preserve the first baseline observation. No outlier removal or threshold changes. The two longest tasks on every candidate audit were attributed to Next static assets, spanning 261 to 354 ms. Profile their execution relative to paint before drawing causal conclusions. No verified improvement, publication branch or PR.

Earlier failed attempts remain in the local evidence directory. c1807fbc-da9e-429e-a22b-a76a3206cc32 stopped before checks, 20353ceb-afe3-4a70-9556-cdd7dc720003 timed out in the browser and 7f144699-fb12-4039-9d42-3dc5e04bfdc6 stopped at the offline test. The browser assertion was scoped to the translations panel before the final run.
