# syntax=docker/dockerfile:1
# Lingua Legends — authoritative multiplayer server image.
# No secrets are baked in: configure SERVER_SECRET, ALLOWED_ORIGINS, STORE, SUPABASE_* and
# RANKED_POOL_FILE (mounted, never copied) at runtime. See HANDOFF.md §2 and §11.
#
#   docker build -t lingua-legends-server .
#   docker run --rm -p 2567:2567 -e SERVER_SECRET=$(openssl rand -hex 32) \
#     -e ALLOWED_ORIGINS=https://your-web-app.example lingua-legends-server

FROM node:22-alpine AS build
WORKDIR /repo
RUN corepack enable
# Manifests first so dependency installation is cached between source changes.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
COPY packages/content/package.json packages/content/
COPY packages/learning/package.json packages/learning/
RUN pnpm install --frozen-lockfile --filter "@lingua/server..."
COPY packages ./packages
COPY apps/server ./apps/server
RUN pnpm --filter @lingua/server build \
 && pnpm --filter @lingua/server deploy --prod --legacy /out

FROM node:22-alpine AS runtime
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=2567 \
    DATA_DIR=/app/data
WORKDIR /app
COPY --from=build /out/package.json ./package.json
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /repo/apps/server/dist ./dist
RUN mkdir -p /app/data && chown node:node /app/data
USER node
EXPOSE 2567
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/health" > /dev/null || exit 1
CMD ["node", "dist/index.js"]
