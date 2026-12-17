<p align="center">
  <img src="assets/readme/swiss-hero.svg" alt="AeroCloud — Terminal-first self-hosted PaaS" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/CLI-aerocloud-e0432b?style=flat-square&labelColor=101010" alt="CLI aerocloud" />
  <img src="https://img.shields.io/badge/Go-%3E%3D1.22-f2f1ed?style=flat-square&labelColor=101010" alt="Go >= 1.22" />
  <img src="https://img.shields.io/badge/Node-%3E%3D20-f2f1ed?style=flat-square&labelColor=101010" alt="Node >= 20" />
  <img src="https://img.shields.io/badge/Proxy-1ms%20p50-e0432b?style=flat-square&labelColor=101010" alt="1ms p50 proxy" />
  <img src="https://img.shields.io/badge/License-MIT-f2f1ed?style=flat-square&labelColor=101010" alt="License MIT" />
</p>

<p align="center">
  <a href="#01--visual-tour">01 Visual Tour</a> ·
  <a href="#02--why--how-it-works">02 Why &amp; How</a> ·
  <a href="#03--architecture">03 Architecture</a> ·
  <a href="#04--cli-commands">04 CLI</a> ·
  <a href="#05--benchmarks">05 Benchmarks</a> ·
  <a href="#06--install--self-host">06 Install</a>
</p>

> **AeroCloud** is a self-hosted, CLI-driven PaaS built with **Go**, **TypeScript**, and **Docker** — deploy containerized apps onto your own Linux hardware, route `*.aerohost.tech` subdomains and custom domains with automatic `www.` aliasing, and stream live build/container logs without cloud lock-in.

| Need | Cloud PaaS (Vercel / Render) | Raw Docker + Nginx | **AeroCloud** |
| :--- | :--- | :--- | :--- |
| **Deploy flow** | `git push` or proprietary CLI | Manual `build`, `run`, `nginx.conf` | **`aerocloud deploy` or GitHub webhook** |
| **Port allocation** | Managed | Manual `-p` bookkeeping | **O(1) Go Unix-socket bitset daemon** |
| **Routing & domains** | Managed | Hand-written proxy blocks | **In-memory Go L7 proxy (`*.aerohost.tech` + custom)** |
| **Secrets at rest** | Vendor-hosted | Plain `.env` files on disk | **AES-256-GCM AEAD encrypted in SQLite** |
| **Infrastructure** | Per-seat / bandwidth bills | Your server | **Runs on your own Linux laptop / VPS** |

<p align="center">
  <img src="assets/readme/swiss-rule.svg" alt="" width="100%" />
</p>

## `01` — Visual Tour

Real captures from **AeroCloud CLI** deploying containers and streaming live telemetry on Ubuntu Linux.

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="assets/readme/shot-deploy.png" alt="aerocloud deploy streaming Docker build" width="100%" />
      <p><strong>Fig. 01 — <code>aerocloud deploy</code></strong><br/><sub>Packages source (<code>11ms</code>), injects encrypted <code>.env</code> secrets, streams Docker build steps, and boots the container in <code>3.5s</code>.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="assets/readme/shot-list.png" alt="aerocloud list live deployment telemetry" width="100%" />
      <p><strong>Fig. 02 — Live Telemetry &amp; Custom Domains</strong><br/><sub>Real-time CPU/memory stats and active routes served through the homelab Go L7 proxy.</sub></p>
    </td>
  </tr>
</table>

<p align="center">
  <img src="assets/readme/swiss-rule.svg" alt="" width="100%" />
</p>

## `02` — Why & How It Works

### Why Build AeroCloud?
Managed PaaS platforms charge per seat and lock workloads behind proprietary runtimes, while raw `docker run` + `nginx` forces you to manually track host ports, reload proxy configs, and leave `.env` secrets sitting in plaintext. AeroCloud was built to bridge that gap: **PaaS developer ergonomics running directly on bare-metal Linux / old laptop homelabs.**

### How the Hard Parts Work

1. **O(1) Port Allocation Without SQLite Contention (`daemon/`):**
   Querying SQLite for free host ports under concurrent deploys introduces lock contention and race conditions. AeroCloud offloads port leasing to a background Go micro-daemon listening on `/tmp/aerocloud.sock`, backed by a thread-safe **`[1000]uint64` bitset** that allocates and frees container ports in **`<0.1ms`**.
