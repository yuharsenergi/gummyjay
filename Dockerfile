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
COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src

RUN npm run build

# ============================================================
# Stage 2: Serve production static files with Nginx on Rocky Linux 9
# ============================================================
FROM quay.io/rockylinux/rockylinux:9 AS runner

LABEL org.opencontainers.image.title="JSON Workbench" \
      org.opencontainers.image.description="Browser-based JSON editor, tree viewer, comparator, and HTTP tester" \
      org.opencontainers.image.base.name="quay.io/rockylinux/rockylinux:9"

# Install Nginx and remove unused default welcome files
RUN dnf -y update \
    && dnf -y install nginx \
    && dnf clean all \
    && rm -rf /var/cache/dnf /usr/share/nginx/html/*

# Copy standalone non-root Nginx configuration and built static files
RUN mkdir -p /etc/nginx
COPY nginx.conf /etc/nginx/nginx.conf
COPY --from=builder /app/dist /usr/share/nginx/html

# Ensure the non-root nginx user owns static assets and runtime directories
RUN chown -R nginx:nginx /usr/share/nginx/html /var/lib/nginx /var/log/nginx /etc/nginx

USER nginx

EXPOSE 8080

# Rocky Linux 9 ships curl-minimal by default
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD curl -fsS http://127.0.0.1:8080/healthz >/dev/null || exit 1

CMD ["nginx", "-g", "daemon off;"]
