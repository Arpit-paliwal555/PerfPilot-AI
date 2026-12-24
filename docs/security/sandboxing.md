# Verification sandbox

Treat every file, dependency, compiler, lint configuration, test and generated page as untrusted. The API checks authorization and reconstructs the proposed file as data. It never executes the checkout. Only the worker launches Docker, with fixed arguments and no user-provided host command.

## Deployment boundary

Use a patched, dedicated disposable Linux x64 runner. Keep the daemon socket and any daemon transport credentials restricted to trusted operators and the worker. Do not expose a remote daemon without authenticated transport. The API, browser containers and repository processes must never receive the socket. Prefer rootless Docker or user namespace remapping with working cgroup enforcement. Running the container as node alone does not imply a rootless daemon. Review [Docker Engine security](https://docs.docker.com/engine/security/) and [rootless mode](https://docs.docker.com/engine/security/rootless/).

Keep default namespace separation and the [Docker seccomp profile](https://docs.docker.com/engine/security/seccomp/) or a tested tighter profile. Do not disable host LSM enforcement. The worker sets privileged=false, drops all capabilities, sets no-new-privileges and uses a private IPC namespace. There is no host networking, host PID namespace, device passthrough or Docker socket. Network mode none permits local loopback for Chromium and the ephemeral static server. Playwright also rejects off-origin requests. Chromium runs without its own sandbox inside the Docker boundary. Containers share a kernel. For hostile multi-tenant workloads use an additional VM isolation boundary and independently harden the daemon.

## Limits and data flow

- Each command gets a fresh container with two CPUs, 1536 MiB memory, memory plus swap capped at the same value, 180 processes and 1024 open files. Verify host support for [resource constraints](https://docs.docker.com/engine/containers/resource_constraints/) before accepting work.
- The image filesystem is read-only. The working directory is a temporary 768 MiB tmpfs with nosuid and nodev. Execution there is necessary for native build tools. Only integrity-verified public dependency archives are mounted read-only. Source and results use pipes. Browser checks receive static assets only.
- The trusted worker fetches bounded public npm tarballs with SHA-512 verification and redirects disabled. The lockfile specifies the bytes and is itself untrusted. Integrity is not a trust decision. No install hooks run. Package extraction accepts ordinary files and directories. Use operator-controlled local images and restrict who can retag them.
- No GitHub, OpenAI, database or audit keys are passed into containers. Proxy variables are explicitly cleared. Do not store secrets in source or runner images. Snapshot filters exclude dotfiles and selected key extensions, but cannot detect every hardcoded credential.
- Node commands have a 90 second deadline and a 1 MiB output buffer limit. The outer worker enforces 145 seconds for command containers and 110 seconds for browser containers, then forces removal by generated name. Docker logging is disabled. Each encrypted command record retains at most 16,384 characters per stream. Only controlled summaries reach the browser.
- Container isolation limits execution effects. It cannot prove the repository's own tests or dependencies are honest. Review coverage, unsupported workflows and any manual approval separately. Never grant deployment or write credentials to the runner.
