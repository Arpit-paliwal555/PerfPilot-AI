FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends chromium ca-certificates fonts-liberation && rm -rf /var/lib/apt/lists/*
WORKDIR /runner
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY runner.mjs sample.html ./
ENV HOME=/tmp CHROME_PATH=/usr/bin/chromium
USER node
ENTRYPOINT ["node","runner.mjs"]
