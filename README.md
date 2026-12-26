# JSON Workbench — Docker Deployment Guide (Rocky Linux 9)

JSON Workbench is a browser-based TypeScript JSON editor with beautify/minify formatting, collapsible syntax highlighting, interactive tree view, JSON comparison, multi-session tabs, collection import/export (Postman v2.1, Insomnia v4, Workbench JSON), URL fragment sharing (`#data=` / `#compare=`), and an Insomnia-style HTTP request tester.

The production container image is built using a multi-stage **Rocky Linux 9** (`quay.io/rockylinux/rockylinux:9`) `Dockerfile`:
- **Builder stage**: Installs Node.js 22 via Rocky Linux 9 AppStream DNF module and compiles the static bundle with Vite.
- **Runner stage**: Serves the compiled static files with Nginx as the unprivileged `nginx` user on port `8080`, compatible with read-only filesystems and staging environments.

---

## Prerequisites

- **Docker Engine** 24+ (with **Docker Compose v2** plugin: `docker compose`), or **Podman** with `podman-compose`.
- Outbound internet access during the initial image build to pull `quay.io/rockylinux/rockylinux:9`, DNF packages, and npm dependencies.

> **Installing Docker on Rocky Linux 9 (optional)**
> ```bash
> sudo dnf -y install dnf-plugins-core
> sudo dnf config-manager --add-repo https://download.docker.com/linux/centos/docker-ce.repo
> sudo dnf -y install docker-ce docker-ce-cli containerd.io docker-compose-plugin
> sudo systemctl enable --now docker
> ```

---

## Quick Start with Docker Compose (Recommended)

1. **Clone or copy the project** onto your server and enter the project directory:
   ```bash
   cd json-workbench
   ```

2. **Build and start the container in the background**:
   ```bash
   docker compose up -d --build
   ```

3. **Verify the container is running and healthy**:
   ```bash
   docker compose ps
   curl -i http://127.0.0.1:8080/healthz
   ```
   Expected response: `HTTP/1.1 200 OK` with body `ok`.

4. **Open the application** in your browser:
   ```
   http://<server-ip>:8080
   ```

### Customizing the Host Port

By default the container maps host port `8080` to container port `8080`. To expose it on a different host port (for example, `3000` or `80`):

```bash
APP_PORT=3000 docker compose up -d --build
```

Or create a `.env` file next to `docker-compose.yml`:

```env
APP_PORT=3000
```

---

## Deploying with Docker CLI (Without Compose)

1. **Build the Rocky Linux 9 image**:
   ```bash
   docker build -t json-workbench:rockylinux9 .
   ```

2. **Run the container** (non-root, read-only root filesystem, writable `/tmp` only):
   ```bash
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

3. **Check logs and health**:
   ```bash
   docker logs -f json-workbench
   docker inspect --format='{{.State.Health.Status}}' json-workbench
   ```

---

## Rocky Linux Host Firewall (firewalld)

If clients on your network cannot reach port `8080`, allow it through `firewalld`:

```bash
sudo firewall-cmd --permanent --add-port=8080/tcp
sudo firewall-cmd --reload
```

---

## Updating, Stopping, and Removing

```bash
# Rebuild and restart after code changes
docker compose up -d --build

# Stop and remove the container
docker compose down

# View live container logs
docker compose logs -f
```

For Docker CLI deployments:

```bash
docker stop json-workbench && docker rm json-workbench
docker build -t json-workbench:rockylinux9 .
```

---

## Offline / Air-Gapped Transfer

If your staging server cannot pull base images or npm packages from the internet, build the image on a connected machine and transfer it as a tarball:

```bash
# On build machine
docker build -t json-workbench:rockylinux9 .
docker save json-workbench:rockylinux9 | gzip > json-workbench-rockylinux9.tar.gz

# On staging server
gunzip -c json-workbench-rockylinux9.tar.gz | docker load
docker compose up -d --no-build
```

---

## Staging Notes (Read-Only Environment)

- **No backend or database required**: All saved sessions, tabs, headers, and rolling backups are stored in each user's browser `localStorage`. The container filesystem remains completely read-only (`read_only: true`).
- **URL sharing (`#data=` / `#compare=`)**: Shared payloads are compressed inside the URL hash fragment, which browsers never send to the server.
- **HTTP Request Tester**: Requests run directly from the user's browser via `fetch()`. Target APIs must allow CORS. When serving JSON Workbench over `https://`, browsers block requests to plain `http://` targets (mixed content).

---

## Customizing the "About" Dialog

Before building your image for production or staging, update your repository link, developer name, license, release notes, and FAQ entries in:

```
src/constants/about.ts
```

Then rebuild the container with `docker compose up -d --build`.

---

## Troubleshooting

- **Container fails to start or healthcheck fails**: Run `docker compose logs json-workbench` to inspect Nginx startup errors.
- **Port `8080` is already in use**: Start with a different port, e.g., `APP_PORT=8090 docker compose up -d`.
- **SELinux issues on Rocky Linux hosts**: Because this container does not bind-mount host directories, SELinux conflicts are avoided by default. If you add custom volume mounts (such as TLS certificates), append `:Z` or `:ro,Z` to the mount entry.
