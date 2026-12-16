# AeroCloud Website v2 — Complete Update Brief for Manus AI

> **CRITICAL DESIGN GUARDRAIL:**
> **DO NOT** redesign the visual theme, colors, fonts, spacing system, or layout rhythm. Keep the existing warm-cream editorial aesthetic, sans + serif italic typography, indigo/coral accents, and dark terminal/card contrast **100% intact**.
> Your job is ONLY to update positioning, copy, features, the Docs section, logo assets, and fix one small spacing bug — without breaking any existing styling or responsiveness.

---

## 1. Logo Assets & Exact Placement

I will attach/upload the new AeroCloud logo files. Place them cleanly as follows:
1. **Navbar (top-left) & Footer:** Use the **horizontal `AeroCloud` wordmark logo** (transparent background, remove any checkerboard/watermark if present). Height `~28px–32px`.
2. **Browser Favicon & Dark Card Icon:** Use the **cloud icon mark only** (transparent background). Replace the old icon inside the `ROUTE MAP` card header and set `<link rel="icon">`.
3. **OG / Social Share Image (`1200x630`):** Use the **dark-slate `AeroCloud` lockup** (without any corner watermark) for `<meta property="og:image">`.

---

## 2. Positioning Change (Why & What)

- **Why:** AeroCloud was previously framed as a "local-first future experiment" (`LOCAL-FIRST PAAS`, `my-app.localhost 8080`, `Future` nav link). It is now a **working, live CLI-first deployment engine** with a Go reverse proxy, Token-Bucket rate limiter, Unix-socket bitset port daemon, real-time CLI telemetry (`aerocloud list --live`), and live HTTPS routing on `*.aerohost.tech`.
- **What to change:**
  - Reposition everywhere from *"local-first / future"* → **"Live CLI-First Container Deployment Engine (`*.aerohost.tech` + local dev)"**.
  - **Cut the `Future` section completely** from both the Navbar and the page body.

---

## 3. Exact Changes Section by Section

### A. Navbar
- **Why:** Match the real shipped product and remove dead/outdated links.
- **Change links from:** `Commands | Runtime | Future | Docs | Source ↗`
- **Change links to:** `Commands | Architecture | Docs | Source ↗`
  - `Source ↗` must link to `https://github.com/GoluScriptMage/aerocloud`.

### B. Hero Section (Left Column)
- **Eyebrow Badge:**
  - *Replace:* `LOCAL-FIRST PAAS / CONTROL PLANE`
  - *With:* `CLI-FIRST CLOUD ENGINE / LIVE ON *.AEROHOST.TECH`
- **Headline:**
  - *Keep unchanged:* `The shortest path from source to service.` (keep the serif `source` styling!)
- **Subheadline:**
  - *Replace:* `Deploy from the terminal, see what the system is doing, and keep the runtime close to the code. AeroCloud is infrastructure with a point of view.`
  - *With:* `Deploy containerized apps straight from your terminal, stream live CPU & memory telemetry, and route traffic through a custom Go reverse proxy — locally or live on *.aerohost.tech.`
- **Buttons:**
  - Primary button: `Open the command deck >` (scrolls to `#commands`)
  - Secondary link: `Read the docs ↗` (scrolls to `#docs`)
- **Bottom 3-Item Strip:**
  - *Replace:* `01 local control  02 inspectable state  03 Docker runtime`
  - *With:* `01 Go Reverse Proxy  02 Unix-Socket Port Daemon  03 Live CLI Telemetry`

### C. Hero Section (Right Column — Dark Card `THE DEPLOYMENT PLANE`)
- **Why:** Show the real live deployment state (`*.aerohost.tech` + `list --live` telemetry) instead of old `localhost` copy, and fix a text spacing bug right below the card.
- **Keep exact dark card styling**, update rows to:
  - Header left: `[Cloud Icon] ROUTE MAP` | Header right: `LIVE / HTTPS`
  - Row 1: `SOURCE` | `./my-app` | `git / zip`
  - Row 2: `ENGINE` | `dockerode:3000` | `isolated`
  - Row 3: `TELEMETRY` | `0.4% CPU · 42MB` | `--live`
  - Row 4: `ROUTE` | `my-app.aerohost.tech` | `:443`
  - Footer left: `● service live` | Footer right: `01:18:42`
- **Bug Fix directly below the card:**
  - *Current bug:* `AERO / FIELD NOTETHE TERMINAL IS THE PROGRESS VIEW` (words are touching with zero space).
  - *Fix:* Add proper flex gap / separator → `AERO / FIELD NOTE · THE TERMINAL IS THE PROGRESS VIEW`.

