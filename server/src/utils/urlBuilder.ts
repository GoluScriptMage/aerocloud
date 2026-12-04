const PROXY_PORT = process.env.PROXY_PORT || "8080";
const PROXY_ADMIN_PORT = process.env.PROXY_ADMIN_PORT || "8081";

export const DAEMON_SOCKET = process.env.DAEMON_ADDRESS || "/tmp/aerocloud.sock";

/**
 * Returns the internal Go reverse-proxy admin URL for a given route path.
 */
export function getProxyAdminUrl(path: string = ""): string {
    const base = (process.env.PROXY_ADMIN_URL || `http://127.0.0.1:${PROXY_ADMIN_PORT}`).replace(/\/+$/, "");
    const normalizedPath = path && !path.startsWith("/") ? `/${path}` : path;
    return `${base}${normalizedPath}`;
}

/**
 * Builds the public URL for a deployed app subdomain from env configuration.
 * Defaults to local dev (`http://<sub>.localhost:8080`), switching cleanly
 * to portless HTTPS (`https://<sub>.<BASE_DOMAIN>`) when BASE_DOMAIN is set.
 */
export function getAppUrl(subDomain: string): string {
    const baseDomain = (process.env.BASE_DOMAIN || "localhost").replace(/^\.+/, "");
    const protocol = process.env.APP_PROTOCOL || (baseDomain === "localhost" ? "http" : "https");
    const portSuffix = baseDomain === "localhost" ? `:${PROXY_PORT}` : "";
    return `${protocol}://${subDomain}.${baseDomain}${portSuffix}`;
}
