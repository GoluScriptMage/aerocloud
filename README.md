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
  <a href="https://golu.dev">Live Demo (golu.dev)</a> ·
  <a href="#01--visual-tour">01 Visual Tour</a> ·
  <a href="#02--features">02 Features</a> ·
  <a href="#03--architecture">03 Architecture</a> ·
  <a href="#04--cli-commands">04 CLI</a> ·
  <a href="#05--benchmarks">05 Benchmarks</a> ·
  <a href="#06--install--self-host">06 Install</a> ·
  <a href="docs/README.md">Docs</a> ·
  <a href="TDL.md">Build Log</a>
</p>

> **AeroCloud** is a self-hosted, CLI-driven Platform-as-a-Service (PaaS) built with **Go**, **TypeScript**, and **Docker** — deploy containerized apps, bind custom domains (`golu.dev`, `*.aerohost.tech`, with automatic `www.` alias), and stream logs on your own Linux/macOS hardware with zero cloud lock-in.

| Need | Cloud PaaS (Vercel / Render) | Raw Docker + Nginx | **AeroCloud** |
| :--- | :--- | :--- | :--- |
| **Deploy flow** | `git push` or proprietary CLI | Manual `build`, `run`, `nginx.conf` | **`aerocloud deploy` or GitHub webhook** |
| **Port allocation** | Managed | Manual `-p` bookkeeping | **O(1) Go Unix-socket bitset daemon** |
| **Routing & domains** | Managed | Hand-written proxy blocks | **In-memory Go L7 proxy + `www.` auto-alias** |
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
      <p><strong>Fig. 02 — Live Telemetry &amp; Custom Domains</strong><br/><sub>Real-time CPU/memory stats and active routes serving <code>https://golu.dev</code> from the homelab Go L7 proxy.</sub></p>
    </td>
  </tr>
</table>

<p align="center">
  <img src="assets/readme/swiss-rule.svg" alt="" width="100%" />
</p>

## `02` — Features

| # | Area | What's built in | Key surface |
| :-: | :--- | :--- | :--- |
| **`01`** | **Terminal & Git-Push Deploys** | Package source excluding `node_modules`/`.git`, upload with Zip-Slip & size guards, or link a repo for HMAC-SHA256 webhook auto-deploys. | `aerocloud deploy` `aerocloud link` |
| **`02`** | **O(1) Go Port Daemon** | Background Go daemon on `/tmp/aerocloud.sock` using a `[1000]uint64` bitset to lease and release ports in `<0.1ms` without SQLite lock contention. | `daemon/` |
| **`03`** | **Go L7 Reverse Proxy** | Dual-server Go proxy (`:8080` data, `:8081` admin) with `sync.RWMutex` route table, custom domains, and automatic `www.` alias. | `proxy/` |
| **`04`** | **Container Sandboxing** | Isolated `aerocloud-net` bridge, `ReadonlyRootfs`, ephemeral `tmpfs` `/tmp`, cgroup caps (`512MB RAM`, `1.0 CPU`), and 1.5s boot liveness check with rollback. | `server/` |
| **`05`** | **Encrypted Secrets** | Environment variables encrypted at rest with **AES-256-GCM AEAD** and constant-time auth checks (`crypto.timingSafeEqual`). | `.env` vault |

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
  │  Go L7 Proxy (:8080/8081) │  sync.RWMutex route table + custom domain & www.
  └───────────────────────────┘
```

Deep dive: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

<p align="center">
  <img src="assets/readme/swiss-rule.svg" alt="" width="100%" />
</p>

## `04` — CLI Commands

| Command | Description |
| :--- | :--- |
| `aerocloud auth` | Authenticate with GitHub OAuth |
| `aerocloud init` | Initialize `aerocloud.json` in the current project |
| `aerocloud link` | Link a GitHub repository for webhook deploys |
| `aerocloud deploy` | Package, build, and launch your container |
| `aerocloud list` | List deployments with port, CPU, memory, and URLs |
| `aerocloud logs <subdomain>` | Stream container logs |
| `aerocloud custom-domain <app> <domain>` | Bind a custom domain + `www.` alias |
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

### Server & Data Plane

```bash
git clone https://github.com/GoluScriptMage/aerocloud.git
cd aerocloud
./dev.sh
```

Full Linux/macOS self-hosting, `.env`, and Cloudflare Tunnel guide: [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md)
