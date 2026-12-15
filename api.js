export const API_BASE = "";

export function safeHttpsUrl(value) {
  if (typeof value !== "string" || !value) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

export function safeStreamUrl(value) {
  if (typeof value !== "string" || !value) return "";
  if (value.startsWith("/api/proxy/") && !value.includes("..") && !value.includes("\\") && !value.includes("\0")) {
    return value;
  }
  return safeHttpsUrl(value);
}

export function safeEpisodeEmbedUrl(value) {
  const url = safeHttpsUrl(value);
  if (!url) return "";
  return new URL(url).pathname.replace(/\/+$/, "") ? url : "";
}

export function normalizeAnime(item) {
  if (!item || typeof item !== "object") return null;

  const titleValue = item.title;
  const title = typeof titleValue === "string"
    ? titleValue
    : titleValue?.english || titleValue?.romaji || titleValue?.native || "Untitled anime";
  const cover = item.coverImage;
  const score = Number(item.averageScore ?? item.score);
  const id = item.id ?? item.anilistId ?? item.idMal ?? item.malId;
  const malId = item.malId ?? item.idMal ?? null;

  if (id == null && malId == null) return null;

  return {
    id: String(id ?? `mal-${malId}`),
    anilistId: item.id ?? item.anilistId ?? null,
    malId: malId == null ? null : String(malId),
    title,
    description: stripHtml(item.description || item.synopsis || ""),
    coverImage: safeHttpsUrl(typeof cover === "string" ? cover : cover?.extraLarge || cover?.large),
    bannerImage: safeHttpsUrl(item.bannerImage || item.banner),
    episodes: Number(item.episodes) || null,
    score: Number.isFinite(score) ? (score > 10 ? score / 10 : score) : null,
    seasonYear: Number(item.seasonYear ?? item.startDate?.year) || null,
    format: item.format || item.type || "TV",
    status: item.status || "",
    genres: Array.isArray(item.genres) ? item.genres.filter((genre) => typeof genre === "string") : []
  };
}

export function uniqueAnime(anime) {
  const seen = new Set();
  return anime.filter((item) => {
    const keys = [
      item.anilistId ? `a-${item.anilistId}` : null,
      item.malId ? `m-${item.malId}` : null
    ].filter(Boolean);
    if (!keys.length) keys.push(`id-${item.id}`);
    if (keys.some((key) => seen.has(key))) return false;
    keys.forEach((key) => seen.add(key));
    return true;
  });
}

export function filterAnime(anime, filters = {}) {
  const { genre = "all", format = "all", status = "all", sortBy = "top-rated" } = filters;
  const filtered = anime.filter((item) => {
    const matchesGenre = genre === "all" || item.genres.some((itemGenre) => itemGenre.toLowerCase() === genre.toLowerCase());
    const matchesFormat = format === "all" || item.format === format;
    const matchesStatus = status === "all" || item.status === status;
    return matchesGenre && matchesFormat && matchesStatus;
  });

  if (sortBy === "top-rated") {
    return filtered.sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  }
  if (sortBy === "a-z") {
    return filtered.sort((a, b) => a.title.localeCompare(b.title));
  }
  if (sortBy === "newest") {
    return filtered.sort((a, b) => (b.seasonYear ?? -1) - (a.seasonYear ?? -1));
  }
  return filtered;
}

const NOISE_ENTRY_RE = /\b(?:PV|CM|Teaser|Trailer|Recap|Picture Drama)\b/i;

export function extractBaseTitle(title) {
  let cleaned = String(title || "").trim();
  if (!cleaned) return "";

  cleaned = cleaned
    .replace(/\s*[-–—:]\s*(?:The\s+)?(?:Final|1st|2nd|3rd|\d+th)\s+Season(?:\s+Part\s+\d+)?(?:\s*[-–—:].*)?$/i, "")
    .replace(/\s+(?:The\s+)?Final\s+Season(?:\s+(?:Part|Cour)\s+\d+)?(?:\s*[-–—:].*)?$/i, "")
    .replace(/\s+Season\s+\d+(?:\s+(?:Part|Cour)\s+\d+)?(?:\s*[-–—:].*)?$/i, "")
    .replace(/\s+\d+(?:st|nd|rd|th)\s+Season(?:\s+(?:Part|Cour)\s+\d+)?(?:\s*[-–—:].*)?$/i, "")
    .replace(/\s+(?:Part|Cour)\s+\d+(?:\s*[-–—:].*)?$/i, "")
    .replace(/\s*[-–—]?\s*The\s+Movie\s*[:\-–—]?.*$/i, "")
    .replace(/\s+(?:OVA|OAD|Specials?|Movie(?:\s+\d+)?)\s*$/i, "")
    .replace(/(?:\s*[:\-–—]\s*|\s+)(?:[A-Z][\w']+\s+){1,2}Arc\s*$/, "")
    .replace(/\s+(?:II|III|IV|V|VI)\s*$/i, "")
    .replace(/\s+0\s*$/i, "");

  return cleaned.replace(/\s*[-–—:]\s*$/, "").trim();
}

export function extractSeriesKey(title) {
  const base = extractBaseTitle(title)
    .toLowerCase()
    .replace(/[’'`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return base;
}

export function extractSeasonMeta(anime) {
  const title = String(anime?.title || "");
  const format = String(anime?.format || "TV").toUpperCase();
  const partMatch = title.match(/\b(?:Part|Cour)\s+(\d+)\b/i);
  const partNum = partMatch ? Number(partMatch[1]) : 0;

  if (/\bFinal\s+Season\b/i.test(title)) {
    return {
      order: 90 + partNum * 0.1,
      label: partNum ? `Final · Pt ${partNum}` : "Final Season",
      isMainSeries: true
    };
  }

  const seasonMatch = title.match(/\bSeason\s+(\d+)\b/i) || title.match(/\b(\d+)(?:st|nd|rd|th)\s+Season\b/i);
  if (seasonMatch) {
    const num = Number(seasonMatch[1]);
    return {
      order: num + partNum * 0.1,
      label: partNum ? `Season ${num} · Pt ${partNum}` : `Season ${num}`,
      isMainSeries: true
    };
  }

  const romanMatch = title.match(/\s+(II|III|IV|V|VI)\s*$/i);
  if (romanMatch) {
    const map = { II: 2, III: 3, IV: 4, V: 5, VI: 6 };
    const num = map[romanMatch[1].toUpperCase()] || 2;
    return { order: num, label: `Season ${num}`, isMainSeries: true };
  }

  if (format === "MOVIE") {
    return { order: 200, label: "Movie", isMainSeries: false };
  }
  if (format === "OVA" || format === "SPECIAL" || format === "TV_SHORT") {
    return { order: 300, label: format === "SPECIAL" ? "Special" : format, isMainSeries: false };
  }

  const arcMatch = title.match(/((?:[A-Z][\w']+\s+){1,2}Arc)\s*$/);
  if (arcMatch) {
    return { order: 50, label: arcMatch[1].trim(), isMainSeries: true };
  }

  if (/\s+0\s*$/.test(title)) {
    return { order: 0.5, label: "Prequel", isMainSeries: false };
  }

  if (partNum) {
    return { order: 1 + partNum * 0.1, label: `Part ${partNum}`, isMainSeries: true };
  }

  return { order: 1, label: "Season 1", isMainSeries: true };
}

export function groupSeriesSeasons(candidates, targetAnime) {
  if (!targetAnime) return [];
  const targetKey = extractSeriesKey(targetAnime.title);
  if (targetKey.length < 3) return [targetAnime];

  const merged = uniqueAnime([targetAnime, ...(Array.isArray(candidates) ? candidates : [])])
    .filter((item) => {
      if (item.id === targetAnime.id) return true;
      if (NOISE_ENTRY_RE.test(item.title)) return false;
      return extractSeriesKey(item.title) === targetKey;
    });

  return merged
    .map((item) => ({ item, meta: extractSeasonMeta(item) }))
    .sort((a, b) => {
      if (a.meta.order !== b.meta.order) return a.meta.order - b.meta.order;
      return (a.item.seasonYear ?? 9999) - (b.item.seasonYear ?? 9999);
    })
    .map(({ item, meta }) => ({ ...item, seasonLabel: meta.label }));
}

export function groupCatalogBySeries(items) {
  const list = Array.isArray(items) ? items : [];
  const buckets = new Map();

  list.forEach((item) => {
    if (NOISE_ENTRY_RE.test(item.title)) return;
    const key = extractSeriesKey(item.title);
    const groupKey = key.length >= 3 ? key : `id:${item.id}`;
    if (!buckets.has(groupKey)) buckets.set(groupKey, []);
    buckets.get(groupKey).push(item);
  });

  const grouped = [];
  buckets.forEach((group) => {
    const ordered = groupSeriesSeasons(group, group[0]);
    const tvFirst = ordered.find((entry) => String(entry.format || "TV").toUpperCase() === "TV") || ordered[0];
    if (!tvFirst) return;
    grouped.push({
      ...tvFirst,
      seasons: ordered
    });
  });

  return grouped;
}

export async function apiGet(path, options = {}) {
  if (typeof path !== "string" || !path.startsWith("/api/")) {
    throw new Error("Invalid API endpoint.");
  }
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { Accept: "application/json" },
    signal: options.signal
  });
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error("The anime service returned an unreadable response.");
  }
  if (!response.ok) {
    throw new Error(payload?.error || `The anime service returned ${response.status}.`);
  }
  return payload;
}

function stripHtml(value) {
  const input = String(value);
  if (typeof document !== "undefined") {
    const template = document.createElement("template");
    template.innerHTML = input;
    return (template.content.textContent || "").replace(/\s+/g, " ").trim();
  }
  return input
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(?:p|div|li)>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}
