# Initial decisions

- npm workspaces and tsc project builds keep the toolchain small. Shared packages emit CommonJS and declarations usable by Node and Next.js.
- Use Prisma 6 for Node 22.17 compatibility. Start with a read-only connectivity query. Introduce the first schema migration with repository authorization.
- Separate liveness from dependency readiness so failures remain visible. A dedicated diagnostic queue exercises BullMQ without running repository code.
- Keep external integrations and chart dependencies out of the foundation until their inputs and permission boundaries exist.
- BullMQ 5.81.6 pins semver 7.8.5. Override just that nested dependency to 7.8.6 to address the npm advisory. Recheck the override when upgrading BullMQ.
