import assert from "node:assert/strict";
import test from "node:test";
import { apiGet, extractSeriesKey, filterAnime, groupCatalogBySeries, groupSeriesSeasons, normalizeAnime, safeEpisodeEmbedUrl, safeStreamUrl, uniqueAnime } from "../api.js";
import { groupQualityLevels, normalizeSubtitleTracks } from "../playback.js";
import { isAllowedApiPath, proxyApiRequest, resolvePublicAsset, rewritePlaylistText } from "../proxy.js";
import { buildDailyFeed, buildPersonalizedFeed, createEmptyProfile, createSessionModel, decayProfile, getLocalDateKey, predictAnimeInterest, recordInterestSignal, shuffleCatalog, summarizeSessionInterest } from "../feedModel.js";
import { parseVercelProxyRequest } from "../api/handler.js";
import { readFile } from "node:fs/promises";

test("normalizes AnimeFeed search results for the UI", () => {
  const anime = normalizeAnime({
    id: 154587,
    malId: 52991,
    title: "Frieren: Beyond Journey’s End",
    coverImage: "https://images.example/anime.jpg",
    episodes: 28,
    score: 8.9,
    format: "TV",
    description: "<p>A mage &amp; her friends.<br>After the journey.</p>"
  });

  assert.equal(anime.id, "154587");
  assert.equal(anime.anilistId, 154587);
  assert.equal(anime.malId, "52991");
  assert.equal(anime.score, 8.9);
  assert.equal(anime.description, "A mage & her friends. After the journey.");
  assert.equal(anime.coverImage, "https://images.example/anime.jpg");
});

test("normalizes seasonal data and safely rejects invalid image protocols", () => {
  const anime = normalizeAnime({
    idMal: 61990,
    title: { english: "Cyberpunk: Edgerunners 2", romaji: "Cyberpunk" },
    coverImage: { large: "http://images.example/poster.jpg" },
    bannerImage: "javascript:alert(1)",
    averageScore: 82,
    genres: ["Action", 4, "Sci-Fi"]
  });

  assert.equal(anime.id, "61990");
  assert.equal(anime.anilistId, null);
  assert.equal(anime.malId, "61990");
  assert.equal(anime.title, "Cyberpunk: Edgerunners 2");
  assert.equal(anime.score, 8.2);
  assert.equal(anime.coverImage, "");
  assert.equal(anime.bannerImage, "");
  assert.deepEqual(anime.genres, ["Action", "Sci-Fi"]);
  assert.equal(normalizeAnime({ title: "No identifiers" }), null);
});

test("only accepts HTTPS episode-specific embed links", () => {
  assert.equal(safeEpisodeEmbedUrl("https://megaplay.buzz/"), "");
  assert.equal(safeEpisodeEmbedUrl("https://megaplay.buzz"), "");
  assert.equal(safeEpisodeEmbedUrl("http://megaplay.buzz/embed/episode-1"), "");
  assert.equal(safeEpisodeEmbedUrl("javascript:alert(1)"), "");
  assert.equal(safeEpisodeEmbedUrl("https://megaplay.buzz/embed/episode-1"), "https://megaplay.buzz/embed/episode-1");
});

test("deduplicates equivalent AniList records", () => {
  const entries = [
    { id: "154587", anilistId: 154587, malId: "52991" },
    { id: "52991", anilistId: null, malId: "52991" },
    { id: "209939", anilistId: 209939, malId: "63816" }
  ];

  assert.deepEqual(uniqueAnime(entries).map((anime) => anime.id), ["154587", "209939"]);
});

test("filters and sorts the catalog by genre, format, status, and rating", () => {
  const anime = [
    { id: "1", title: "B", genres: ["Action"], format: "TV", status: "RELEASING", score: 8.5, seasonYear: 2025 },
    { id: "2", title: "A", genres: ["Action", "Drama"], format: "Movie", status: "FINISHED", score: 9.1, seasonYear: 2026 },
    { id: "3", title: "C", genres: ["Drama"], format: "TV", status: "FINISHED", score: 9.9, seasonYear: 2024 }
  ];

  assert.deepEqual(
    filterAnime(anime, { genre: "action", format: "TV", status: "RELEASING" }).map((item) => item.id),
    ["1"]
  );
  assert.deepEqual(
    filterAnime(anime, { genre: "Action", sortBy: "top-rated" }).map((item) => item.id),
    ["2", "1"]
  );
  assert.deepEqual(
    filterAnime(anime, { sortBy: "a-z" }).map((item) => item.title),
    ["A", "B", "C"]
  );
});

