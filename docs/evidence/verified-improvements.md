# Performance experiment evidence

**No verified improvement was established.** The measured sample is available at /dashboard/tests/sample. The app was a real Vite React reading list with a controlled change to lower the priority of one async script. The fixture diagnostic and patch selection were supplied by the harness. No live model inference was used.

## Experiment 002c5231-4085-4fed-91de-601933c409a8

Both builds passed all twelve checks. Lighthouse 13.9.1 used Chrome 156.0.0.0 with mobile emulation and simulated throttling, two CPUs and 1536 MiB per container. The worker ran Node v22.17.1 on win32/x64. All six reports shared configuration fingerprint e0bedee52eba58640ce9d38595d096836d4a726a523feedfa300c6e0ae66b17e.

| Order | Variant | Score | LCP ms | FCP ms | TBT ms | CLS | Speed Index ms |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | baseline | 98 | 677.93 | 677.93 | 176.00 | 0 | 751.68 |
| 2 | candidate | 90 | 601.61 | 601.61 | 408.00 | 0 | 601.61 |
| 3 | candidate | 97 | 602.74 | 602.74 | 198.00 | 0 | 646.79 |
| 4 | baseline | 94 | 637.61 | 637.61 | 274.00 | 0 | 688.42 |
| 5 | baseline | 94 | 605.37 | 605.37 | 278.00 | 0 | 779.96 |
| 6 | candidate | 82 | 696.41 | 696.41 | 715.00 | 0 | 1202.21 |

| Metric | Original median | Modified median | Change | Relative | Ranges A / B |
| --- | ---: | ---: | ---: | ---: | ---: |
| score | 94.00 | 90.00 | -4.00 | -4.26% | 4.00 / 15.00 |
| lcpMs | 637.61 | 602.74 | -34.87 | -5.47% | 72.56 / 94.80 |
| fcpMs | 637.61 | 602.74 | -34.87 | -5.47% | 72.56 / 94.80 |
| tbtMs | 274.00 | 408.00 | 134.00 | 48.91% | 102.00 / 517.00 |
| cls | 0.00 | 0.00 | 0.00 | N/A | 0.00 / 0.00 |
| speedIndexMs | 751.68 | 646.79 | -104.89 | -13.95% | 91.53 / 600.60 |

**Inconclusive.** The score, TBT and Speed Index varied too widely. The median paint changes were below their absolute budgets. These observations cannot support a recommendation to publish this edit.

## Earlier attempt a2d20aae-20da-41e6-ba7e-b1ac11d04f18

The first series was inconclusive because the sample requested a missing favicon. Both versions received the same inline favicon before a new complete series. Neither run was combined with the other. Raw evidence is encrypted locally. See [methodology](../testing/benchmark-methodology.md) and the [sanitized summary](../../apps/web/app/dashboard/tests/sample/measurement.ts).
