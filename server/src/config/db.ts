import Database from "better-sqlite3";
import type { Database as DatabaseType } from "better-sqlite3";
import crypto from "crypto";
import { decryptAccessToken } from "../utils/security.js";

// Initialize the database connection
const db: DatabaseType = new Database('aerocloud.db');

// Important the WAL mode
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');

// Email null allowed to handle private profiles

db.exec(`
    CREATE TABLE IF NOT EXISTS users (
        githubId TEXT PRIMARY KEY,
        username TEXT NOT NULL,
        email TEXT NULL, 
        apiKeyHash TEXT UNIQUE NULL,
        encryptedAccessToken TEXT NULL,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    
    CREATE TABLE IF NOT EXISTS deployments (
        subdomain TEXT PRIMARY KEY,
        customDomain TEXT UNIQUE NULL,
        containerId TEXT NULL,
        port INTEGER NULL,
        status TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        envVars TEXT NULL,
        userId INTEGER NULL,
        FOREIGN KEY(userId) REFERENCES users(githubId)
    );

    CREATE TABLE IF NOT EXISTS blocklist (
        type TEXT, -- 'ip' | 'user,
        value TEXT PRIMARY KEY,
        reason TEXT, 
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    
    CREATE TABLE IF NOT EXISTS projects (
        name TEXT PRIMARY KEY,
        repoFullName TEXT NULL,
        branch TEXT DEFAULT 'main',
        userId TEXT NOT NULL,
        envVars TEXT NULL,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_projects_userId ON projects(userId);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_projects_repoFullName ON projects(repoFullName) WHERE repoFullName IS NOT NULL;
`);

// Safe migration for pre-existing aerocloud.db files missing customDomain
const deploymentCols = db.prepare("PRAGMA table_info(deployments)").all() as Array<{ name: string }>;
if (!deploymentCols.some((c) => c.name === "customDomain")) {
    db.exec(`
        ALTER TABLE deployments ADD COLUMN customDomain TEXT;
        CREATE UNIQUE INDEX IF NOT EXISTS idx_deployments_customDomain ON deployments(customDomain) WHERE customDomain IS NOT NULL;
    `);
}


// Function to save or update user 
export function saveUser(githubId: string, username: string, email: string | null, apiKeyHash: string | null, githubAccessToken: string | null = null) {
    // Excluded sqlite ek special keyword hota hai jiska matlab hai incoming naye value
    // COALESCE ka matlab hai ki agar naya value null hai toh purana value hi preserve hoga
    const statement = db.prepare('INSERT INTO users(githubId, username, email, apiKeyHash, encryptedAccessToken) VALUES (?, ?, ?, ?, ?) ON CONFLICT(githubId) DO UPDATE SET username = excluded.username, email = excluded.email, apiKeyHash = excluded.apiKeyHash, encryptedAccessToken = COALESCE(excluded.encryptedAccessToken, users.encryptedAccessToken)');
    statement.run(githubId, username, email, apiKeyHash, githubAccessToken);
}

export function getDecryptedAccessToken(githubId: string): string | null {
    const statement = db.prepare('SELECT encryptedAccessToken FROM users WHERE githubId = ?');
    const token = statement.get(githubId) as { encryptedAccessToken: string };
    if (!token || !token.encryptedAccessToken) {
        return null;
    }
    return decryptAccessToken(token?.encryptedAccessToken) || null;
}

/** 
 * Deployment Functions
*/

// Function to save deployment information to the database
export function saveDeployment(subdomain: string, port: number, status: string, envVars?: string, userId?: string) {
    const statement = db.prepare('INSERT INTO deployments (subdomain, port, status, envVars, userId) VALUES (?, ?, ?, ?, ?)');
    statement.run(subdomain, port, status, envVars ?? null, userId ?? null);
}

// Function to retrieve one deployment information from the database
export function getDeployment(subdomain: string, userId?: string) {
    const statement = db.prepare('SELECT * FROM deployments WHERE subdomain = ? AND userId = ?');
    return statement.get(subdomain, userId ?? null);
}

// function to get subdomain
export function getSubDomain(subdomain: string) {
    const statement = db.prepare('SELECT * FROM deployments WHERE subdomain = ?');
    return statement.get(subdomain);
}

