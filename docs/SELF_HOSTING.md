# Self-Hosting AeroCloud

Run your own AeroCloud instance on an Ubuntu Linux homelab or macOS dev machine.

## Prerequisites

- **Node.js** `>= 20`
- **Go** `>= 1.22`
- **Docker** (Linux Docker Engine or Docker Desktop)
- *(Optional)* `cloudflared` for public HTTPS custom domains (`*.yourdomain.com` / `golu.dev`)

## 1. Install & Build

```bash
git clone https://github.com/GoluScriptMage/aerocloud.git
cd aerocloud

# Install workspace dependencies
npm install
npm --prefix cli install && npm --prefix cli run build
npm --prefix server install && npm --prefix server run build

# Build Go binaries
cd daemon && go build -o ../aerocloud-daemon . && cd ..
cd proxy  && go build -o ../aerocloud-proxy .  && cd ..
```

## 2. Configure Environment (`server/.env`)

```env
PORT=3000
AEROCLOUD_ENCRYPTION_KEY=<32-byte-hex-key>
GITHUB_CLIENT_ID=<your-oauth-client-id>
GITHUB_CLIENT_SECRET=<your-oauth-client-secret>
```

## 3. Start Services

For local development (starts daemon, proxy, and server together):

```bash
./dev.sh
```

On a production Linux homelab, run `aerocloud-daemon`, `aerocloud-proxy`, `aerocloud-server`, and `cloudflared` as `systemd --user` services (pointing Cloudflare Tunnel ingress to `http://127.0.0.1:8080`).

## 4. Point the CLI & Deploy

```bash
npm install -g aerocloud
export AEROCLOUD_API_URL=http://127.0.0.1:3000

aerocloud auth
aerocloud init
aerocloud deploy
aerocloud custom-domain my-app example.dev
```
