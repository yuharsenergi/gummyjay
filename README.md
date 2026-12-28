# JSON Workbench

A fast, browser-based **TypeScript JSON Editor, Tree Viewer, Comparator, and HTTP Request Tester** designed for containerized staging and production deployments on **Rocky Linux 9**.

Built to run cleanly in read-only environments with zero database required—all sessions, tabs, custom themes, and backups are cached directly in each user's browser (`localStorage`).

---

## Key Features

- **Code, Split, Tree & Compare Views**: Edit raw JSON with syntax highlighting, collapsible code blocks, accurate RFC 8259 line/column error reporting, interactive tree view with inline editing, and side-by-side JSON diff comparison.
- **VS Code-Style Shortcuts**: Supports `Alt+Up/Down` (move line), `Shift+Alt+Up/Down` (duplicate line), `Ctrl+Shift+K` (delete line), `Shift+Alt+F` (format), `Ctrl+F` (find), `Ctrl+H` (find & replace), `Ctrl+G` (go to line), and `Ctrl+S` (save), plus a touch-friendly search bar on mobile.
- **Multi-Session Tabs & Rename**: Open multiple independent tabs for both **Code + Tree** and **Compare**. Double-click (desktop) or double-tap (mobile) any tab name to rename it inline.
- **Collapsible Collections Sidebar**: Browse active JSON files, Compare sessions, and built-in sample templates in a collapsible Insomnia-style sidebar (slide-over drawer on mobile), complete with live filtering, rolling backup restore, and cache timestamps.
- **Collection Import & Export**: Export and import collections in **Postman Collection v2.1**, **Insomnia Export v4**, and lossless **JSON Workbench Backup** formats.
- **Insomnia-Style HTTP Request Tester**:
  - Supports `POST` (default), `PUT`, `PATCH`, `DELETE`, and `GET` over `http://` or `https://` (`http://` default for local testing).
  - Custom **Headers** modal with enable/disable toggles and autocomplete presets.
  - **Proxy** toggle to send requests through the built-in `/api/proxy` sidecar to avoid browser CORS errors, plus one-click **Retry via Proxy** on network errors.
  - **cURL** button to copy a shell-safe `curl` command for running requests directly from your PC terminal.
- **Share via URL**: Compress JSON or side-by-side comparisons directly into `#data=` or `#compare=` URL fragments—browsers never transmit the hash fragment to the server, making sharing safe on read-only deployments.
- **Settings & Theme Customization**: Top-right **Settings** button featuring `Light` / `Dark` / `System` appearance modes, curated accent color presets, custom hex color picker, adjustable editor font size, and two-tier browser cache clearing (**Clear saved tabs (keep theme)** and **Reset all**).
- **Responsive & Container-Ready**: Optimized for both desktop and mobile viewports and packaged with a multi-stage Rocky Linux 9 Docker Compose stack.

---

## Architecture (Docker Compose)

The production stack uses a multi-stage **Rocky Linux 9** (`quay.io/rockylinux/rockylinux:9`) `Dockerfile`:
- **`builder` stage**: Installs Node.js 22 via Rocky Linux 9 AppStream DNF module and compiles the static bundle with Vite.
- **`runner` stage (`json-workbench`)**: Serves static assets with Nginx as the unprivileged `nginx` user on port `8080`, forwarding `/api/proxy` to the internal sidecar.
- **`proxy` stage (`cors-proxy`)**: Zero-dependency Node.js 22 internal HTTP relay (no host port exposed) used when a user enables the **Proxy** toggle.

Both containers run with `read_only: true`, `tmpfs /tmp`, `no-new-privileges:true`, and `cap_drop: ALL`.

---

## Prerequisites

- **Docker Engine** 24+ with **Docker Compose v2** (`docker compose`), or **Podman** with `podman-compose`.
- Outbound internet access during the initial build to pull `quay.io/rockylinux/rockylinux:9`, DNF packages, and npm dependencies.