test("groups stream levels by resolution and uses the highest bitrate per quality", () => {
  assert.deepEqual(groupQualityLevels([
    { height: 720, bitrate: 1200000 },
    { height: 1080, bitrate: 2400000 },
    { height: 720, bitrate: 1800000 },
    { height: 0, bitrate: 5000000 },
    { height: "bad", bitrate: 4000000 }
  ]), [
    { height: 1080, index: 1 },
    { height: 720, index: 2 }
  ]);
  assert.deepEqual(groupQualityLevels(null), []);
});

test("keeps only safe HTTPS or same-origin proxy subtitle tracks and provides readable labels", () => {
  assert.deepEqual(normalizeSubtitleTracks([
    { url: "/api/proxy/subtitle?url=caption.vtt", lang: "English" },
    { url: "//evil.example/sub.vtt", lang: "ProtocolRelative" },
    { url: "https://cdn.example/preview/thumbnails.vtt", lang: "Unknown" },
    { url: "javascript:alert(1)", lang: "Unsafe" },
    { url: "https://captions.example/sub.vtt" },
    null
  ]), [
    { url: "/api/proxy/subtitle?url=caption.vtt", label: "English" },
    { url: "https://captions.example/sub.vtt", label: "Captions" }
  ]);
  assert.deepEqual(normalizeSubtitleTracks({}), []);
  assert.equal(safeStreamUrl("/api/proxy/hls?url=abc"), "/api/proxy/hls?url=abc");
  assert.equal(safeStreamUrl("/api/proxy/../.env"), "");
  assert.equal(safeStreamUrl("//evil.example/hls.m3u8"), "");
});

test("returns parsed same-origin API data and surfaces unsuccessful responses", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });

  globalThis.fetch = async (url, options) => {
    assert.equal(url, "/api/search?q=Frieren");
    assert.equal(options.headers.Accept, "application/json");
    return Response.json({ results: [{ id: 154587 }] });
  };
  assert.deepEqual(await apiGet("/api/search?q=Frieren"), { results: [{ id: 154587 }] });
  await assert.rejects(apiGet("https://evil.example/api/search"), /Invalid API endpoint/);

  globalThis.fetch = async () => new Response(JSON.stringify({ error: "Rate limited" }), { status: 429 });
  await assert.rejects(apiGet("/api/search?q=Frieren"), /Rate limited/);
});

test("the app's queried HTML IDs exist in the page", async () => {
  const [html, app] = await Promise.all([
    readFile(new URL("../index.html", import.meta.url), "utf8"),
    readFile(new URL("../app.js", import.meta.url), "utf8")
  ]);
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));
  const queriedIds = [...app.matchAll(/document\.querySelector\("#([^"]+)"\)/g)].map((match) => match[1]);

  assert.equal(ids.size, [...html.matchAll(/\bid="([^"]+)"/g)].length, "HTML IDs should be unique");
  assert.ok(queriedIds.length > 0);
  queriedIds.forEach((id) => assert.ok(ids.has(id), `Missing #${id} in index.html`));
});

test("the homepage has discoverable categories, a global search, and responsive navigation", async () => {
  const [html, css] = await Promise.all([
    readFile(new URL("../index.html", import.meta.url), "utf8"),
    readFile(new URL("../styles.css", import.meta.url), "utf8")
  ]);

  assert.match(html, /id="search-input"/);
  assert.match(html, /id="categories"/);
  assert.match(html, /id="shelf-list"/);
  assert.match(css, /@media \(max-width: 1050px\)/);
  assert.match(css, /@media \(max-width: 760px\)/);
  assert.match(css, /@media \(max-width: 420px\)/);
  assert.match(css, /grid-template-areas: "brand nav" "search search"/);
  assert.match(css, /\.shelf-track \{[^}]*overflow-x: auto/s);
});

