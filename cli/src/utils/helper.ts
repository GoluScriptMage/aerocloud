import { Logger } from "./logger.js";
import { getApiUrl, getAppUrl } from "./urlBuilder.js";

// Print a table of deployments with their status, port, CPU, memory usage, and URL.
export function renderDeploymentTable(deployments: any[]) {

    Logger.header("Active Deployments");
    const headers = ["SUBDOMAIN", "STATUS", "PORT", "CPU", "MEMORY", "URL"];
    const rows = deployments.map((dep: any) => {
        const subdomain = dep.subdomain || "unknown";
        let status = "unknown";
        if (dep.containerStatus && dep.containerStatus !== "Down" && dep.containerStatus !== "N/A") {
            status = dep.containerStatus;
        } else if (dep.status) {
            status = dep.status;
        } else if (dep.containerStatus) {
            status = dep.containerStatus;
        }

        const lowerStatus = status.toLowerCase();
        if (lowerStatus === "running" || lowerStatus === "deployed") {
            status = `● ${status}`;
        } else if (lowerStatus === "crashed" || lowerStatus === "failed" || lowerStatus === "error" || lowerStatus === "down" || lowerStatus === "exited") {
            status = `○ ${status}`;
        } else if (lowerStatus === "stopped" || lowerStatus === "paused" || lowerStatus === "deploying") {
            status = `◐ ${status}`;
        }

        const port = dep.port ? String(dep.port) : "-";
        const memory = dep.memoryUsage && dep.memoryUsage !== "" ? dep.memoryUsage : "N/A";
        const cpu = dep.cpuUsage && dep.cpuUsage !== "" && dep.cpuUsage !== "N/A" ? `${dep.cpuUsage}%` : "N/A";
        const baseUrl = getAppUrl(subdomain);
        const url = dep.customDomain ? `${baseUrl} | https://${dep.customDomain}` : baseUrl;
        return [subdomain, status, port, cpu, memory, url];
    });

    Logger.table(headers, rows);
}

export async function renderDeploymentLiveTelemetry(options: { live: boolean, apiKey?: string }) {
    if (!options.live) {
        return;
    }

    let running = true;
    // Hide the cursor for a cleaner live display
    process.stdout.write("\x1b[?25l");
    process.on("SIGINT", () => {
        running = false;
        // Show the cursor again before exiting
        process.stdout.write("\x1b[?25h\n");
        process.exit(0);
    })

    while (running) {
        try {
            const deployments = await fetch(getApiUrl("/list"), {
                method: "GET",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${options.apiKey || process.env.AERO_TOKEN}`
                }
            });
            if (!deployments.ok) {
                throw new Error(`Failed to fetch deployments: ${deployments.statusText}`);
            }
            const deploymentsData = await deployments.json();
            process.stdout.write("\x1b[2J\x1b[H"); // Clear the console
            Logger.header("Live Deployment Telemetry (Press Ctrl+C to exit)");
            renderDeploymentTable(deploymentsData);
        } catch (err) {
            Logger.error("Error fetching live telemetry data", (err as Error).message);
        } finally {
            await new Promise(resolve => setTimeout(resolve, 1500)); // Refresh every 2 seconds
        }
    }

}