> **Installing Docker on Rocky Linux 9 (optional)**
> ```bash
> sudo dnf -y install dnf-plugins-core
> sudo dnf config-manager --add-repo https://download.docker.com/linux/centos/docker-ce.repo
> sudo dnf -y install docker-ce docker-ce-cli containerd.io docker-compose-plugin
> sudo systemctl enable --now docker
> ```

---

## Quick Start with Docker Compose (Recommended)

1. **Enter the project directory**:
   ```bash
   cd json-workbench
   ```

2. **Build and start the stack**:
   ```bash
   docker compose up -d --build
   ```

3. **Verify health**:
   ```bash
   docker compose ps
   curl -i http://127.0.0.1:8080/healthz
   ```
   Expected response: `HTTP/1.1 200 OK` with body `ok`.

4. **Open in your browser**:
   ```
   http://<server-ip>:8080
   ```

### Customizing the Host Port

```bash
APP_PORT=3000 docker compose up -d --build
```

Or configure `.env` next to `docker-compose.yml` (see `.env.example`):

```env
APP_PORT=3000
```

---

## Deploying with Docker CLI (Static App Only)

If you only need the static frontend + **cURL** mode without the `/api/proxy` sidecar:

```bash
docker build -t json-workbench:rockylinux9 .

docker run -d \
  --name json-workbench \
  -p 8080:8080 \
  --read-only \
  --tmpfs /tmp:mode=1777,size=64m \
  --security-opt no-new-privileges:true \
  --cap-drop ALL \
  --restart unless-stopped \
  json-workbench:rockylinux9
```

---

## Rocky Linux Host Firewall (firewalld)

```bash
sudo firewall-cmd --permanent --add-port=8080/tcp
sudo firewall-cmd --reload
```

---

## Updating, Stopping, and Offline Transfer

```bash
# Rebuild and restart after updates
docker compose up -d --build

# Stop and remove containers
docker compose down

# View live logs
docker compose logs -f
```

For air-gapped staging servers:

```bash
# On connected build machine
docker compose build
docker save json-workbench:rockylinux9 json-workbench-proxy:rockylinux9 | gzip > json-workbench-stack.tar.gz

# On staging server
gunzip -c json-workbench-stack.tar.gz | docker load
docker compose up -d --no-build
```

---

## Staging & CORS Notes

- **Direct vs. Proxy Requests**: By default, HTTP requests run directly from the user's browser via `fetch()`. Enable the **Proxy** toggle in the request bar to route through `/api/proxy` and avoid CORS without modifying target API servers, or click **cURL** to run directly from your PC terminal.
- **Internal Private Staging APIs**: For security, the proxy sidecar blocks loopback, private, and cloud metadata IPs by default. To allow internal staging targets, set these in `.env` before running `docker compose up -d`:
  ```env
  ALLOW_PRIVATE_PROXY_TARGETS=true
  PROXY_ALLOWED_HOSTS=api.staging.internal,*.example.com
  ```
- **Local PC CORS Proxy (Optional)**: If requests must originate from your own PC IP/VPN rather than the container, see `nginx-local-cors.conf`.
- **Customizing the "About" Dialog**: Edit `src/constants/about.ts` with your real GitHub repository URL, license, and maintainer credit before building your production image.

---

## Troubleshooting

- **Container fails healthcheck**: Inspect startup logs with `docker compose logs json-workbench cors-proxy`.
- **Port `8080` already in use**: Override via `APP_PORT=8090 docker compose up -d`.
- **SELinux on Rocky Linux**: No host bind mounts are used by default. If you add custom volume mounts (e.g., TLS certs), append `:Z` or `:ro,Z`.

---

## Credits

- **Supported by**: Google AI
- **Auditor**: [Your Name] *(replace with your name or GitHub handle)*

---

## Visitor Traffic

> Replace `YOUR_GITHUB_USERNAME.YOUR_REPO_NAME` below with your actual GitHub repository slug to start tracking views.

[![Visitor Traffic](https://api.visitorbadge.io/api/combined?path=YOUR_GITHUB_USERNAME.YOUR_REPO_NAME&label=VISITOR%20TRAFFIC&countColor=2563eb)](https://visitorbadge.io)
