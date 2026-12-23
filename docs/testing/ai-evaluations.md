# Investigation evaluations

Run `npm test` from the workspace root. The SDK tests use deliberately constructed Lighthouse records and code. A local fetch implementation returns labeled test responses through the real Agents SDK. They verify request structure, output parsing and attribution, without assessing a live model.

| Case | Source candidate | Expected observation |
| --- | --- | --- |
| Unoptimized image | Image element referencing hero.jpg | Image delivery rule and lab LCP |
| Eager JavaScript | Static import of charts.js | Unused JavaScript rule and lab TBT |
| Render blocking | Stylesheet link to theme.css | Render blocking rule and lab FCP |

Each fixture places the candidate on the second line after an untrusted comment. The server resolves the supplied reference to that line. Assertions check that test secrets, private query strings and source paths are excluded from the model request.

## Constructed mistakes and corrections

The negative tests supply an unknown reference, duplicate references, invented path, path embedded in advice, unsupported certainty and markup. Invalid outputs must fail before storage. A valid but unmatched pattern is downgraded to low confidence. These are injected mistakes, not observations of model behavior.

Use `npm run test:services` with the API, worker, migrated PostgreSQL and Redis to exercise encrypted evidence, denied access, failure recording, cached results and model configuration via fixtures. Use `npm run test:browser` after building to check consent and separation of observations, hypotheses and actions.

Live acceptance requires GitHub App credentials, a deliberately authorized repository, an approved audited URL, a supported finding and an OpenAI API key. Inspect the referenced commit and lines, compare observed evidence against the original report and record incorrect hypotheses separately from invalid output. Do not infer correctness from a schema pass.

## Phase 5 review regression

The image fixture includes an unrelated alt value matching the audit, a signed query, an adjacent data attribute, a comment and a data-src attribute. The assertions require only two candidate lines, one true name match, no adjacent private text and correct positions for carriage-return line endings. Live model behavior remains unverified.
