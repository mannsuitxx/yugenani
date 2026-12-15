import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { proxyApiRequest, resolvePublicAsset } from "./proxy.js";

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));
loadEnvFile(path.join(ROOT_DIR, ".env"));

const PORT = Number(process.env.PORT) || 4173;
const API_BASE = process.env.ANIMEFEED_API_BASE || "";
const API_KEY = process.env.ANIMEFEED_API_KEY || "";

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 180;
const rateBuckets = new Map();

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "geolocation=(), microphone=(), camera=()"
};

function loadEnvFile(filePath) {
  try {
    const raw = readFileSync(filePath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIndex = trimmed.indexOf("=");
      if (eqIndex <= 0) continue;
      const key = trimmed.slice(0, eqIndex).trim();
      let value = trimmed.slice(eqIndex + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!(key in process.env)) {
        process.env[key] = value;
      }
    }
  } catch {
    // Allow running with platform environment variables when .env is absent.
  }
}

function isRateLimited(ip) {
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || now - bucket.windowStart > RATE_WINDOW_MS) {
    rateBuckets.set(ip, { windowStart: now, count: 1 });
    return false;
  }
  bucket.count += 1;
  return bucket.count > RATE_MAX_REQUESTS;
}

const server = http.createServer(async (req, res) => {
  const clientIp = req.socket.remoteAddress || "unknown";
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

  if (url.pathname.startsWith("/api/")) {
    if (isRateLimited(clientIp)) {
      res.writeHead(429, {
        ...SECURITY_HEADERS,
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
      });
      res.end(JSON.stringify({ error: "Too many requests. Please slow down." }));
      return;
    }

    const result = await proxyApiRequest({
      pathname: url.pathname,
      search: url.search,
      method: req.method || "GET",
      headers: req.headers,
      apiBase: API_BASE,
      apiKey: API_KEY
    });

    res.writeHead(result.status, { ...SECURITY_HEADERS, ...result.headers });
    res.end(req.method === "HEAD" ? undefined : result.body);
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { ...SECURITY_HEADERS, "Content-Type": "text/plain; charset=utf-8" });
    res.end("Method Not Allowed");
    return;
  }

  const asset = resolvePublicAsset(url.pathname, ROOT_DIR);
  if (!asset) {
    res.writeHead(404, { ...SECURITY_HEADERS, "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
    return;
  }

  try {
    const content = await readFile(asset.filePath);
    res.writeHead(200, {
      ...SECURITY_HEADERS,
      "Content-Type": asset.contentType,
      "Cache-Control": "no-cache"
    });
    res.end(req.method === "HEAD" ? undefined : content);
  } catch {
    res.writeHead(500, { ...SECURITY_HEADERS, "Content-Type": "text/plain; charset=utf-8" });
    res.end("Internal Server Error");
  }
});

server.listen(PORT, () => {
  if (!API_BASE) {
    console.warn("Warning: ANIMEFEED_API_BASE is not set. Copy .env.example to .env and configure it.");
  }
  console.log(`Yugen server listening on http://localhost:${PORT}`);
});
