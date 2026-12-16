# AeroCloud Website v2 — Intensive Update & Docs Guide

> **Design Rule:** Keep the existing warm-cream editorial aesthetic, typography (sans + serif italic/accent), indigo/coral highlights, and dark card contrast 100% intact. Only update **positioning, structure, copy, live engine specs, docs, and logo placement**.

---

## 1. Positioning Shift: From "Local-First" to "Live CLI-First Deployment Engine"

- **Old framing:** `LOCAL-FIRST PAAS / CONTROL PLANE` + `my-app.localhost 8080` + a `Future` section.
- **New framing:** **Live CLI-First Container Deployment Platform** (`*.aerohost.tech` in production, `localhost` for local dev).
- **Why:** AeroCloud now has a working Go reverse proxy, Token-Bucket rate limiter, Unix-socket bitset port daemon, live CLI telemetry (`aerocloud list --live`), and wildcard HTTPS routing (`*.aerohost.tech`). Marketing it as *"Future"* undersells what is already shipped.

---

## 2. Hero Section Updates

### Eyebrow / Badge
- Replace `LOCAL-FIRST PAAS / CONTROL PLANE` with:
  `CLI-FIRST CLOUD ENGINE / LIVE ON *.AEROHOST.TECH`

### Headline & Subheadline
- **Keep headline:** `The shortest path from source to service.` (design & serif `source` accent look great).
- **Update subheadline:**
  > Deploy containerized apps straight from your terminal, stream live CPU & memory telemetry, and route traffic through a custom Go reverse proxy — locally or live on `*.aerohost.tech`.

### Primary CTA & Secondary Link
- **Primary Button:** `Open the command deck >` (scrolls to Commands / Quickstart)
- **Secondary Link:** `Read the docs ↗` (opens Docs section)
- **Bottom 3-item strip:**
  `01 Go Reverse Proxy` · `02 Unix-Socket Port Daemon` · `03 Live CLI Telemetry`

### Right-Side Dark Card (`THE DEPLOYMENT PLANE`)
Update the card rows to reflect the live engine:
- Header left: `[AeroCloud Cloud Icon]` `ROUTE MAP` | Header right: `LIVE / HTTPS`
- `SOURCE`: `./my-app` (`git / zip`)
- `ENGINE`: `dockerode:3000` (`isolated`)
- `TELEMETRY`: `0.4% CPU · 42MB` (`--live`)
- `ROUTE`: `my-app.aerohost.tech` (`:443 -> :8080`)
- Footer left: `● service live` | Footer right: `01:18:42`
- **Bug Fix below card:** Add proper spacing/separator between `AERO / FIELD NOTE` and `THE TERMINAL IS THE PROGRESS VIEW` (currently touching as `FIELD NOTETHE TERMINAL...` → change to `AERO / FIELD NOTE · THE TERMINAL IS THE PROGRESS VIEW`).

---

## 3. Page Structure (Cut "Future", Upgrade to 4 Clean Sections)

Update Navbar links to: `Commands` · `Architecture` · `Docs` · `Source ↗` (`https://github.com/GoluScriptMage/aerocloud`)

### Section 1: `Commands` (The Command Deck)
Interactive or tabbed terminal showcase of the real CLI commands:
1. `aerocloud auth` — GitHub OAuth login (`--force` to re-auth)
2. `aerocloud link` — Link local repo + branch + `aerocloud.json`
3. `aerocloud deploy` — Package, stream live Docker build logs, and return `https://<sub>.aerohost.tech`
4. `aerocloud list --live` — Real-time ANSI terminal dashboard refreshing CPU%, RAM, status, and URL
5. `aerocloud logs <sub > -f` — Stream live container stdout/stderr
6. `aerocloud stop <sub >` / `aerocloud destroy <sub >` — Clean teardown + port release

### Section 2: `Architecture` (Replacing `Runtime` + `Future`)
Show the **3-tier polyglot engine** (your strongest technical differentiator):
1. **CLI (`TypeScript`):** Zero-bloat developer interface with configurable `AEROCLOUD_API_URL` & `AEROCLOUD_BASE_DOMAIN`.
2. **Control Plane (`Node.js` + `Dockerode` + `SQLite WAL`):** Auth, repo/zip ingestion, Dockerfile generation, zero-downtime container swap + automatic crash rollback.
3. **Systems Data Plane (`Go`):**
   - **Reverse Proxy (`:8080` / `:8081` admin):** Host-header routing + per-client **Token-Bucket Rate Limiter** (`ratelimit.go`).
   - **Port Daemon (`/tmp/aerocloud.sock`):** Lock-safe **Bitset** port allocator (`LEASE`, `RELEASE`, `RESERVE_BATCH` hydration on restart).

