# AeroCloud — Complete Documentation & Internals Reference

> **CLI-First Container Deployment Engine** · Built with **TypeScript (CLI & Control Plane)**, **Go (Reverse Proxy & Unix-Socket Port Daemon)**, **Dockerode**, and **SQLite (WAL)**.

---

## 1. System Architecture Overview

```text
  [Developer CLI]                         [End User Browser]
  aerocloud deploy / list --live          https://my-app.aerohost.tech
         │                                           │
         ▼                                           ▼
  api.aerohost.tech (:3000)               *.aerohost.tech (:8080)
  ┌──────────────────────────┐            ┌──────────────────────────┐
  │  NODE CONTROL PLANE      │            │  GO REVERSE PROXY        │
  │  • Auth & Projects       │            │  • Host-header routing   │
  │  • Dockerode lifecycle   │──POST──────▶  • Token-Bucket limiter  │
  │  • SQLite (WAL mode)     │  :8081     │  • Admin API (:8081)     │
  └────────────┬─────────────┘            └────────────┬─────────────┘
               │                                       │
     Unix Socket (/tmp/aerocloud.sock)                 │ proxies to
               ▼                                       ▼
  ┌──────────────────────────┐            ┌──────────────────────────┐
  │  GO PORT DAEMON          │            │  DOCKER CONTAINERS       │
  │  • Bitset [1000]uint64   │            │  127.0.0.1:<leasedPort>  │
  │  • LEASE / RELEASE /     │            │  Restart: unless-stopped │
  │    RESERVE_BATCH         │            └──────────────────────────┘
  └──────────────────────────┘
```

---

## 2. Quickstart (4 Commands)

```bash
aerocloud auth          # 1. Authenticate with GitHub OAuth
aerocloud link          # 2. Link local project + branch + aerocloud.json
aerocloud deploy        # 3. Package, build Docker image, lease port & go live
aerocloud list --live   # 4. Watch real-time CPU%, RAM, status & URL
```

---

## 3. Complete CLI Command Reference

### 3.1 `aerocloud auth [--force]`
Authenticates your CLI with GitHub OAuth and caches session credentials locally.

**How it works:**
```text
CLI starts local HTTP server on :3001 (AUTH_CALLBACK_PORT)
   │
   ├──► Opens browser -> GET /auth/github?port=3001
   │
   ▼ User approves GitHub OAuth
Control Plane redirects -> http://localhost:3001/callback?token=...&apiKey=...
   │
   └──► CLI saves { token, apiKey, username, authenticatedAt } locally & exits 0
```
- **Flags:** `-f, --force` — ignores the cached 8-hour session and forces a fresh login.

---

### 3.2 `aerocloud link`
Links your current working directory to a GitHub repository and initializes `aerocloud.json`.

**How it works:**
1. Detects local `git remote origin` (if present).
2. Fetches your GitHub repositories and existing AeroCloud projects in parallel (`Promise.all`).
3. Prompts you to pick/confirm project name, repository, and branch.
4. Writes `aerocloud.json` locally and syncs the link via `POST /projects/link`.

---

### 3.3 `aerocloud deploy`
Packages your app, streams live Docker build logs, leases a host port from the Go Daemon, starts the container, and registers the live route on the Go Reverse Proxy.

**How it works:**
```text
1. CLI reads aerocloud.json + .env -> zips workspace -> POST /deploy (multipart)
2. Control Plane:
   ├── Validates zip (security & path-traversal checks)
   ├── Generates Dockerfile if missing (createDockerfile.ts)
   ├── Leases free port via Unix socket (/tmp/aerocloud.sock -> LEASE)
   ├── Builds Docker image & streams NDJSON build logs back to CLI
   ├── Starts container (RestartPolicy: unless-stopped, port bound to 3000/tcp)
   ├── Waits 1.5s health check -> if crashed, auto-rolls back & releases port
   ├── Registers subdomain -> port on Go Proxy (POST :8081/routes)
   └── Stops/removes old container (zero-downtime swap)
3. CLI prints live URL:
   • Local: http://<subdomain>.localhost:8080
   • Prod:  https://<subdomain>.aerohost.tech
```

