# syntax=docker/dockerfile:1
# One image definition, three targets: `api` (also used for migrations and seeding), `web` and `lsp`.
# Build context is the repository root. Deploys build these on GitHub (.github/workflows/deploy.yml);
# setup-app.sh builds them on the app host only when it is given none.
#
# Each target installs its own dependencies before copying any source, so that a commit that leaves
# pnpm-lock.yaml alone sends the host only what it changed.
FROM node:26-bookworm-slim AS base
ENV CI=true NEXT_TELEMETRY_DISABLED=1
RUN npm install -g --allow-scripts=pnpm pnpm@12.21.0
WORKDIR /app
COPY --parents package.json pnpm-lock.yaml pnpm-workspace.yaml apps/*/package.json packages/*/package.json ./

FROM base AS api-deps
RUN pnpm install --frozen-lockfile --prod --filter "@ipp/api..."

# Without pnpm and what it downloaded, which would double what the host pulls.
FROM node:26-bookworm-slim AS api
LABEL org.opencontainers.image.source=https://github.com/minip8/ipp
WORKDIR /app
COPY --from=api-deps /app ./
COPY --parents tsconfig.base.json packages/contracts packages/content packages/db packages/interviewer apps/api ./
ENV NODE_ENV=production
# A workspace package missing from the line above, or a dependency only in devDependencies, fails here
# and not in production.
RUN cd apps/api && node --import tsx -e "await import('./src/app.ts')" \
 && cd ../../packages/db && node --import tsx -e "await import('./src/seed.ts')"
USER node
WORKDIR /app/apps/api
EXPOSE 4000
CMD ["node", "--import", "tsx", "src/main.ts"]

FROM base AS web-build
RUN pnpm install --frozen-lockfile --filter "@ipp/web..."
COPY --parents tsconfig.base.json packages/contracts apps/web ./
# Both values are baked into the build: the rewrite target and the WebSocket origin (also in the CSP).
ARG API_INTERNAL_URL
ARG NEXT_PUBLIC_WS_URL
ENV NODE_ENV=production API_INTERNAL_URL=$API_INTERNAL_URL NEXT_PUBLIC_WS_URL=$NEXT_PUBLIC_WS_URL
RUN NEXT_STANDALONE=1 pnpm --filter @ipp/web build

FROM node:26-bookworm-slim AS web
LABEL org.opencontainers.image.source=https://github.com/minip8/ipp
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /app/apps/web
COPY --from=web-build /app/apps/web/public ./public
COPY --from=web-build --chown=node:node /app/apps/web/.next/standalone /app
COPY --from=web-build --chown=node:node /app/apps/web/.next/static ./.next/static
USER node
EXPOSE 3000
CMD ["node", "server.js"]

FROM base AS lsp-build
RUN pnpm install --frozen-lockfile --filter "@ipp/lsp..."
COPY --parents tsconfig.base.json packages/contracts apps/lsp ./
RUN pnpm --filter @ipp/lsp bundle && cp -rL apps/lsp/node_modules/pyright /pyright

# Language servers for the pads. Ubuntu 26.04 for libstdc++ 15, the version the judge compiles with.
FROM ubuntu:26.04 AS lsp
LABEL org.opencontainers.image.source=https://github.com/minip8/ipp
RUN apt-get update \
 && apt-get install -y --no-install-recommends clangd-21 libstdc++-15-dev libc6-dev nodejs \
 && rm -rf /var/lib/apt/lists/* \
 && find / -xdev -type f -perm /6000 -exec chmod a-s {} +
COPY --from=lsp-build /pyright /opt/lsp/node_modules/pyright
COPY --from=lsp-build /app/apps/lsp/dist/main.mjs /opt/lsp/main.mjs
ENV NODE_ENV=production CLANGD=clangd-21
CMD ["node", "/opt/lsp/main.mjs"]
