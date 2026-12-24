FROM node:24-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY . .
RUN npm ci --no-audit --no-fund && npm run build
ENV NODE_ENV=production
USER node
FROM build AS api
CMD ["node","apps/api/dist/index.js"]
FROM build AS web
CMD ["node","node_modules/next/dist/bin/next","start","apps/web","-H","0.0.0.0","-p","3000"]
