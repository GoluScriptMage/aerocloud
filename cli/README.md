# aerocloud

CLI client for **AeroCloud** — a self-hosted distributed PaaS built with Go, TypeScript, and Docker.

## Install

```bash
npm install -g aerocloud
```

## Quickstart

```bash
# Point CLI to your AeroCloud orchestrator (default: http://localhost:3000)
export AEROCLOUD_API_URL=http://localhost:3000

# Authenticate with GitHub
aerocloud auth

# Initialize & deploy current directory
aerocloud init
aerocloud deploy

# Bind a custom domain (with automatic www. alias)
aerocloud custom-domain my-app example.dev

# Inspect deployments & logs
aerocloud list
aerocloud logs my-app
```

## Commands

| Command | Description |
| :--- | :--- |
| `aerocloud init` | Initialize `aerocloud.json` in the current project |
| `aerocloud auth` | Authenticate with GitHub OAuth |
| `aerocloud link` | Link a GitHub repository to AeroCloud |
| `aerocloud deploy` | Package, upload, build, and expose your app |
| `aerocloud list` | List active deployments with port, CPU, memory, and URLs |
| `aerocloud logs <subdomain>` | Stream container stdout/stderr logs |
| `aerocloud custom-domain <app> <domain>` | Attach a custom domain + `www.` alias |
| `aerocloud stop <subdomain>` | Stop a running deployment |
| `aerocloud destroy <subdomain>` | Remove container, route, and deployment record |

Full documentation & self-hosting guide: [github.com/GoluScriptMage/aerocloud](https://github.com/GoluScriptMage/aerocloud)