### D. Section 1 — `Commands` (Interactive Command Deck)
- **Why:** Showcase the full CLI workflow including the newly built `list --live` telemetry dashboard.
- **How it should look:** Keep the clean dark terminal card / tabbed command switcher style. Include these exact 6 commands with realistic output:
  1. `aerocloud auth` — GitHub OAuth login (`--force` to refresh session)
  2. `aerocloud link` — Link local project & GitHub branch (`aerocloud.json`)
  3. `aerocloud deploy` — Package workspace, stream live Docker build logs, and output live URL `https://my-app.aerohost.tech`
  4. `aerocloud list --live` — Real-time refreshing ANSI table (`SUBDOMAIN | STATUS | PORT | CPU | MEMORY | URL`) with zero-flicker screen repaint
  5. `aerocloud logs <subdomain> -f` — Stream live container stdout/stderr
  6. `aerocloud stop <subdomain>` / `aerocloud destroy <subdomain>` — Graceful stop or full teardown + port release

### E. Section 2 — `Architecture` (Replaces `Runtime` & `Future`)
- **Why:** AeroCloud's biggest differentiator is its polyglot systems stack (TypeScript + Node + Go). Replacing `Future` with the real shipped architecture proves it is production-engineered.
- **How it should look:** 3 clean editorial cards matching the page's warm cream + subtle border aesthetic:
  1. **TypeScript CLI:** Developer interface with configurable `AEROCLOUD_API_URL` and `AEROCLOUD_BASE_DOMAIN` (seamlessly switches between `localhost` and `*.aerohost.tech`).
  2. **Node Control Plane + Dockerode + SQLite WAL:** Handles GitHub OAuth, zip/git builds, Dockerfile auto-generation, zero-downtime container swap, and automatic crash rollback.
  3. **Go Systems Layer (Proxy + Port Daemon):**
     - **Go Reverse Proxy (`:8080` / `:8081` admin):** Host-header subdomain routing + per-client **Token-Bucket Rate Limiter**.
     - **Go Port Daemon (`/tmp/aerocloud.sock`):** Lock-safe **Bitset** port allocator (`LEASE`, `RELEASE`, `RESERVE_BATCH` DB hydration on restart).

### F. Section 3 — `Docs` (How to Use AeroCloud — User Guide)
- **Why:** Users visiting the site need clear, practical docs on how to install, configure, and use AeroCloud end-to-end.
- **How it should look:** Clean 2-column docs layout (sticky left sidebar nav + readable right content blocks with copyable code snippets & clean ASCII flow diagrams). Include these exact 4 subsections:
  1. **Quickstart (4 Steps):**
     ```bash
     npm install -g aerocloud
     aerocloud auth
     aerocloud link
     aerocloud deploy
     ```
  2. **Command-by-Command Usage & Flow:**
     - `aerocloud auth [--force]` — Opens GitHub OAuth, receives callback on `:3001`, saves local session token.
     - `aerocloud link` — Reads local `git remote`, lets you pick repo/branch, creates `aerocloud.json`.
     - `aerocloud deploy` — Zips code + `.env` → builds Docker image with live streaming logs → leases host port from Go Daemon → starts container (`unless-stopped`) → runs 1.5s health check (auto-rolls back on crash) → registers route on Go Proxy → prints live HTTPS URL.
     - `aerocloud list [--live]` — Snapshots all deployments, or with `--live` polls sequentially every `1.5s` to display live CPU% & RAM without overlapping requests.
     - `aerocloud logs <subdomain> [-f]` — Fetches logs or streams real-time stdout/stderr with `-f`.
     - `aerocloud stop <subdomain>` / `aerocloud destroy <subdomain>` — Stops container, or tears down container + releases port + deletes proxy route.
  3. **Configuration (`aerocloud.json` & Env Vars):**
     - Show `aerocloud.json` fields (`name`, `publish`, `buildCommand`, `repo`, `branch`).
     - Show CLI & Server env vars for switching local ↔ `aerohost.tech`:
       - `AEROCLOUD_API_URL` (`http://localhost:3000` → `https://api.aerohost.tech`)
       - `AEROCLOUD_BASE_DOMAIN` (`localhost` → `aerohost.tech`)
       - `SERVER_PORT` (`3000`), `PROXY_PORT` (`8080`), `PROXY_ADMIN_PORT` (`8081`), `DAEMON_ADDRESS` (`/tmp/aerocloud.sock`)
  4. **Self-Hosting (`dev.sh`):**
     - `./dev.sh` starts Docker, Go Port Daemon, Go Reverse Proxy, and Node Control Plane in one command.
     - `./dev.sh --tunnel` adds live `cloudflared` HTTPS routing on `*.aerohost.tech`.

### G. Footer
- Keep clean minimal footer styling.
- Left: AeroCloud wordmark logo + `Built from scratch in Go & TypeScript.`
- Right links: `GitHub` (`https://github.com/GoluScriptMage/aerocloud`) · `Docs` (`#docs`) · `Portfolio` (`https://golu.dev`)
