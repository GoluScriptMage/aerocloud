#!/usr/bin/env node

import { Command } from "commander";
import { Logger, parseServerError } from "./utils/logger.js";
import { createArchive } from "./utils/archieve.js";
import fs from "node:fs";
import chalk from "chalk";
import { initConfigFile, readConfigFile, sanitizeSubDomain, writeConfigFile } from "./utils/configHelper.js";
import readline from "node:readline";
import { Readable } from "node:stream";
import http from "node:http";
import { exec } from "node:child_process";
import { getToken, saveToken } from "./utils/authHelper.js";
import { linkHelper } from "./utils/linkHelper.js";
import { checkEnvFileExists, readEnvFile } from "./utils/envHelper.js";
import { renderDeploymentTable, renderDeploymentLiveTelemetry } from "./utils/helper.js";
import { AUTH_CALLBACK_PORT, getApiUrl, getAppUrl } from "./utils/urlBuilder.js";

const program = new Command();

program
    .name("aerocloud")
    .description("AeroCloud CLI - Deploy and manage cloud containers")
    .version("1.0.0");

// 1. init command
program
    .command("init")
    .description("Initialize the aerocloud configuration file")
    .action(() => {
        Logger.header("AeroCloud Init");
        initConfigFile();
    });

// 2. deploy command
program
    .command("deploy")
    .description("Deploy your application to aerocloud")
    .action(async () => {
        Logger.header("Deploying to AeroCloud");

        const auth = getToken(false);
        const apiKey = auth?.apiKey;
        if (!apiKey) {
            Logger.error("Authentication required. Please run 'aerocloud auth' to authenticate.");
            process.exit(1);
        }

        initConfigFile(true); // Silent initialization if file already exists

        // 1. Create archive and measure timing
        const archiveTimer = Logger.timer();
        Logger.step("Packaging application source...");
        let outputDirPath: string;
        try {
            outputDirPath = await createArchive();
        } catch (err) {
            Logger.error("Failed to package source archive", (err as Error).message);
            process.exit(1);
        }
        Logger.step("Source archive packaged", archiveTimer());

        let customFileName: string = readConfigFile('name');
        if (!customFileName || customFileName.trim() === '') {
            customFileName = `app-${Math.random().toString(36).substring(2, 8)}`;
        }

        try {
            sanitizeSubDomain(customFileName);
        } catch (err) {
            Logger.error((err as Error).message);
            try {
                if (fs.existsSync(outputDirPath)) fs.unlinkSync(outputDirPath);
            } catch { }
            process.exit(1);
        }

        // Update the config file with the sanitized subdomain
        writeConfigFile({ ...readConfigFile(), name: customFileName });

        // 2. Read output file buffer
        const outputFileBuffer = fs.readFileSync(outputDirPath);
        const fileBlob = new Blob([outputFileBuffer], { type: "application/zip" });

        // 3. Environment variables
        const { exists, path: envFilePath } = checkEnvFileExists();
        Logger.info(`Checking for .env file at ${envFilePath}: ${exists ? "Found" : "Not Found"}`);
        if (!exists) {
            Logger.warn("No .env file found. Proceeding without environment variables.");
        } else {
            Logger.step("Loaded environment variables from .env");
        }

        const envData = readEnvFile(envFilePath);
        Logger.info(`Environment variables to be sent: ${envData ? envData : "No env vars provided"}`);

        // 4. Create FormData
        const formData = new FormData();
        if (envData && envData.trim() !== '') {
            formData.append('envVars', envData);
            Logger.info(`Appended env vars to FormData: ${envData}`);
        }
        formData.append('file', fileBlob, 'test.zip');
        formData.append('name', customFileName);

        // Clean up temporary local archive zip
        try {
            if (fs.existsSync(outputDirPath)) {
                fs.unlinkSync(outputDirPath);
            }
        } catch { }

        const deployTimer = Logger.timer();
        Logger.step(`Sending deployment request for '${customFileName}'...`);

        // 5. Send POST request
        let response: Response;
        try {
            response = await fetch(getApiUrl("/deploy"), {
                method: 'POST',
                body: formData,
                headers: {
                    authorization: `Bearer ${apiKey}`
                }
            });
        } catch (err) {
            Logger.error("Could not reach AeroCloud server", (err as Error).message);
            process.exit(1);
        }

        if (!response.ok) {
            const errorMsg = await parseServerError(response);
            Logger.error("Deployment failed", errorMsg);
            process.exit(1);
        }

        if (!response.body) {
            Logger.error("No response stream received from server.");
            process.exit(1);
        }

        // Convert Web ReadableStream to Node.js Readable stream
        const nodeStream = Readable.fromWeb(response.body as any);
        const rl = readline.createInterface({ input: nodeStream });

        let deploymentSucceeded = false;
        let deploymentFailed = false;
        let failureMessage = "";

        for await (const line of rl) {
            if (!line.trim()) continue;
            try {
                const parsedLine = JSON.parse(line);

                if (parsedLine.type === "docker_build_output") {
                    process.stdout.write(parsedLine.message);
                } else if (parsedLine.type === "step") {
                    Logger.step(parsedLine.message);
                } else if (parsedLine.type === "result") {
                    if (parsedLine.status === "success") {
                        const elapsed = deployTimer();
                        deploymentSucceeded = true;
                        Logger.success(`Deployment successful! [subdomain: ${parsedLine.subDomain}]`, elapsed);
                        console.log(`\n  ${chalk.cyan("🌐 Live URL:")} ${chalk.underline.bold(getAppUrl(parsedLine.subDomain))}\n`);
                    } else {
                        deploymentFailed = true;
                        failureMessage = parsedLine.message || parsedLine.error || "Deployment failed";
                        Logger.error("Deployment failed", failureMessage);
                    }
                } else if (parsedLine.error) {
                    deploymentFailed = true;
                    failureMessage = parsedLine.error;
                    Logger.error("Deployment failed", failureMessage);
                }
            } catch {
                // If stream emitted raw non-JSON text
                process.stdout.write(line + "\n");
            }
        }

        if (deploymentFailed) {
            process.exit(1);
        }

        if (!deploymentSucceeded) {
            Logger.error("Deployment ended unexpectedly without a final success status.");
            process.exit(1);
        }
    });