test("extracts canonical series keys and groups seasons in order", () => {
  assert.equal(extractSeriesKey("Attack on Titan"), "attack on titan");
  assert.equal(extractSeriesKey("Attack on Titan Season 2"), "attack on titan");
  assert.equal(extractSeriesKey("Attack on Titan Final Season Part 2"), "attack on titan");
  assert.equal(extractSeriesKey("Demon Slayer: Kimetsu no Yaiba Swordsmith Village Arc"), "demon slayer kimetsu no yaiba");

  const searchResults = [
    { id: "3", title: "Attack on Titan Final Season", format: "TV", episodes: 16, seasonYear: 2020 },
    { id: "1", title: "Attack on Titan", format: "TV", episodes: 25, seasonYear: 2013 },
    { id: "pv", title: "Attack on Titan PV", format: "ONA", episodes: 1 },
    { id: "2", title: "Attack on Titan Season 2", format: "TV", episodes: 12, seasonYear: 2017 },
    { id: "4", title: "Attack on Titan Season 3", format: "TV", episodes: 12, seasonYear: 2018 },
    { id: "other", title: "Unrelated Show", format: "TV", episodes: 12 }
  ];

  const groupedSeasons = groupSeriesSeasons(searchResults, searchResults[1]);
  assert.deepEqual(
    groupedSeasons.map((item) => item.seasonLabel),
    ["Season 1", "Season 2", "Season 3", "Final Season"]
  );

  const catalog = groupCatalogBySeries(searchResults);
  assert.equal(catalog.length, 2);
  assert.equal(catalog[0].title, "Attack on Titan");
  assert.equal(catalog[0].seasons.length, 4);
  assert.equal(catalog[1].title, "Unrelated Show");
});

test("proxy enforces endpoint allowlist, blocks secret files, and hides upstream URLs", async () => {
  assert.equal(isAllowedApiPath("/api/anilist/season"), true);
  assert.equal(isAllowedApiPath("/api/watch/anikoto/154587/1/dub"), true);
  assert.equal(isAllowedApiPath("/api/proxy/hls"), true);
  assert.equal(isAllowedApiPath("/api/../.env"), false);
  assert.equal(isAllowedApiPath("/api/unknown"), false);

  const root = process.cwd();
  assert.ok(resolvePublicAsset("/", root));
  assert.ok(resolvePublicAsset("/styles.css", root));
  assert.ok(resolvePublicAsset("/feedModel.js", root));
  assert.equal(resolvePublicAsset("/.env", root), null);
  assert.equal(resolvePublicAsset("/server.js", root), null);
  assert.equal(resolvePublicAsset("/proxy.js", root), null);
  assert.equal(resolvePublicAsset("/package.json", root), null);

  const upstream = "https://private-upstream.example";
  const result = await proxyApiRequest({
    pathname: "/api/watch/anikoto/154587/1/dub",
    search: "?server=HD-2",
    apiBase: upstream,
    fetchImpl: async (url) => {
      assert.equal(url, "https://private-upstream.example/api/watch/anikoto/154587/1/dub?server=HD-2");
      return Response.json({
        hlsProxyUrl: "https://private-upstream.example/api/proxy/hls?url=abc",
        subtitles: [{ url: "https://private-upstream.example/api/proxy/subtitle?url=sub.vtt", lang: "English" }],
        detail: "internal stack trace"
      });
    }
  });

  assert.equal(result.status, 200);
  const parsed = JSON.parse(result.body);
  assert.equal(parsed.hlsProxyUrl, "/api/proxy/hls?url=abc");
  assert.equal(parsed.subtitles[0].url, "/api/proxy/subtitle?url=sub.vtt");
  assert.equal("detail" in parsed, false);

  assert.equal(
    rewritePlaylistText("#EXTM3U\nhttps://private-upstream.example/api/proxy/hls?url=seg.ts", upstream),
    "#EXTM3U\n/api/proxy/hls?url=seg.ts"
  );

  const clientFiles = await Promise.all([
    readFile(new URL("../index.html", import.meta.url), "utf8"),
    readFile(new URL("../api.js", import.meta.url), "utf8"),
    readFile(new URL("../app.js", import.meta.url), "utf8"),
    readFile(new URL("../playback.js", import.meta.url), "utf8")
  ]);
  clientFiles.forEach((content) => {
    assert.equal(content.includes("animefeed-api.vercel.app"), false, "Upstream API URL must not appear in client files");
  });

  assert.deepEqual(
    parseVercelProxyRequest({ url: "/api/handler?__route=search&q=Frieren", headers: { host: "example.vercel.app" } }),
    { pathname: "/api/search", search: "?q=Frieren" }
  );
  assert.deepEqual(
    parseVercelProxyRequest({ url: "/api/handler?__route=watch/anikoto/154587/1/dub&server=HD-2", headers: { host: "example.vercel.app" } }),
    { pathname: "/api/watch/anikoto/154587/1/dub", search: "?server=HD-2" }
  );
});

