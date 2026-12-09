# syntax=docker/dockerfile:1.7
# ---- build stage: install production dependencies reproducibly from the lockfile ----
# For fully reproducible builds pin the base image by digest:
#   docker pull node:22.11-alpine3.20 && docker inspect --format '{{index .RepoDigests 0}}' node:22.11-alpine3.20
FROM node:22.11-alpine3.20 AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

# ---- runtime stage: minimal, non-root, no dev tooling, no tests ----
FROM node:22.11-alpine3.20 AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
WORKDIR /app
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --chown=node:node src ./src
COPY --chown=node:node public ./public
COPY --chown=node:node scripts/check-install.js scripts/healthcheck.js ./scripts/
USER node
EXPOSE 3000
# Liveness only (does not depend on any data provider). Uses node, so no curl/wget is needed in the image.
HEALTHCHECK --interval=30s --timeout=4s --start-period=10s --retries=3 CMD ["node", "scripts/healthcheck.js"]
# exec form so SIGTERM reaches node directly (graceful drain)
CMD ["node", "src/server.js"]
