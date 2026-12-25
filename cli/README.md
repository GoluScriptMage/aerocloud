<p align="center">
  <img src="https://raw.githubusercontent.com/GoluScriptMage/aerocloud/master/assets/readme/swiss-hero.svg" alt="AeroCloud — Terminal-first self-hosted PaaS" width="100%" />
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/aerocloud"><img src="https://img.shields.io/badge/npm-aerocloud-e0432b?style=flat-square&labelColor=101010" alt="npm aerocloud" /></a>
  <img src="https://img.shields.io/badge/Node-%3E%3D20-f2f1ed?style=flat-square&labelColor=101010" alt="Node >= 20" />
  <img src="https://img.shields.io/badge/Go%20Proxy-1ms%20p50-e0432b?style=flat-square&labelColor=101010" alt="1ms p50 proxy" />
  <img src="https://img.shields.io/badge/License-MIT-f2f1ed?style=flat-square&labelColor=101010" alt="License MIT" />
</p>

<p align="center">
  <a href="https://github.com/GoluScriptMage/aerocloud">GitHub</a> ·
  <a href="https://aerohost.tech">aerohost.tech</a> ·
  <a href="#quickstart">Quickstart</a> ·
  <a href="#commands">Commands</a> ·
  <a href="#how-it-works">How It Works</a>
</p>

> **AeroCloud CLI** is the terminal client for **AeroCloud** — a self-hosted PaaS built with **Go**, **TypeScript**, and **Docker**. Deploy containerized apps, stream build/container logs, bind custom domains (with automatic `www.` alias), and encrypt `.env` secrets on your own Linux or macOS server.

## Install

```bash
npm install -g aerocloud
```

Requires **Node.js >= 20**.

## Quickstart

```bash
# Point CLI to your AeroCloud orchestrator (default: http://localhost:3000)
export AEROCLOUD_API_URL=http://localhost:3000

# Authenticate with GitHub
aerocloud auth

# Initialize & deploy current directory
aerocloud init
aerocloud deploy

# Bind a custom domain (verifies DNS + adds www. alias)
aerocloud custom-domain my-app example.dev

# Watch live telemetry & stream logs
aerocloud list --watch
aerocloud logs my-app
```

## Commands

| Command | Description |
| :--- | :--- |
| `aerocloud auth` | Authenticate with GitHub OAuth |
| `aerocloud init` | Initialize `aerocloud.json` in the current project |
| `aerocloud link` | Link a GitHub repository for HMAC-verified webhook deploys |
| `aerocloud deploy` | Package source, upload, stream Docker build, and boot container |
| `aerocloud list` | List deployments with port, CPU, memory, and URLs |
| `aerocloud logs <subdomain>` | Stream container stdout/stderr logs |
| `aerocloud custom-domain <app> <domain>` | Verify DNS and bind a custom domain + `www.` alias |
| `aerocloud stop <subdomain>` | Stop a running deployment |
| `aerocloud destroy <subdomain>` | Remove container, proxy route, and deployment record |

## How It Works

- **O(1) Go Port Allocator (`daemon/`):** Unix-socket daemon using a thread-safe `[1000]uint64` bitset to lease/release host ports in `<0.1ms`.
- **In-Memory Go L7 Proxy (`proxy/`):** `sync.RWMutex` route table serving `*.aerohost.tech` and custom domains at **`1.00 ms` p50** (`-75%` vs SQLite proxy).
- **Encrypted Secrets & Sandboxing (`server/`):** `.env` secrets encrypted at rest with **AES-256-GCM AEAD**; isolated `aerocloud-net` Docker bridge with `ReadonlyRootfs`, `tmpfs` `/tmp`, `512MB RAM` / `1.0 CPU` caps, and automatic 1.5s rollback on crash.

## Self-Hosting

The CLI connects to a self-hosted AeroCloud control + data plane. Clone and start it on Linux/macOS:

```bash
git clone https://github.com/GoluScriptMage/aerocloud.git
cd aerocloud
./dev.sh
```

Full architecture, benchmarks, and visual tour: [github.com/GoluScriptMage/aerocloud](https://github.com/GoluScriptMage/aerocloud)