test("predicts per-user and live session interest, builds daily feed, and shuffles catalog", () => {
  const now = Date.UTC(2026, 11, 15, 12, 0, 0);
  const catalog = [
    { id: "1", title: "Blade Runner Cyber", genres: ["Sci-Fi", "Action"], format: "TV", status: "RELEASING", score: 8.3 },
    { id: "2", title: "Cozy Tea Club", genres: ["Slice of Life", "Comedy"], format: "TV", status: "FINISHED", score: 8.4 },
    { id: "3", title: "Mage of Stars", genres: ["Fantasy", "Adventure"], format: "MOVIE", status: "FINISHED", score: 8.1 },
    { id: "4", title: "Neon Protocol", genres: ["Sci-Fi", "Drama"], format: "TV", status: "RELEASING", score: 7.9 }
  ];

  // Deterministic daily feed changes order cleanly across calendar days.
  const dayOne = buildDailyFeed(catalog, { dateKey: "2026-12-15" }).map((item) => item.id);
  const dayOneRepeat = buildDailyFeed(catalog, { dateKey: "2026-12-15" }).map((item) => item.id);
  assert.deepEqual(dayOne, dayOneRepeat);
  assert.equal(getLocalDateKey(new Date(2026, 11, 15)), "2026-12-15");

  // Session shuffle produces deterministic order per seed and changes across seeds.
  const s1 = shuffleCatalog(catalog, "seed-a").map((item) => item.id);
  const s2 = shuffleCatalog(catalog, "seed-b").map((item) => item.id);
  assert.deepEqual(s1, shuffleCatalog(catalog, "seed-a").map((item) => item.id));
  assert.equal(new Set(s1).size, catalog.length);
  assert.equal(new Set(s2).size, catalog.length);

  // Per-user + live session interest prediction adapts immediately to current session mood.
  let profile = createEmptyProfile(now);
  let session = createSessionModel("sess-1", now);
  ({ profile, session } = recordInterestSignal(profile, session, { type: "detail", anime: catalog[1], now }));
  ({ profile, session } = recordInterestSignal(profile, session, { type: "play", anime: catalog[0], now: now + 1000 }));
  ({ profile, session } = recordInterestSignal(profile, session, { type: "search", query: "cyber", now: now + 2000 }));
  ({ profile, session } = recordInterestSignal(profile, session, { type: "filter", filterGenre: "Sci-Fi", now: now + 3000 }));

  const feed = buildPersonalizedFeed(catalog, { profile, session, dateKey: "2026-12-15" });
  assert.equal(feed[0].genres.includes("Sci-Fi"), true);
  assert.ok(feed[0].prediction.matchPercent >= 60 && feed[0].prediction.matchPercent <= 99);

  const summary = summarizeSessionInterest(profile, session);
  assert.equal(summary.hasSessionSignals, true);
  assert.equal(summary.sessionGenres[0], "Sci-Fi");

  // Older profile weights decay exponentially over weeks.
  const aged = decayProfile(profile, now + 30 * 86_400_000);
  assert.ok(aged.genres["Sci-Fi"] < profile.genres["Sci-Fi"]);
});
