## Level - 1 (Basic level MVP)

Day 1 - created archiever and setup project and fixes esm and type errors
Day 2 - finsihed mvp of aero deploy , Now can see the static website deployed on /deploy route
Day 3 - added list route to get deployed subdomains and their deployedAt timing and show in formatted way & fixed git config for bug 
Day 4 - added destroy route to delete a deployed project
Day 5 - Implemented configHelper where added runBuildCmd, read or create config file on command init added custom subdomain name and fixes some issues

## Level - 2 (DB Schema & refractored )

Day - 6 Today was really hard at end took lot of time to fix and found the bug but it got solved after i reset head and reopened vs code
Day - 7 I guess i did some refractoring and did some testing for the git alias cmd git ship (it do merge current with main and delete divergion branch)
Day 8 - Implemented the docker image build for backend and nextjs project & also created auto docker file insertion today is really fun day after seeing those success 
Day 9 - Implemted http-proxy to get the route of deployed container

## Level - 3 (Real time observaility)

Day 10 - implemented real time build logs logging in client terminal using node readline & client.event 
Day 11 - Implemented the list route to show deployment details, plus stop and destroy routes.
Day 12 - Implemented logs for crashed or running contianer & added env keys injecting while building contianer

## Level - 4 (Adding Github auth)

Day 13 - Implemented authenaction route for git auth right from the temrinal
Day 14 - Fixes bug & soldify the authencation, rollback and checked every routes and fixes their fetch and db queries
Day 15 - Implemented Rate limiting and Block user guard to block ips, and users
Day 16 - Implemented security functions like Zip bomb, slip And XOR Attack and sanitization
Day 17 & 18
    - Implemented many things as follows 
    - Link features
    - Webhook route
    - Modified env vars logic
    - github repo pull 
    - Still many things that are not working correctly 

## Level 4.5 - Sprint to fix things
Day 19 - Testing and fixing the link problem 
Also completed the link & webhook push 
Day 20 - Finsihed the 4.5 & implemented CPU usage and other stuff 

## Level 5- Production Grade features sprint 

Day 21 - Started the daeomon server half finsihed 
Day 22 - Finsihed the daeomon server just connecting is left
Day 23 - Tested & fixed the env vars injection
Day 24 - Fixed the port release problem
Day 25 - Implemented the docker network mode and also added the network mode check in the server start
Day 26 - Implemented the proxy server and also added the proxy check in the server start
Day 27 - Implemented the delete routeMappning for rollabck container and also added proxy route mapping for git link container
Day 28 - Implemented build failure rollback & system preflight check
Day 29 - Add dev.sh orchestrator and updated README with go daemon proxy and others
Day 30 - Implement Reserve Port hydration on server boot and docker ping guard
Day 31 - Add Per IP token bucket list & Rate Limiter
Day 32 - add `aerocloud list --live` command for live container telemetry
Day 33 - Removed hardcoded server url & ports and addded dynamic port builder in cli & server

## Level - 4 Complete (Go Data Plane, Custom Domains & Homelab Launch)

- **Go Micro-Daemon (`daemon/`):** O(1) `[1000]uint64` bitset port allocator over `/tmp/aerocloud.sock`.
- **Go L7 Reverse Proxy (`proxy/`):** In-memory `sync.RWMutex` route table (`1ms` p50), host-based custom domain routing, and automatic `www.` alias.
- **Security & Secrets:** AES-256-GCM AEAD env-var encryption at rest, constant-time auth, DNS verification before custom domain bind.
- **Homelab Production Launch:** Deployed live on Ubuntu Linux behind Cloudflare Tunnel serving **`https://golu.dev`** and **`https://opn-golu.aerohost.tech`**.
- **CLI Packaging:** Cleaned up `cli/` for npm publish (`npm i -g aerocloud`).
