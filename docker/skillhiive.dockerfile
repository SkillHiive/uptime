# SkillHiive status: the image for status.skillhiive.com, built entirely from this repo.
#
# Unlike upstream's docker/dockerfile, the frontend is built inside the image, so what runs in
# production is exactly what this commit says. SQLite only: the base is upstream's slim image,
# without the embedded MariaDB.
#
#   docker build -f docker/skillhiive.dockerfile -t ghcr.io/skillhiive/uptime .
#
# Built for linux/amd64 and linux/arm64 by .github/workflows/skillhiive-image.yml.

ARG BASE_IMAGE=louislam/uptime-kuma:base2-slim

# Upstream's small Go healthcheck binary
FROM louislam/uptime-kuma:builder-go AS build_healthcheck

FROM $BASE_IMAGE AS build
USER node
WORKDIR /app
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=1

COPY --chown=node:node .npmrc package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY --chown=node:node . .
RUN npm run build \
    && npm prune --omit=dev --no-audit --no-fund \
    && mkdir -p ./data
COPY --chown=node:node --from=build_healthcheck /app/extra/healthcheck /app/extra/healthcheck

FROM $BASE_IMAGE AS release
WORKDIR /app

LABEL org.opencontainers.image.source="https://github.com/SkillHiive/uptime" \
      org.opencontainers.image.title="SkillHiive status" \
      org.opencontainers.image.description="Live uptime for SkillHiive. Built on Uptime Kuma." \
      org.opencontainers.image.licenses="MIT"

ENV UPTIME_KUMA_IS_CONTAINER=1

COPY --chown=node:node --from=build /app /app

EXPOSE 3001
VOLUME ["/app/data"]
HEALTHCHECK --interval=60s --timeout=30s --start-period=180s --retries=5 CMD extra/healthcheck
ENTRYPOINT ["/usr/bin/dumb-init", "--"]
CMD ["node", "server/server.js"]

# Runs as the unprivileged node user. The default target.
FROM release AS rootless
USER node
