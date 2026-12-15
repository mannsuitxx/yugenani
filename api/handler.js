import { proxyApiRequest } from "../proxy.js";

export function parseVercelProxyRequest(req) {
  const url = new URL(req.url || "/api/", `https://${req.headers?.host || "localhost"}`);
  const routeParam = url.searchParams.get("__route");
  url.searchParams.delete("__route");

  const pathname = routeParam !== null
    ? `/api/${String(routeParam).replace(/^\/+/, "")}`
    : url.pathname;
  const queryString = url.searchParams.toString();
  return {
    pathname,
    search: queryString ? `?${queryString}` : ""
  };
}

export default async function handler(req, res) {
  const apiBase = process.env.ANIMEFEED_API_BASE || "";
  if (!apiBase) {
    console.error("ANIMEFEED_API_BASE environment variable is not configured.");
  }

  const { pathname, search } = parseVercelProxyRequest(req);
  const result = await proxyApiRequest({
    pathname,
    search,
    method: req.method || "GET",
    headers: req.headers || {},
    apiBase,
    apiKey: process.env.ANIMEFEED_API_KEY || ""
  });

  res.statusCode = result.status;
  Object.entries(result.headers).forEach(([key, value]) => {
    res.setHeader(key, value);
  });
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.end(req.method === "HEAD" ? undefined : result.body);
}
