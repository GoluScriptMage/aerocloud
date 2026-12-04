const DEFAULT_SERVER_PORT = process.env.AEROCLOUD_SERVER_PORT || "3000";
const DEFAULT_PROXY_PORT = process.env.AEROCLOUD_PROXY_PORT || "8080";

export const AUTH_CALLBACK_PORT = Number(process.env.AEROCLOUD_AUTH_PORT || 3001);

/**
 * Builds the Control Plane API URL from env configuration.
 * Defaults to `http://localhost:3000` for local development.
 */
export function getApiUrl(path: string = ""): string {
    const base = (process.env.AEROCLOUD_API_URL || `http://localhost:${DEFAULT_SERVER_PORT}`).replace(/\/+$/, "");
    const normalizedPath = path && !path.startsWith("/") ? `/${path}` : path;
    return `${base}${normalizedPath}`;
}

/**
 * Builds the public URL for a deployed app subdomain.
 * Local default: `http://<sub>.localhost:8080`
 * Custom domain (AEROCLOUD_BASE_DOMAIN=aerohost.tech): `https://<sub>.aerohost.tech`
 */
export function getAppUrl(subDomain: string): string {
    const baseDomain = (process.env.AEROCLOUD_BASE_DOMAIN || "localhost").replace(/^\.+/, "");
    const protocol = process.env.AEROCLOUD_APP_PROTOCOL || (baseDomain === "localhost" ? "http" : "https");
    const portSuffix = baseDomain === "localhost" ? `:${DEFAULT_PROXY_PORT}` : "";
    return `${protocol}://${subDomain}.${baseDomain}${portSuffix}`;
}
