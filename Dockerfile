# syntax=docker/dockerfile:1

# ============================================================
# Stage 1: Build the TypeScript React app on Rocky Linux 9
# ============================================================
FROM quay.io/rockylinux/rockylinux:9 AS builder

WORKDIR /app

# Install Node.js 22 via Rocky Linux 9 AppStream DNF module (Vite 8 requires Node 20.19+ or 22.12+)
RUN dnf -y update \
    && dnf -y module reset nodejs \
    && dnf -y module enable nodejs:22 \
    && dnf -y module install nodejs:22/common \
    && dnf clean all \
    && rm -rf /var/cache/dnf

# Install dependencies first for better layer caching
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

# Copy application source and build static bundle
COPY index.html tsconfig.json vite.config.ts server.ts ./
COPY src ./src

RUN npm run build

# ============================================================
# Stage 2: Run TypeScript server directly (no Nginx) on Rocky Linux 9
# ============================================================
FROM quay.io/rockylinux/rockylinux:9 AS runner

LABEL org.opencontainers.image.title="JSON Workbench" \
      org.opencontainers.image.description="Browser-based JSON editor, tree viewer, comparator, and HTTP tester" \
      org.opencontainers.image.base.name="quay.io/rockylinux/rockylinux:9"

WORKDIR /app

ENV NODE_ENV=production \
    PORT=8080 \
    HOST=0.0.0.0 \
    HOME=/tmp \
    TMPDIR=/tmp

# Install Node.js 22 runtime only (no Nginx required)
RUN dnf -y update \
    && dnf -y module reset nodejs \
    && dnf -y module enable nodejs:22 \
    && dnf -y module install nodejs:22/common \
    && dnf clean all \
    && rm -rf /var/cache/dnf \
    && useradd -r -u 1001 -g root -d /tmp -s /sbin/nologin appuser

# Copy compiled frontend, TypeScript server entrypoint, and dependencies
COPY --from=builder --chown=1001:0 /app/package.json ./package.json
COPY --from=builder --chown=1001:0 /app/server.ts ./server.ts
COPY --from=builder --chown=1001:0 /app/dist ./dist
COPY --from=builder --chown=1001:0 /app/node_modules ./node_modules

USER 1001

EXPOSE 8080

# Rocky Linux 9 ships curl-minimal by default
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD curl -fsS http://127.0.0.1:8080/healthz >/dev/null || exit 1

CMD ["./node_modules/.bin/tsx", "server.ts"]