// 3. list command
program
    .command("list")
    .option("-l, --live", "Show live Container telemetry data (CPU, Memory, Port)")
    .description("List all deployments")
    .action(async (options: { live: boolean }) => {
        const auth = getToken(false);
        const apiKey = auth?.apiKey;
        if (!apiKey) {
            Logger.error("Authentication required. Please run 'aerocloud auth' to authenticate.");
            process.exit(1);
        }

        if (options.live) {
            await renderDeploymentLiveTelemetry({ live: true, apiKey: apiKey });
            return;
        } else {
            Logger.step("Fetching deployments list from AeroCloud...");
        }

        let response: Response;
        try {
            response = await fetch(getApiUrl("/list"), {
                method: "GET",
                headers: {
                    'Authorization': `Bearer ${apiKey}`
                }
            });
        } catch (err) {
            Logger.error("Could not reach AeroCloud server", (err as Error).message);
            process.exit(1);
        }

        if (!response.ok) {
            const errorMsg = await parseServerError(response);
            Logger.error("Failed to fetch deployments list", errorMsg);
            process.exit(1);
        }

        let deployments: any[];
        try {
            deployments = await response.json();
        } catch {
            Logger.error("Invalid response format received from server.");
            process.exit(1);
        }

        if (!Array.isArray(deployments) || deployments.length === 0) {
            Logger.step("No deployments found.");
            return;
        }

        // Print the deployments table
        renderDeploymentTable(deployments);
    });

// 4. stop command
program
    .command("stop <subdomain>")
    .description("Stop a deployment by subdomain")
    .action(async (subdomain: string) => {
        const auth = getToken(false);
        const apiKey = auth?.apiKey;
        if (!apiKey) {
            Logger.error("Authentication required. Please run 'aerocloud auth' to authenticate.");
            process.exit(1);
        }

        if (!subdomain || !subdomain.trim()) {
            Logger.error("Subdomain is required.");
            process.exit(1);
        }

        Logger.step(`Stopping deployment '${subdomain}'...`);

        let response: Response;
        try {
            response = await fetch(getApiUrl(`/stop/${subdomain}`), {
                method: "GET",
                headers: {
                    'Authorization': `Bearer ${apiKey}`
                }
            });
        } catch (err) {
            Logger.error(`Failed to reach server to stop '${subdomain}'`, (err as Error).message);
            process.exit(1);
        }

        if (!response.ok) {
            const errorMsg = await parseServerError(response);
            Logger.error(`Failed to stop deployment '${subdomain}'`, errorMsg);
            process.exit(1);
        }

        const data = await response.json().catch(() => ({}));
        if (data.error) {
            Logger.error(`Failed to stop deployment '${subdomain}'`, data.error);
            process.exit(1);
        }
        Logger.success(data.message || `Deployment '${subdomain}' stopped successfully.`);
    });

