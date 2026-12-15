import { proxyApiRequest } from "../proxy.js";

export default async function handler(req, res) {
  const url = new URL(req.url || "/api/", `https://${req.headers.host || "localhost"}`);
  const result = await proxyApiRequest({
    pathname: url.pathname,
    search: url.search,
    method: req.method || "GET",
    headers: req.headers,
    apiBase: process.env.ANIMEFEED_API_BASE || "",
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
