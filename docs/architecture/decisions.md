# Initial decisions

- Phase 2B uses a read-only GitHub App. User access limits discovery and an independently verified installation grants narrow manifest reads. Phase 3 keeps pending OAuth state in one API process and protects persistent user tokens with authenticated encryption. Before scaling to multiple replicas, introduce coordinated expiration and revocation. Database selections alone never grant access.

- npm workspaces and tsc project builds keep the toolchain small. Shared packages emit CommonJS and declarations usable by Node and Next.js.
- Use Prisma 6 for Node 22.17 compatibility. Start with a read-only connectivity query. Introduce the first schema migration with repository authorization.
- Separate liveness from dependency readiness so failures remain visible. A dedicated diagnostic queue exercises BullMQ without running repository code.
- Keep external integrations and chart dependencies out of the foundation until their inputs and permission boundaries exist.
- BullMQ 6.9.0 includes semver 7.8.6 and a patched cron parser. Remove the old BullMQ 5 override. Both Redis consumers now declare ioredis. The service test lives under the API workspace to avoid relying on npm hoisting.
- Keep the Prisma CLI and Client paired on 6.19.3 with narrowly scoped config overrides. See [dependency audit](../security/dependency-audit.md) for migration constraints.

- Phase 4 measures a deployed URL without checking out repository code. Docker runs Node 24 and Lighthouse 13.9.1 from a separate lockfile. This keeps the host Node 22.17 workspace compatible. Isolated execution blocks third-party assets, so scores represent that constrained environment.

- Phase 5 resolves opaque source citations server-side. Agents receive selected lines without repository credentials or executable tools. Confidence is limited by the observed evidence. See [model selection](../ai/model-selection.md).

## Offline repository measurements

Use a reserved internal target to reuse audit ownership, queue and encrypted storage. Keep deployed and built histories separate because external services are unavailable in the offline runner. Separate dependency retrieval, untrusted build and browser execution to keep credentials and host network access out of repository code.

## Constrained patch generation

The model selects an edit ID from parsed source evidence. Neither the model nor the client can supply paths, diff text or commands. A versioned, encrypted sparse overlay keeps unmodified files at the selected revision and avoids executing untrusted checkouts on the API host. The API depends on the same TypeScript 5.9.3 version already locked for development to parse JSX.

## Phase 7 isolation and test scope

Dispatch a fixed Node test command only for an exact supported manifest script. Require nonzero passing coverage and block unsupported scripts instead of accepting a build alone. Execute each stage in a fresh container so tests cannot alter build inputs. Store private output encrypted and show only bounded summaries. Smoke-test verdicts cover the root page only.

## Phase 7B verification gate

Use regression-v2 for new runs to prevent older smoke results from satisfying the stricter contract. Integrity checks, compiler file inclusion, lint coverage and a functional interaction are mandatory on both variants. Browser output is restricted to diagnostic categories. Rootless daemon deployment and a dedicated isolated host remain operator responsibilities.

## Reuse verified builds

Measure the same static outputs that passed functional checks to avoid introducing rebuild differences. Use three interleaved pairs and conservative variability checks. Preserve failures and individual evidence for review.