// 5. destroy command
program
    .command("destroy <subdomain>")
    .description("Destroy a deployment by subdomain")
    .action(async (subdomain: string) => {
        const auth = getToken(false);
        const apiKey = auth?.apiKey;
        if (!apiKey) {
            Logger.error("Authentication required. Please run 'aerocloud auth' to authenticate.");
            process.exit(1);
        }

        if (!subdomain || !subdomain.trim()) {
            Logger.error("Subdomain is required.");
            process.exit(1);
        }

        Logger.step(`Destroying deployment '${subdomain}'...`);

        let response: Response;
        try {
            response = await fetch(getApiUrl(`/destroy/${subdomain}`), {
                method: "GET",
                headers: {
                    'Authorization': `Bearer ${apiKey}`
                }
            });
        } catch (err) {
            Logger.error(`Failed to reach server to destroy '${subdomain}'`, (err as Error).message);
            process.exit(1);
        }

        if (!response.ok) {
            const errorMsg = await parseServerError(response);
            Logger.error(`Failed to destroy deployment '${subdomain}'`, errorMsg);
            process.exit(1);
        }

        const data = await response.json().catch(() => ({}));
        if (data.error) {
            Logger.error(`Failed to destroy deployment '${subdomain}'`, data.error);
            process.exit(1);
        }
        Logger.success(data.message || `Deployment '${subdomain}' destroyed successfully.`);
    });

// 6. logs command
program
    .command("logs <subdomain>")
    .option("-f, --follow", "Follow logs in real-time if the container is running")
    .description("Fetch logs for a deployment by subdomain")
    .action(async (subdomain: string, options) => {
        const auth = getToken(false);
        const apiKey = auth?.apiKey;
        if (!apiKey) {
            Logger.error("Authentication required. Please run 'aerocloud auth' to authenticate.");
            process.exit(1);
        }

        if (!subdomain || !subdomain.trim()) {
            Logger.error("Subdomain is required.");
            process.exit(1);
        }

        if (!options.follow) {
            Logger.step(`Fetching logs for deployment '${subdomain}'...`);
            let response: Response;
            try {
                response = await fetch(getApiUrl(`/deployments/${subdomain}/logs`), {
                    method: "GET",
                    headers: {
                        "Authorization": `Bearer ${apiKey}`
                    }
                });
            } catch (err) {
                Logger.error(`Could not reach server to fetch logs for '${subdomain}'`, (err as Error).message);
                process.exit(1);
            }

            if (!response.ok) {
                const errorMsg = await parseServerError(response);
                Logger.error(`Failed to fetch logs for '${subdomain}'`, errorMsg);
                process.exit(1);
            }

            const data = await response.json().catch(() => ({ logs: "" }));
            const logContent = typeof data === "string" ? data : (data.logs || data.message || "");
            const logArray = logContent.split('\n').filter((line: string) => line.trim() !== '');

            if (logArray.length === 0) {
                Logger.step(`No logs available for '${subdomain}'.`);
                return;
            }

            Logger.header(`Logs: ${subdomain}`);
            logArray.forEach((log: string) => console.log(`  ${chalk.dim("│")} ${log}`));
            return;
        }

        // Follow mode
        Logger.step(`Connecting to live log stream for '${subdomain}'...`);
        let response: Response;
        try {
            response = await fetch(getApiUrl(`/deployments/${subdomain}/logs?follow=true`), {
                method: "GET",
                headers: {
                    "Authorization": `Bearer ${apiKey}`
                }
            });
        } catch (err) {
            Logger.error(`Could not reach server to stream logs for '${subdomain}'`, (err as Error).message);
            process.exit(1);
        }

        if (!response.ok) {
            const errorMsg = await parseServerError(response);
            Logger.error(`Failed to stream logs for '${subdomain}'`, errorMsg);
            process.exit(1);
        }

        if (!response.body) {
            Logger.error("No response stream received from server.");
            process.exit(1);
        }

        Logger.header(`Live Logs: ${subdomain} (Press Ctrl+C to exit)`);
        const nodeStream = Readable.fromWeb(response.body as any);
        const rl = readline.createInterface({ input: nodeStream });

        for await (const line of rl) {
            if (!line.trim()) continue;
            console.log(`  ${chalk.dim("│")} ${line}`);
        }
    });

