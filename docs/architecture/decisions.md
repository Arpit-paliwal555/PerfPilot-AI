# Initial decisions

- npm workspaces and tsc project builds keep the toolchain small. Shared packages emit CommonJS and declarations usable by Node and Next.js.
- Use Prisma 6 for Node 22.17 compatibility. Start with a read-only connectivity query. Introduce the first schema migration with repository authorization.
- Separate liveness from dependency readiness so failures remain visible. A dedicated diagnostic queue exercises BullMQ without running repository code.
- Keep external integrations and chart dependencies out of the foundation until their inputs and permission boundaries exist.