2. **In-Memory L7 Proxy & Dynamic Domain Routing (`proxy/`):**
   Hitting disk/SQLite on every incoming HTTP request killed tail latency (`222ms` max). AeroCloud splits into a Go **data plane (`:8080`)** and **admin plane (`:8081`)** backed by an in-memory `sync.RWMutex` route table hydrated from SQLite on boot — cutting median latency to **`1.00ms` (`-75%`)**. Incoming `Host` headers resolve `<app>.aerohost.tech`, local `<app>.localhost`, and DNS-verified custom domains (with automatic `www.` aliasing).
3. **Sandboxing, Encrypted Secrets & Self-Healing Rollbacks (`server/`):**
   - **Ingress guards:** Zip-Slip path traversal checks, Zip-Bomb size limits, and RFC-1123 subdomain sanitization.
   - **Secrets at rest:** `.env` variables are encrypted with **AES-256-GCM AEAD** before touching SQLite, and auth/GitHub webhooks use constant-time `crypto.timingSafeEqual` / HMAC-SHA256 verification.
   - **Container isolation & rollback:** Workloads run on an isolated `aerocloud-net` bridge with `ReadonlyRootfs`, ephemeral `tmpfs` (`/tmp`), and cgroup caps (`512MB RAM`, `1.0 CPU`). A 1.5s liveness check automatically releases leased ports, removes proxy routes, and cleans DB state if a container crashes on boot.

<p align="center">
  <img src="assets/readme/swiss-rule.svg" alt="" width="100%" />
</p>

## `03` — Architecture

```text
  $ aerocloud deploy
          │
          ▼
  ┌───────────────────────────┐
  │  Express Server (:3000)   │  Auth, Zip-Slip guards, AES-256-GCM env vault
  └─────────────┬─────────────┘
                │
       ┌────────┴────────┐
       ▼                 ▼
  ┌──────────┐    ┌──────────────┐
  │ Go Daemon│    │   Dockerode  │  aerocloud-net bridge, ReadonlyRootfs,
  │ (Unix)   │    │   Container  │  512MB RAM / 1.0 CPU cgroup caps
  └──────────┘    └──────┬───────┘
                         │
                         ▼
  ┌───────────────────────────┐
  │  Go L7 Proxy (:8080/8081) │  sync.RWMutex route table + *.aerohost.tech & custom domains
  └───────────────────────────┘
```

<p align="center">
  <img src="assets/readme/swiss-rule.svg" alt="" width="100%" />
</p>

## `04` — CLI Commands

| Command | Description |
| :--- | :--- |
| `aerocloud auth` | Authenticate with GitHub OAuth |
| `aerocloud init` | Initialize `aerocloud.json` in the current project |
| `aerocloud link` | Link a GitHub repository for HMAC-verified webhook deploys |
| `aerocloud deploy` | Package, build, and launch your container |
| `aerocloud list` | List deployments with port, CPU, memory, and URLs |
| `aerocloud logs <subdomain>` | Stream container logs |
| `aerocloud custom-domain <app> <domain>` | Verify DNS and bind a custom domain + `www.` alias |
| `aerocloud stop <subdomain>` | Stop a running deployment |
| `aerocloud destroy <subdomain>` | Remove container, route, and DB entry |

<p align="center">
  <img src="assets/readme/swiss-rule.svg" alt="" width="100%" />
</p>

## `05` — Benchmarks

Autocannon load test (**10,000 requests**, **100 concurrent connections**) comparing the legacy Node/SQLite proxy against the Go L7 Reverse Proxy (`proxy/`):

| Metric | Legacy Node/SQLite Proxy | Go Reverse Proxy (`proxy/`) | Improvement |
| :--- | :--- | :--- | :--- |
| **Average Latency** | `4.21 ms` | `2.01 ms` | **-52.2%** |
| **Median Latency (p50)** | `4.00 ms` | `1.00 ms` | **-75.0%** |
| **Max / Tail Latency** | `222.00 ms` | `31.00 ms` | **-86.0%** |
| **Latency StdDev** | `9.11 ms` | `3.47 ms` | **-61.9%** |

<p align="center">
  <img src="assets/readme/swiss-rule.svg" alt="" width="100%" />
</p>

## `06` — Install & Self-Host

### CLI (npm)

```bash
npm install -g aerocloud
export AEROCLOUD_API_URL=http://localhost:3000
aerocloud auth
```

### Server & Data Plane (Linux / macOS)

```bash
git clone https://github.com/GoluScriptMage/aerocloud.git
cd aerocloud

# Install & build TypeScript services
npm install
npm --prefix cli install && npm --prefix cli run build
npm --prefix server install && npm --prefix server run build

# Start Go Daemon, Go Proxy, and Express Server
./dev.sh
```