// 7. auth command
program
    .command("auth")
    .option("-f, --force", "Force re-authentication with GitHub")
    .description("Authenticate with GitHub")
    .action(async (options: { force?: boolean }) => {
        Logger.header("AeroCloud GitHub Authentication");

        const existingToken = getToken(false);
        const authTimestamp = existingToken?.authenticatedAt || existingToken?.authenciatedAt || 0;
        const hoursSinceAuth = (Date.now() - authTimestamp) / (1000 * 60 * 60);

        if (!options.force && existingToken?.apiKey && hoursSinceAuth < 8) {
            Logger.success("Already authenticated with GitHub.");
            if (existingToken.username) {
                Logger.step(`Logged in as: ${chalk.bold(existingToken.username)}`);
            }
            Logger.step(`Run ${chalk.cyan("aerocloud auth --force")} to re-authenticate.`);
            return;
        }

        const server = http.createServer((req, res) => {
            const url = new URL(req.url || "", `http://${req.headers.host}`);

            if (req.url?.startsWith("/callback")) {
                const token = url.searchParams.get("token");
                const apiKey = url.searchParams.get("apiKey") || null;
                const username = url.searchParams.get("username") || null;

                if (token && apiKey) {
                    const authenticatedAt = Date.now();
                    saveToken(token, username || undefined, apiKey, authenticatedAt);
                    res.writeHead(200, { "Content-Type": "text/html" });
                    res.end("<h1>Authentication successful! You can close this window.</h1>");
                    Logger.success("Authentication successful! Session credentials saved.");

                    server.close();
                    process.exit(0);
                } else {
                    res.writeHead(400, { "Content-Type": "text/html" });
                    res.end("<h1>Authentication failed: missing credentials</h1>");
                    Logger.error("Authentication failed: invalid callback parameters.");
                    server.close();
                    process.exit(1);
                }
            }
        });

        server.on("error", (err: any) => {
            Logger.error("Failed to start local auth callback server", err.message);
            process.exit(1);
        });

        server.listen(AUTH_CALLBACK_PORT, () => {
            const authUrl = getApiUrl(`/auth/github?port=${AUTH_CALLBACK_PORT}`);
            Logger.step("Opening browser for GitHub authentication...");
            exec(`open ${authUrl}`, (err) => {
                if (err) {
                    Logger.warn(`Could not open browser automatically. Please visit: ${authUrl}`);
                }
            });
            Logger.step(`Waiting for authentication callback on port ${AUTH_CALLBACK_PORT}...`);
        });
    });

// 8. link command
program
    .command("link")
    .description("Link your GitHub repository to aerocloud")
    .action(async () => {
        const auth = getToken(false);
        if (!auth?.apiKey) {
            Logger.error("Authentication required. Please run 'aerocloud auth' to authenticate.");
            process.exit(1);
        }
        await linkHelper();
    });

// 9. Custom Domain add command

program
    .command("custom-domain <app> <customDomain>")
    .description("Add a custom domain to your existing deployment")
    .action(async (app: string, customDomain: string) => {
        // Get the auth
        const auth = getToken(false);
        if (!auth?.apiKey) {
            Logger.error("Authentication required. Please run 'aerocloud auth' to authenticate.");
            process.exit(1);
        }

        // Validate inputs
        if (!app || !app.trim()) {
            Logger.error("App subdomain is required.");
            process.exit(1);
        }
        if (!customDomain || !customDomain.trim()) {
            Logger.error("Custom domain is required.");
            process.exit(1);
        }

        Logger.step(`Adding custom domain '${customDomain}' to deployment '${app}'...`);

        let response: Response;
        try {
            response = await fetch(getApiUrl(`/custom-domain`), {
                method: "POST",
                headers: {
                    'Authorization': `Bearer ${auth.apiKey}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ subdomain: app, customDomain })
            });
        } catch (err) {
            Logger.error(`Could not reach server to add custom domain '${customDomain}'`, (err as Error).message);
            process.exit(1);
        }

        if (!response.ok) {
            const errorMsg = await parseServerError(response);
            Logger.error(`Failed to add custom domain '${customDomain}'`, errorMsg);
            process.exit(1);
        }

        const data = await response.json().catch(() => ({}));
        if (data.error) {
            Logger.error(`Failed to add custom domain '${customDomain}'`, data.error);
            process.exit(1);
        }
        Logger.success(data.message || `Custom domain '${customDomain}' added successfully to deployment '${app}'.`);
        if (data.dnsVerified) {
            Logger.info(`DNS verified: '${data.customDomain || customDomain}' is resolving.`);
        } else if (data.cnameTarget) {
            Logger.warn(`DNS pending: Point CNAME '${data.customDomain || customDomain}' -> '${data.cnameTarget}' (Proxied ON).`);
        }
        
    })

program.parse(process.argv);
