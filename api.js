export const API_BASE = "https://animefeed-api.vercel.app";

export function safeHttpsUrl(value) {
  if (typeof value !== "string" || !value) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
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

export async function apiGet(path, options = {}) {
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
