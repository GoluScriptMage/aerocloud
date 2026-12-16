# AeroCloud Documentation

Deploy containerized web apps and APIs straight from your terminal to a live HTTPS URL in seconds.

---

## 1. Installation

Install the AeroCloud CLI globally using npm (requires **Node.js 18+**):

```bash
npm install -g aerocloud
```

Verify installation:

```bash
aerocloud --help
```

---

## 2. Quickstart (Deploy in 60 Seconds)

Run these four commands inside your project directory:

```bash
# 1. Sign in with GitHub
aerocloud auth

# 2. Link your repository and generate aerocloud.json
aerocloud link

# 3. Build and deploy your app
aerocloud deploy

# 4. Monitor live CPU, memory, and status in real time
aerocloud list --live
```

Once `aerocloud deploy` completes, your app is live at:

```text
https://<your-subdomain>.aerohost.tech
```

*(When running against a local AeroCloud instance, your app is served at `http://<your-subdomain>.localhost:8080`.)*

---

## 3. CLI Command Reference

### `aerocloud auth`
Authenticates your CLI session via GitHub OAuth and caches your credentials locally for 8 hours.

```bash
aerocloud auth [options]
```

| Option | Description |
|---|---|
| `-f, --force` | Bypass the cached session and re-authenticate with GitHub |

**What happens:**
1. Opens your default browser to authorize AeroCloud with GitHub.
2. Stores your session token locally upon confirmation.
3. Subsequent CLI commands authenticate automatically.

---

### `aerocloud link`
Links your current directory to a GitHub repository and initializes an `aerocloud.json` configuration file.

```bash
aerocloud link
```

**What happens:**
1. Automatically detects your local `git` remote if present.
2. Prompts you to confirm the project name, repository, and target branch.
3. Generates `aerocloud.json` in your project root and registers the project link.

---

### `aerocloud deploy`
Packages your project, builds a container image with live streaming logs, performs a startup health check, and routes public traffic to your app.

```bash
aerocloud deploy
```

**What happens:**
1. Reads `aerocloud.json` and your local `.env` (if present).
2. Runs any configured `buildCommand` before packaging.
3. Uploads your project and streams real-time container build logs to your terminal.
4. Verifies your app starts cleanly (automatically rolling back to the previous healthy version if the new container crashes on boot).
5. Switches traffic with zero downtime and prints your live URL.

> **App Port Requirement:** Ensure your application listens on port **`3000`** (or reads `process.env.PORT`).

---

### `aerocloud list`
Displays all of your deployments along with status, CPU usage, memory consumption, and live URLs.

```bash
aerocloud list [options]
```

| Option | Description |
|---|---|
| `-l, --live` | Stream a live-updating telemetry dashboard in your terminal |

**Example output (`aerocloud list --live`):**

```text
SUBDOMAIN    STATUS      PORT    CPU     MEMORY    URL
my-api       ● running   49152   0.42%   42.10MB   https://my-api.aerohost.tech
portfolio    ● running   49153   0.10%   18.50MB   https://portfolio.aerohost.tech
```

Press **`Ctrl+C`** at any time to exit live telemetry mode cleanly.

---

### `aerocloud logs <subdomain>`
Inspects stdout and stderr logs for a deployed application.

```bash
aerocloud logs <subdomain> [options]
```

| Option | Description |
|---|---|
| `-f, --follow` | Stream live logs in real time until `Ctrl+C` |

**Examples:**

```bash
# Print recent logs
aerocloud logs my-api

# Stream live logs
aerocloud logs my-api -f
```

---

### `aerocloud stop <subdomain>`
Gracefully stops a running deployment without deleting your project configuration or deployment record.

```bash
aerocloud stop my-api
```

---

### `aerocloud destroy <subdomain>`
Permanently tears down a deployment, removes its container, unregisters its subdomain route, and deletes the deployment record.

```bash
aerocloud destroy my-api
```

---

## 4. Project Configuration (`aerocloud.json`)

Generated automatically by `aerocloud link`, this file lives in your project root:

```json
{
  "name": "my-api",
  "publish": ".",
  "buildCommand": "npm run build",
  "repo": "username/my-api",
  "branch": "main"
}
```

| Field | Description |
|---|---|
| `name` | App identifier and subdomain (`lowercase`, numbers, and hyphens `-` only) |
| `publish` | Directory to package and deploy (default `.`) |
| `buildCommand` | Optional shell command executed before packaging |
| `repo` | Linked GitHub repository (`owner/repo`) |
| `branch` | Target Git branch (`main` by default) |

### Application Environment Variables (`.env`)
Place a `.env` file in your project root to pass environment variables securely into your deployed container at runtime.

---

## 5. CLI Endpoint Configuration (Local vs Cloud)

By default, the CLI targets a local AeroCloud instance (`http://localhost:3000`). To point the CLI at a hosted or custom AeroCloud domain, export:

```bash
export AEROCLOUD_API_URL="https://api.aerohost.tech"
export AEROCLOUD_BASE_DOMAIN="aerohost.tech"
```

---

## 6. Troubleshooting

| Issue | Fix |
|---|---|
| `Authentication required` | Run `aerocloud auth` (or `aerocloud auth --force` if your session expired). |
| `Invalid subdomain` | Use only lowercase letters (`a-z`), numbers (`0-9`), and hyphens (`-`). |
| Deployment crashes on boot | Run `aerocloud logs <subdomain>` and verify your app listens on port `3000` (`process.env.PORT`). |
| Browser does not open on `auth` | Copy and open the fallback URL printed in your terminal manually. |