---

### 3.4 `aerocloud list [--live]`
Lists all deployments with live container status, leased port, CPU%, memory usage, and URL.

**How it works (`--live` / `-l`):**
```text
Hide cursor (\x1b[?25l) + register SIGINT (Ctrl+C) cursor restore (\x1b[?25h)
   │
   ▼ Sequential Loop (zero overlapping requests)
   ├── 1. GET /list (server inspects each container via dockerode stats)
   ├── 2. Clear screen (\x1b[2J\x1b[H) AFTER fetch resolves (zero flicker)
   ├── 3. Render table: SUBDOMAIN | STATUS | PORT | CPU | MEMORY | URL
   └── 4. finally { sleep(1500ms) } -> repeat until Ctrl+C
```
- **Why sequential instead of `setInterval`?** `container.stats({ stream: false })` takes ~1s per running container to measure CPU delta. Waiting for the response before sleeping `1.5s` prevents request pileups.

---

### 3.5 `aerocloud logs <subdomain> [-f, --follow]`
Fetches recent container logs or attaches to a live log stream.

**How it works:**
- **Default (`GET /deployments/:subdomain/logs`):** Returns buffered container stdout/stderr lines.
- **Follow (`-f, --follow`):** Opens a streaming HTTP response (`?follow=true`), converts the Web `ReadableStream` via `Readable.fromWeb`, and prints each line in real time until `Ctrl+C`.

---

### 3.6 `aerocloud stop <subdomain>`
Gracefully stops a running deployment container without deleting its metadata.
- Calls `GET /stop/:subdomain` → stops Docker container → updates SQLite status.

---

### 3.7 `aerocloud destroy <subdomain>`
Permanently tears down a deployment and frees all associated resources.

**How it works:**
1. Stops and removes the Docker container.
2. Releases the leased port back to the Go Daemon (`RELEASE <port>`).
3. Removes the subdomain route from the Go Reverse Proxy (`DELETE :8081/routes/:subdomain`).
4. Deletes the deployment record from SQLite.

---

## 4. Environment Configuration

All ports, sockets, and domains are configurable via environment variables (zero code edits needed between local dev and production):

| Variable | Component | Local Default | Production (`aerohost.tech`) |
|---|---|---|---|
| `SERVER_PORT` | Server | `3000` | `3000` |
| `PROXY_PORT` | Server / Proxy | `8080` | `8080` |
| `PROXY_ADMIN_PORT` | Server / Proxy | `8081` | `8081` |
| `DAEMON_ADDRESS` | Server / Daemon | `/tmp/aerocloud.sock` | `/tmp/aerocloud.sock` |
| `BASE_DOMAIN` | Server | `localhost` | `aerohost.tech` |
| `APP_PROTOCOL` | Server | `http` | `https` |
| `AEROCLOUD_API_URL` | CLI | `http://localhost:3000` | `https://api.aerohost.tech` |
| `AEROCLOUD_BASE_DOMAIN` | CLI | `localhost` | `aerohost.tech` |
| `AEROCLOUD_AUTH_PORT` | CLI | `3001` | `3001` |

---

## 5. Self-Hosting & Single-Command Dev (`dev.sh`)

```bash
# Local development (Docker + Go Daemon + Go Proxy + Node Server)
./dev.sh

# Local + Live Cloudflare Tunnel (*.aerohost.tech)
./dev.sh --tunnel
```

**What `dev.sh` orchestrates automatically:**
1. Verifies Docker Desktop / daemon is running.
2. Cleans up stale sockets/ports (`8080`, `8081`, `/tmp/aerocloud.sock`).
3. Compiles & starts the **Go Port Daemon** (`/tmp/aerocloud-daemon`) and waits for `/tmp/aerocloud.sock`.
4. Compiles & starts the **Go Reverse Proxy** (`/tmp/aerocloud-proxy`).
5. Optionally launches `cloudflared tunnel run aerohost`.
6. Starts the **Node Control Plane** (`npm run dev`), hydrating used ports into the Go Daemon via `RESERVE_BATCH`.
