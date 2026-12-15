import path from "node:path";

const ALLOWED_API_PATTERNS = [
  /^\/api\/anilist\/season$/,
  /^\/api\/anilist\/top-banners$/,
  /^\/api\/search$/,
  /^\/api\/episodes$/,
  /^\/api\/servers$/,
  /^\/api\/watch\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9._%-]+\/\d+\/(?:sub|dub)$/,
  /^\/api\/proxy\/(?:hls|subtitle)$/
];

const PUBLIC_FILES = new Map([
  ["/", { file: "index.html", type: "text/html; charset=utf-8" }],
  ["/index.html", { file: "index.html", type: "text/html; charset=utf-8" }],
  ["/styles.css", { file: "styles.css", type: "text/css; charset=utf-8" }],
  ["/app.js", { file: "app.js", type: "text/javascript; charset=utf-8" }],
  ["/api.js", { file: "api.js", type: "text/javascript; charset=utf-8" }],
  ["/feedModel.js", { file: "feedModel.js", type: "text/javascript; charset=utf-8" }],
  ["/playback.js", { file: "playback.js", type: "text/javascript; charset=utf-8" }]
]);

const STRIPPED_DEBUG_KEYS = new Set(["detail", "log", "providerError", "siteIds"]);

export function isAllowedApiPath(pathname) {
  if (typeof pathname !== "string") return false;
  if (pathname.includes("..") || pathname.includes("\\") || pathname.includes("\0") || pathname.startsWith("//")) {
    return false;
  }
  return ALLOWED_API_PATTERNS.some((pattern) => pattern.test(pathname));
}

export function normalizeApiBase(rawBase) {
  if (typeof rawBase !== "string" || !rawBase.trim()) return null;
  try {
    const parsed = new URL(rawBase.trim());
    const isLocalHttp = parsed.protocol === "http:" && (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
    if (parsed.protocol !== "https:" && !isLocalHttp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function buildUpstreamUrl(pathname, search, rawBase) {
  if (!isAllowedApiPath(pathname)) return null;
  const base = normalizeApiBase(rawBase);
  if (!base) return null;
  const safeSearch = typeof search === "string" && search.startsWith("?") ? search : "";
  const target = new URL(`${pathname}${safeSearch}`, base.origin);
  if (target.origin !== base.origin) return null;
  return target.href;
}

export function rewriteUpstreamPayload(value, rawBase, isError = false) {
  const base = normalizeApiBase(rawBase);
  const proxyPrefix = base ? `${base.origin}/api/proxy/` : "";

  const visit = (node) => {
    if (typeof node === "string") {
      if (proxyPrefix && node.startsWith(proxyPrefix)) {
        return `/api/proxy/${node.slice(proxyPrefix.length)}`;
      }
      if (base && node.startsWith(base.origin)) {
        return "";
      }
      return node;
    }
    if (Array.isArray(node)) {
      return node.map(visit);
    }
    if (node && typeof node === "object") {
      const out = {};
      for (const [key, val] of Object.entries(node)) {
        if (STRIPPED_DEBUG_KEYS.has(key)) continue;
        if (isError && key === "source") continue;
        out[key] = visit(val);
      }
      return out;
    }
    return node;
  };

  return visit(value);
}

export function rewritePlaylistText(text, rawBase) {
  const base = normalizeApiBase(rawBase);
  if (!base) return String(text || "");
  return String(text || "").split(`${base.origin}/api/proxy/`).join("/api/proxy/");
}

export function resolvePublicAsset(pathname, rootDir) {
  const entry = PUBLIC_FILES.get(pathname);
  if (!entry) return null;
  const resolved = path.resolve(rootDir, entry.file);
  const normalizedRoot = path.resolve(rootDir);
  if (!resolved.startsWith(`${normalizedRoot}${path.sep}`)) return null;
  return { filePath: resolved, contentType: entry.type };
}

export async function proxyApiRequest({
  pathname,
  search = "",
  method = "GET",
  headers = {},
  apiBase,
  apiKey = "",
  fetchImpl = globalThis.fetch
}) {
  if (method !== "GET" && method !== "HEAD") {
    return {
      status: 405,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
      body: JSON.stringify({ error: "Method not allowed." })
    };
  }

  if (!isAllowedApiPath(pathname)) {
    return {
      status: 404,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
      body: JSON.stringify({ error: "Endpoint not found." })
    };
  }

  const upstreamUrl = buildUpstreamUrl(pathname, search, apiBase);
  if (!upstreamUrl) {
    return {
      status: 500,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
      body: JSON.stringify({ error: "API proxy is not configured." })
    };
  }

  const upstreamHeaders = {};
  if (headers.accept) upstreamHeaders.Accept = String(headers.accept);
  if (headers.range) upstreamHeaders.Range = String(headers.range);
  if (apiKey) upstreamHeaders.Authorization = `Bearer ${apiKey}`;

  let response;
  try {
    response = await fetchImpl(upstreamUrl, {
      method,
      headers: upstreamHeaders,
      signal: AbortSignal.timeout(15000)
    });
  } catch {
    return {
      status: 502,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
      body: JSON.stringify({ error: "The upstream anime service could not be reached." })
    };
  }

  const contentType = response.headers.get("content-type") || "application/octet-stream";
  const outHeaders = {
    "Content-Type": contentType,
    "Cache-Control": pathname.startsWith("/api/proxy/") ? "public, max-age=60" : "no-store"
  };

  if (contentType.includes("application/json")) {
    let payload;
    try {
      payload = await response.json();
    } catch {
      return {
        status: 502,
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
        body: JSON.stringify({ error: "The upstream anime service returned an unreadable response." })
      };
    }
    const sanitized = rewriteUpstreamPayload(payload, apiBase, !response.ok);
    return {
      status: response.status,
      headers: { ...outHeaders, "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(sanitized)
    };
  }

  if (
    pathname === "/api/proxy/hls" &&
    (contentType.includes("mpegurl") || contentType.includes("text/plain"))
  ) {
    const text = await response.text();
    return {
      status: response.status,
      headers: outHeaders,
      body: rewritePlaylistText(text, apiBase)
    };
  }

  const arrayBuffer = await response.arrayBuffer();
  return {
    status: response.status,
    headers: outHeaders,
    body: Buffer.from(arrayBuffer)
  };
}
