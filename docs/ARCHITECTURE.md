# AeroCloud Architecture

AeroCloud separates **control-plane orchestration** (TypeScript/Express + SQLite + Dockerode) from **data-plane routing and port allocation** (Go).

## End-to-End Request & Deploy Flow

```text
  $ aerocloud deploy
          │
          ▼
  ┌───────────────────────────┐
  │  Express Server (:3000)   │  Auth, Zip-Slip/Size guards, AES-256-GCM env encryption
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
  │  Go L7 Proxy (:8080/8081) │  sync.RWMutex route table + custom domain & www. alias
  └───────────────────────────┘
```

## Core Components

### 1. Port Allocator (`daemon/`)
- Go micro-daemon listening on `/tmp/aerocloud.sock`.
- Uses a thread-safe `[1000]uint64` bitset to lease and release container ports in `<0.1ms` without SQLite lock contention.

### 2. L7 Reverse Proxy (`proxy/`)
- **Data Plane (`:8080`):** Host-header routing for `<subdomain>.localhost`, `*.aerohost.tech`, and verified custom domains (with automatic `www.` alias).
- **Admin Plane (`:8081`):** `POST /routes` and `DELETE /routes/{key}` hydrated from SQLite on server boot.

### 3. Container Sandboxing (`server/`)
- Dedicated `aerocloud-net` Docker bridge network.
- Enforces `ReadonlyRootfs`, ephemeral `tmpfs` (`/tmp`), `512MB` memory limit, and `1.0` CPU quota.
- 1.5s liveness check with automatic rollback (releases leased port, removes route, cleans directory/DB state on failure).

### 4. Security & Secrets
- Environment variables encrypted at rest using **AES-256-GCM AEAD**.
- GitHub push webhooks verified via **HMAC-SHA256** (`crypto.timingSafeEqual`).
- DNS verification (`CNAME` / `A` record lookup) before binding custom domains.