// Update deployment status/container
export function updateDeployment(subdomain: string, status: string, containerId: string, port?: number, envVars?: string, userId?: string) {
    const statement = db.prepare('UPDATE deployments SET containerId = ?, status = ?, port = ?, envVars = ? WHERE subdomain = ? AND (userId = ? OR ? IS NULL)');
    statement.run(containerId, status, port ?? null, envVars ?? null, subdomain, userId ?? null, userId ?? null);
}

// GET All deployments by desc order
export function getAllDeployments(userId: string) {
    const statement = db.prepare('SELECT * FROM deployments WHERE userId = ? ORDER BY createdAt DESC');
    return statement.all(userId);
}

// Delete deployment
export function deleteDeployment(subdomain: string, userId: string) {
    const statement = db.prepare('DELETE FROM deployments WHERE subdomain = ? AND userId = ?');
    statement.run(subdomain, userId);
}

// Return used ports
export function getUsedPorts() {
    const statement = db.prepare("SELECT port FROM deployments WHERE status IN ('deployed', 'deploying') ORDER BY port ASC");
    return statement.all();
}

/**
 * API Key Generation and Hashing Functions
 */

// Helper function to hash the raw api key
export function hashApiKey(apiKey: string): string {
    return crypto.createHash('sha256').update(apiKey).digest('hex'); // Converts the hash to a hexadecimal string
}

// Function to generate a unique API key for a user
export function generateApiKey(): string {
    return 'ac_live' + crypto.randomBytes(24).toString('hex'); // Generates a 48-character hexadecimal string
}

// Function to fetch user by apiKey 
export function getUserByApiKey(apiKeyHash: string) {
    const statement = db.prepare('SELECT * FROM users WHERE apiKeyHash = ?');
    return statement.get(apiKeyHash);
}


/**
 * Blocks - Save & Get functions
 */

// Function to get blocked IPs
export function getAllBlockedEntities() {
    const statement = db.prepare("SELECT type, value FROM blocklist");
    return statement.all() as { type: string, value: string }[];
}

// Save blocked entity to the database
export function saveBlockedEntity(type: string, value: string, reason: string) {
    const statement = db.prepare("INSERT INTO blocklist (type, value, reason) VALUES (?, ?, ?) ON CONFLICT(value) DO UPDATE SET reason = excluded.reason");
    statement.run(type, value, reason);
}

/**
 * Project Management Functions
 */

// Function to save project information to the database
export function saveProject(name: string, repoFullName: string | null, userId: string, branch?: string, envVars?: string) {
    const statement = db.prepare("INSERT INTO projects (name, repoFullName, branch, userId, envVars) VALUES (?, ?, ?, ?, ?) ON CONFLICT(name) DO UPDATE SET repoFullName = excluded.repoFullName, branch = excluded.branch, envVars = excluded.envVars");
    statement.run(name, repoFullName, branch ?? 'main', userId, envVars);
}

export function updateProjectEnvVars(name: string, userId: string, envVars: string) {
    const statement = db.prepare("UPDATE projects SET envVars = ? WHERE name = ? AND userId = ?");
    statement.run(envVars, name, userId);
}

export function getProjectEnvVars(name: string, userId: string) {
    const statement = db.prepare("SELECT envVars FROM projects WHERE name = ? AND userId = ?");
    const result = statement.get(name, userId);
    return result ? (result as any).envVars : null;
}

// Function to retrieve project information from the database
export function getAllProjects(userId: string) {
    const statement = db.prepare("SELECT * FROM projects WHERE userId = ?")
    return statement.all(userId);
}

// Function to delete project information from the database
export function deleteProject(name: string, userId: string) {
    const statement = db.prepare("DELETE FROM projects WHERE name = ? AND userId = ?");
    statement.run(name, userId);
}

export function getProjectByName(name: string, userId: string) {
    const statement = db.prepare("SELECT * FROM projects WHERE name = ? AND userId = ?");
    return statement.get(name, userId);
}

export function getProjectByRepo(repoFullName: string) {
    const statement = db.prepare("SELECT * FROM projects WHERE repoFullName = ?");
    return statement.get(repoFullName);
}

export default db;