# One image definition, three targets: `api` (also used for migrations and seeding), `web` and `lsp`.
# Build context is the repository root.
FROM node:26-bookworm-slim AS base
ENV CI=true NEXT_TELEMETRY_DISABLED=1
RUN npm install -g --allow-scripts=pnpm pnpm@12.21.0
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile && chown -R node:node /app

FROM base AS api
ENV NODE_ENV=production
USER node
EXPOSE 4000
CMD ["pnpm", "--filter", "@ipp/api", "start"]

FROM base AS web
# Both values are baked into the build: the rewrite target and the WebSocket origin (also in the CSP).
ARG API_INTERNAL_URL
ARG NEXT_PUBLIC_WS_URL
ENV NODE_ENV=production API_INTERNAL_URL=$API_INTERNAL_URL NEXT_PUBLIC_WS_URL=$NEXT_PUBLIC_WS_URL
USER node
RUN pnpm --filter @ipp/web build
EXPOSE 3000
CMD ["pnpm", "--filter", "@ipp/web", "start"]

FROM base AS lsp-build
RUN pnpm --filter @ipp/lsp bundle && cp -rL apps/lsp/node_modules/pyright /pyright

# Language servers for the pads. Ubuntu 26.04 for libstdc++ 15, the version the judge compiles with.
FROM ubuntu:26.04 AS lsp
RUN apt-get update \
 && apt-get install -y --no-install-recommends clangd-21 libstdc++-15-dev libc6-dev nodejs \
 && rm -rf /var/lib/apt/lists/* \
 && find / -xdev -type f -perm /6000 -exec chmod a-s {} +
COPY --from=lsp-build /app/apps/lsp/dist/main.mjs /opt/lsp/main.mjs
COPY --from=lsp-build /pyright /opt/lsp/node_modules/pyright
ENV NODE_ENV=production CLANGD=clangd-21
CMD ["node", "/opt/lsp/main.mjs"]
