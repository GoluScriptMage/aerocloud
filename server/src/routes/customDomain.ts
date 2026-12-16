import express from "express";
import { promises as dns } from "dns";
import db, { getDeployment } from "../config/db.js";
import { Logger } from "../utils/logger.js";
import { getProxyAdminUrl } from "../utils/urlBuilder.js";

interface DeploymentRow {
    subdomain: string;
    port: number | null;
    customDomain: string | null;
}

function normalizeDomain(raw: string): string {
    return raw.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
}

async function checkDomainDns(domain: string, expectedTarget: string): Promise<boolean> {
    try {
        const cnames = await Promise.race([
            dns.resolveCname(domain),
            new Promise<string[]>((_, rej) => setTimeout(() => rej(new Error("dns timeout")), 2000)),
        ]);
        if (cnames.some((c) => c.toLowerCase().includes(expectedTarget.toLowerCase()))) {
            return true;
        }
    } catch {
        // Apex domains on Cloudflare use CNAME flattening (resolve as A/AAAA records)
        try {
            const addrs = await Promise.race([
                dns.lookup(domain),
                new Promise<never>((_, rej) => setTimeout(() => rej(new Error("dns timeout")), 2000)),
            ]);
            return Boolean(addrs);
        } catch {
            return false;
        }
    }
    return false;
}

export function addCustomDomain(app: express.Express) {
    app.post("/custom-domain", async (req: express.Request, res: express.Response) => {
        const { subdomain, customDomain } = req.body ?? {};
        const userId = (req as any).user?.githubId as string | undefined;

        if (!subdomain || !customDomain || typeof subdomain !== "string" || typeof customDomain !== "string") {
            return res.status(400).json({ error: "Subdomain and custom domain are required." });
        }

        const cleanSub = subdomain.trim().toLowerCase();
        const cleanDomain = normalizeDomain(customDomain);
        if (!cleanDomain || !cleanDomain.includes(".")) {
            return res.status(400).json({ error: "Invalid custom domain format (e.g. golu.dev)." });
        }

        Logger.info(`Adding custom domain ${cleanDomain} for subdomain ${cleanSub}`);

        try {
            const deployment = getDeployment(cleanSub, userId) as DeploymentRow | undefined;
            if (!deployment) {
                return res.status(404).json({ error: "Deployment not found for the given subdomain." });
            }
            if (!deployment.port) {
                return res.status(400).json({ error: "Deployment has no active port. Deploy or start it first." });
            }

            // Remove stale route from proxy RAM if replacing an existing custom domain
            if (deployment.customDomain && deployment.customDomain !== cleanDomain) {
                try {
                    const delRes = await fetch(getProxyAdminUrl(`/routes/${encodeURIComponent(deployment.customDomain)}`), {
                        method: "DELETE",
                    });
                    if (!delRes.ok && delRes.status !== 404) {
                        return res.status(502).json({ error: "Failed to remove old domain from proxy." });
                    }
                } catch (err) {
                    Logger.error(`Proxy unreachable while removing old domain: ${err}`);
                    return res.status(502).json({ error: "Proxy unreachable while removing old domain." });
                }
            }

            // Register new custom domain route in Go proxy before/with DB update
            try {
                const postRes = await fetch(getProxyAdminUrl("/routes"), {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ customDomain: cleanDomain, port: deployment.port }),
                });
                if (!postRes.ok) {
                    const body = await postRes.text();
                    return res.status(502).json({ error: `Proxy rejected custom domain route: ${body}` });
                }
            } catch (err) {
                Logger.error(`Failed to update proxy server with custom domain: ${err}`);
                return res.status(502).json({ error: "Proxy unreachable while adding custom domain." });
            }

            // Persist customDomain in SQLite (catch UNIQUE constraint if claimed by another app)
            try {
                db.prepare("UPDATE deployments SET customDomain = ? WHERE subdomain = ? AND (userId = ? OR ? IS NULL)")
                    .run(cleanDomain, cleanSub, userId ?? null, userId ?? null);
            } catch (err: any) {
                if (String(err?.message || "").includes("UNIQUE")) {
                    return res.status(409).json({ error: `Domain '${cleanDomain}' is already bound to another deployment.` });
                }
                throw err;
            }

            const cnameTarget = process.env.CLOUDFLARE_TUNNEL_CNAME || "<TUNNEL_ID>.cfargotunnel.com";
            const dnsVerified = await checkDomainDns(cleanDomain, cnameTarget);

            return res.status(200).json({
                message: "Custom domain added successfully.",
                subdomain: cleanSub,
                customDomain: cleanDomain,
                port: deployment.port,
                cnameTarget,
                dnsVerified,
            });
        } catch (error) {
            Logger.error(`Error adding custom domain: ${error}`);
            return res.status(500).json({ error: "Internal server error." });
        }
    });
}
