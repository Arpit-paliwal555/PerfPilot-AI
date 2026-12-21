# PerfPilot AI

A solo hackathon project for measuring and improving authorized Next.js and React applications. This foundation provides a live status page, HTTP health checks and a BullMQ diagnostic worker. Repository access, audits, AI edits and draft PRs are planned.

Use Node 22.17+ on the 22.x line, npm 10 and Docker Compose.

```powershell
Copy-Item .env.example .env
npm ci
npm run services -- up -d --wait
npm run dev
```

Open [local status](http://localhost:3000) and run `npm run test:services` in a second terminal. See [setup](docs/development/setup.md), [architecture](docs/architecture/overview.md), [roadmap](PLANS.md) and [verification](docs/development/progress.md).
