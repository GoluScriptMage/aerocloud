import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";
import * as tar from "tar";
import { Readable, Transform } from "node:stream";
import docker from "../config/docker.js";
import { ensureDockerFile } from "./createDockerfile.js";
import { findAvailablePort } from "./goPortFinder.js";
import { getSubDomain, saveDeployment, updateDeployment } from "../config/db.js";
import { Logger } from "./logger.js";
import { sanitizeSubDomain } from "./security.js";
import { rollbackDeployment } from "../routes/deploy.js";
import { leasePort, releasePort } from "./daemonClient.js";
import { getAppUrl, getProxyAdminUrl } from "./urlBuilder.js";

export interface DeployFromGitOptions {
    subDomain: string;
    repoFullName: string;
    branch: string;
    decryptedToken: string;
    userId: string;
    envVars?: string;
}

export async function deployFromGitTarball(
    options: DeployFromGitOptions
): Promise<{ port: number; url: string; containerId: string }> {
    const { subDomain, repoFullName, branch, decryptedToken, userId, envVars } = options;

    // 1. Sanitize the subdomain
    sanitizeSubDomain(subDomain);

    const targetDir = path.join(process.cwd(), "deployments", subDomain);
    if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
    }

    Logger.info(`[DeployEngine] Fetching tarball for ${repoFullName} at branch ${branch}...`);

    // 2. Fetch tarball stream from GitHub API
    const ghRes = await fetch(`https://api.github.com/repos/${repoFullName}/tarball/${branch}`, {
        method: "GET",
        headers: {
            Authorization: `Bearer ${decryptedToken}`,
            "User-Agent": "AeroCloud-Server",
            Accept: "application/vnd.github.v3+json"
        }
    });

    if (!ghRes.ok || !ghRes.body) {
        throw new Error(`Failed to fetch tarball from GitHub: ${ghRes.status} ${ghRes.statusText}`);
    }

    // 2.1 Security function to ensure tarball extraction under 50MB
    let totalBytes = 0;
    const maxTarballBytes = 50 * 1024 * 1024; // 50MB

    // Smart meter to monitor the size of the tarball being extracted
    const sizeGuard = new Transform({
        transform(chunk, encoding, callback) {
            totalBytes += chunk.length;
            if (totalBytes > maxTarballBytes) {
                callback(new Error("Tarball exceeds maximum allowed size of 50MB"));
                return;
            }
            callback(null, chunk);
        }
    })

    // 3. Extract tarball stream to target directory (strip outer GitHub root folder)
    const nodeStream = Readable.fromWeb(ghRes.body as any);
    await new Promise<void>((resolve, reject) => {
        nodeStream
            .pipe(sizeGuard) // check the bytes size in real time
            .pipe(tar.extract({ cwd: targetDir, strip: 1 }))
            .on("finish", () => resolve())
            .on("error", (err) => reject(err));
    });

    Logger.success(`[DeployEngine] Extracted source files to ${targetDir}`);

    // 4. Ensure Dockerfile exists (auto-detect Node/Go/Python/Static)
    ensureDockerFile(targetDir);

    const tarStream = tar.c(
        {
            gzip: false,
            cwd: targetDir,
            filter: (filePath) => !filePath.includes("node_modules") && !filePath.includes(".git")
        },
        ["."]
    ) as unknown as NodeJS.ReadableStream;

    const imageName = `aerocloud/${subDomain}:latest`;

    // 5. Pre-allocate an available port for zero-downtime swap
    const dockerPort = await leasePort();
    const existing = getSubDomain(subDomain);
    if (!existing) {
        saveDeployment(subDomain, dockerPort, "deploying", envVars || "{}", userId);
    } else {
        updateDeployment(subDomain, "deploying", "", dockerPort, envVars || "{}", userId);
    }

    // 6. Build Docker Image
    Logger.info(`[DeployEngine] Building Docker image ${imageName}...`);
    const buildStream = await docker.buildImage(tarStream, { t: imageName });

    await new Promise<void>((resolve, reject) => {
        docker.modem.followProgress(
            buildStream,
            (err, res) => {
                if (err) return reject(err);
                resolve();
            },
            (event) => {
                if (event.stream) {
                    process.stdout.write(event.stream);
                }
            }
        );
    });

    Logger.success(`[DeployEngine] Docker image ${imageName} built successfully`);

    // 7. Parse EnvVars for container
    const parsedEnv = envVars ? JSON.parse(envVars) : {};
    const envArray = Object.entries(parsedEnv).map(([k, v]) => `${k}=${v}`);

    try {
        // 8. Create and Start the New Container with cgroups limits
        const containerName = `${subDomain}-${crypto.randomBytes(3).toString('hex')}`;
        const container = await docker.createContainer({
            Image: imageName,
            name: containerName,
            Env: envArray,
            ExposedPorts: { "3000/tcp": {}, "8080/tcp": {} },
            HostConfig: {
                Memory: 512 * 1024 * 1024, // 512MB RAM
                MemorySwap: 1024 * 1024 * 1024, // 1GB Swap + Memory
                NanoCpus: 1 * 1e9, // 1 CPU Core
                PortBindings: {
                    "3000/tcp": [{ HostPort: dockerPort.toString() }],
                },
                RestartPolicy: {
                    Name: "unless-stopped"
                },

                // New Sovereign Sandboxing
                NetworkMode: "aerocloud-net", // Dedicated Network mode
                ReadonlyRootfs: true, // Read-only root filesystem
                Tmpfs: {
                    "/tmp": "rw,noexec,nosuid,size=64m" // Temporary file system (tmpfs)
                }
            }
        });

        await container.start();

        // 8.1 Register the route with the proxy server
        try {
            const response = await fetch(getProxyAdminUrl(`/routes`), {
                'method': 'POST',
                'headers': {
                    'Content-Type': 'application/json'
                },
                'body': JSON.stringify({
                    subDomain: subDomain,
                    port: dockerPort
                })
            })
            if (!response.ok) {
                throw new Error(`Proxy server responded with status ${response.status}`);
            }
        } catch (err) {
            Logger.error(`[DeployEngine] Failed to register route with proxy: ${(err as Error).message}`);
            throw new Error(`Failed to register route with proxy: ${(err as Error).message}`);
        }

        Logger.success(`[DeployEngine] Container started successfully for ${subDomain} on port ${dockerPort}`);

        /**
         * Impotant Fallback: If container fails to start, we must rollback the deployment and clean up the target directory to prevent broken deployments.
         */

        // Wait 
        await new Promise((resolve, reject) => setTimeout(resolve, 1500));
        const inspectData = await container.inspect();
        if (!inspectData.State.Running) {
            // 📜 Fetch exact crash reason from inside Docker container:  
            let crashOutput = "";
            try {
                const rawLogs = await container.logs({
                    stdout: true,
                    stderr: true, tail: 20
                });
                crashOutput = rawLogs.toString("utf-8");
            } catch { }

            Logger.error(`[DeployEngine] Crash reason inside container:\n${crashOutput}`);

            Logger.error(`[DeployEngine] Container failed to start for ${subDomain}. Rolling back deployment.`);
            rollbackDeployment(targetDir, subDomain, userId);

            await releasePort(dockerPort);
            throw new Error(`Container crashed on boot:\n${crashOutput}`);
        }

        // 9. Update SQLite deployment record
        updateDeployment(subDomain, "deployed", container.id, dockerPort, envVars || "{}", userId);

        // 10. Clean up old container (Zero-Downtime Swap)
        if (existing && (existing as any).containerId) {
            const oldId = (existing as any).containerId;
            try {
                const oldCont = docker.getContainer(oldId);
                await oldCont.stop({ t: 2 });
                await oldCont.remove({ force: true });
                Logger.info(`[DeployEngine] Successfully cleaned up old container ${oldId.substring(0, 12)}`);
            } catch (err) {
                Logger.warn(`[DeployEngine] Could not remove old container: ${(err as Error).message}`);
            }
        }

        return {
            port: dockerPort,
            url: getAppUrl(subDomain),
            containerId: container.id
        };
    } catch (containerErr) {
        Logger.error(`[DeployEngine] Container startup failed: ${(containerErr as Error).message}`);
        await releasePort(dockerPort);

        rollbackDeployment(targetDir, subDomain, userId);
        throw containerErr;
    }
}