### Section 3: `Docs` (Developer Documentation)
Clean, scannable 4-tab or 4-block docs section:
1. **Quickstart (4 Commands):** `auth` → `link` → `deploy` → `list --live`
2. **Configuration (Env Vars):**
   - `AEROCLOUD_API_URL` (default `http://localhost:3000`, prod `https://api.aerohost.tech`)
   - `BASE_DOMAIN` / `AEROCLOUD_BASE_DOMAIN` (default `localhost`, prod `aerohost.tech`)
   - `PROXY_PORT` (`8080`), `PROXY_ADMIN_PORT` (`8081`), `DAEMON_ADDRESS` (`/tmp/aerocloud.sock`)
3. **Self-Hosting (`dev.sh`):** Single-command orchestrator starting Docker, Go Daemon, Go Proxy, Node Server, and optional `--tunnel` (`cloudflared`).
4. **Architecture & API:** Link to GitHub `docs/` & `README.md`.

### Section 4: `Footer`
- AeroCloud wordmark logo
- Links: `GitHub (GoluScriptMage/aerocloud)` · `Docs` · `golu.dev`
- Tagline: `Built from scratch in Go & TypeScript.`

---

## 4. Brand Logo Usage Guide (`~/Downloads/aerocloud-logo/`)

1. **Navbar & Footer (`azsbwp...png` — Light/Transparent Wordmark):**
   - **Action required first:** Remove the baked-in grey/white checkerboard background and crop out the bottom-right Gemini sparkle so it is a true transparent PNG (or trace to SVG).
   - **Where:** Top-left navbar (`h-8`) and footer.
2. **Favicon & Card Icon (`scwsa2...png` — Cloud Icon Mark):**
   - **Action required first:** Remove the checkerboard background + bottom-right sparkle.
   - **Where:** Browser `<link rel="icon">` (`32x32` / `64x64`), `ROUTE MAP` card header icon, and CLI/Docs badges.
3. **GitHub README & OG Social Share Banner (`5znq4s...png` — Dark Slate Lockup):**
   - **Action required first:** Crop out the bottom-right Gemini sparkle.
   - **Where:** `<meta property="og:image">` (`1200x630` social preview card for LinkedIn/X) and `README.md` hero banner.

---

## 5. Ready-to-Paste Prompt for Manus

```text
Keep the exact current warm-cream editorial design, typography (sans + serif italic accent), indigo/coral color palette, and dark card contrast. Do NOT redesign the layout — only update the content, structure, and fix one spacing bug:

1. Reposition from "Local-First PaaS" to a "Live CLI-First Container Deployment Engine":
   - Eyebrow: "CLI-FIRST CLOUD ENGINE / LIVE ON *.AEROHOST.TECH"
   - Subheadline: "Deploy containerized apps straight from your terminal, stream live CPU & memory telemetry, and route traffic through a custom Go reverse proxy — locally or live on *.aerohost.tech."
   - Bottom 3-item strip: "01 Go Reverse Proxy · 02 Unix-Socket Port Daemon · 03 Live CLI Telemetry"
2. Update the right-side dark "THE DEPLOYMENT PLANE" card:
   - Top right: "LIVE / HTTPS"
   - Rows: SOURCE "./my-app (git / zip)", ENGINE "dockerode:3000 (isolated)", TELEMETRY "0.4% CPU · 42MB (--live)", ROUTE "my-app.aerohost.tech (:443 -> :8080)", Footer "● service live"
   - Fix the spacing bug below the card: change "AERO / FIELD NOTETHE TERMINAL IS THE PROGRESS VIEW" to "AERO / FIELD NOTE · THE TERMINAL IS THE PROGRESS VIEW".
3. Cut the "Future" section and update navbar links to: Commands, Architecture, Docs, Source (https://github.com/GoluScriptMage/aerocloud).
4. In Commands: showcase `aerocloud auth`, `aerocloud link`, `aerocloud deploy`, `aerocloud list --live` (real-time CPU/RAM table), `aerocloud logs -f`, `aerocloud stop`, `aerocloud destroy`.
5. In Architecture: showcase the 3-tier polyglot engine — TypeScript CLI, Node.js Control Plane (Dockerode + SQLite WAL + zero-downtime swap/rollback), and Go Data Plane (Reverse Proxy with Token-Bucket Rate Limiter + Unix-socket Bitset Port Daemon with RESERVE_BATCH).
6. In Docs: add Quickstart (4 commands), Env Vars (`AEROCLOUD_API_URL`, `BASE_DOMAIN`, `PROXY_PORT`, `PROXY_ADMIN_PORT`, `DAEMON_ADDRESS`), and `dev.sh --tunnel` self-hosting overview.
7. Footer: link to https://github.com/GoluScriptMage/aerocloud and https://golu.dev.
```
