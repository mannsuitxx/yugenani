import { safeStreamUrl } from "./api.js";

export function groupQualityLevels(levels) {
  if (!Array.isArray(levels)) return [];

  const byHeight = new Map();
  levels.forEach((level, index) => {
    const height = Number(level?.height);
    if (!Number.isInteger(height) || height <= 0) return;

    const bitrate = Number(level.bitrate) || 0;
    const current = byHeight.get(height);
    if (!current || bitrate > current.bitrate) {
      byHeight.set(height, { height, index, bitrate });
    }
  });

  return [...byHeight.values()]
    .sort((a, b) => b.height - a.height)
    .map(({ height, index }) => ({ height, index }));
}

export function normalizeSubtitleTracks(subtitles) {
  if (!Array.isArray(subtitles)) return [];

  return subtitles.flatMap((subtitle) => {
    if (!subtitle || typeof subtitle !== "object") return [];
    const url = safeStreamUrl(subtitle.url);
    if (!url || /thumbnails?\.vtt/i.test(url)) return [];
    const label = typeof subtitle.lang === "string" && subtitle.lang.trim()
      ? subtitle.lang.trim()
      : "Captions";
    return [{ url, label }];
  });
}
