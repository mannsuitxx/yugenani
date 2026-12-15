const DAY_MS = 86_400_000;

export function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function hashString(value) {
  let hash = 2166136261;
  const text = String(value || "");
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function deterministicUnit(seedKey) {
  let x = hashString(seedKey) || 1;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  return (x >>> 0) / 4294967296;
}

export function createEmptyProfile(now = Date.now()) {
  return {
    genres: {},
    formats: {},
    statuses: {},
    keywords: {},
    watchedIds: {},
    updatedAt: now
  };
}

export function createSessionModel(seed = Date.now(), now = Date.now()) {
  return {
    seed: String(seed),
    startedAt: now,
    genres: {},
    formats: {},
    statuses: {},
    keywords: {},
    inspectedIds: {},
    events: [],
    totalSignals: 0
  };
}

function decayMap(map, factor) {
  const next = {};
  for (const [key, value] of Object.entries(map || {})) {
    const decayed = Number(value) * factor;
    if (decayed > 0.05) next[key] = Number(decayed.toFixed(4));
  }
  return next;
}

export function decayProfile(profile, now = Date.now()) {
  if (!profile || typeof profile !== "object") return createEmptyProfile(now);
  const ageDays = Math.max(0, (now - (Number(profile.updatedAt) || now)) / DAY_MS);
  const factor = Math.exp(-ageDays / 21);
  return {
    genres: decayMap(profile.genres, factor),
    formats: decayMap(profile.formats, factor),
    statuses: decayMap(profile.statuses, factor),
    keywords: decayMap(profile.keywords, factor),
    watchedIds: { ...(profile.watchedIds || {}) },
    updatedAt: now
  };
}

function addWeight(target, key, delta) {
  if (!key) return;
  const normalized = String(key).trim();
  if (!normalized) return;
  const next = Math.max(0, (Number(target[normalized]) || 0) + delta);
  if (next <= 0.02) {
    delete target[normalized];
  } else {
    target[normalized] = Number(next.toFixed(4));
  }
}

function tokenizeQuery(query) {
  return String(query || "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3);
}

const SIGNAL_WEIGHTS = {
  play: 3.6,
  save: 4.0,
  unsave: -2.4,
  detail: 1.8,
  search: 2.2,
  filter: 1.4
};

export function recordInterestSignal(profile, session, signal = {}) {
  const {
    type = "detail",
    anime = null,
    query = "",
    filterGenre = "",
    filterFormat = "",
    now = Date.now()
  } = signal;

  const baseWeight = SIGNAL_WEIGHTS[type] ?? 1.2;
  const decayedProfile = decayProfile(profile, now);

  // Gently decay existing session weights so mid-session mood shifts steer recommendations live.
  session.genres = decayMap(session.genres, 0.9);
  session.formats = decayMap(session.formats, 0.9);
  session.statuses = decayMap(session.statuses, 0.9);
  session.keywords = decayMap(session.keywords, 0.9);

  if (anime) {
    const genres = Array.isArray(anime.genres) ? anime.genres : [];
    genres.forEach((genre) => {
      addWeight(decayedProfile.genres, genre, baseWeight);
      addWeight(session.genres, genre, baseWeight * 1.25);
    });
    if (anime.format) {
      addWeight(decayedProfile.formats, anime.format, baseWeight * 0.45);
      addWeight(session.formats, anime.format, baseWeight * 0.55);
    }
    if (anime.status) {
      addWeight(decayedProfile.statuses, anime.status, baseWeight * 0.3);
      addWeight(session.statuses, anime.status, baseWeight * 0.4);
    }
    if (type === "play" && anime.id) {
      decayedProfile.watchedIds[anime.id] = now;
    }
    if (anime.id && (type === "detail" || type === "play" || type === "save")) {
      session.inspectedIds[anime.id] = (session.inspectedIds[anime.id] || 0) + 1;
    }
  }

  if (query) {
    tokenizeQuery(query).forEach((token) => {
      addWeight(decayedProfile.keywords, token, baseWeight * 0.85);
      addWeight(session.keywords, token, baseWeight * 1.1);
    });
  }

  if (filterGenre && filterGenre !== "all") {
    addWeight(decayedProfile.genres, filterGenre, baseWeight * 0.95);
    addWeight(session.genres, filterGenre, baseWeight * 1.35);
  }

  if (filterFormat && filterFormat !== "all") {
    addWeight(decayedProfile.formats, filterFormat, baseWeight * 0.75);
    addWeight(session.formats, filterFormat, baseWeight);
  }

  session.totalSignals += 1;
  session.events = [
    ...session.events.slice(-19),
    { type, title: anime?.title || query || filterGenre || filterFormat, at: now }
  ];

  return { profile: decayedProfile, session };
}

export function seedProfileFromWatchlist(profile, savedItems = [], now = Date.now()) {
  const next = decayProfile(profile, now);
  if (Object.keys(next.genres).length > 0 || !savedItems.length) return next;
  savedItems.forEach((anime) => {
    (anime.genres || []).forEach((genre) => addWeight(next.genres, genre, 2.2));
    if (anime.format) addWeight(next.formats, anime.format, 0.9);
  });
  return next;
}

function vectorAffinity(anime, source) {
  if (!source) return { score: 0, matchedGenres: [] };
  const genreTotal = Object.values(source.genres || {}).reduce((sum, val) => sum + val, 0);
  const formatTotal = Object.values(source.formats || {}).reduce((sum, val) => sum + val, 0);
  const keywordTotal = Object.values(source.keywords || {}).reduce((sum, val) => sum + val, 0);

  let genreMatch = 0;
  const matchedGenres = [];
  if (genreTotal > 0 && Array.isArray(anime.genres)) {
    anime.genres.forEach((genre) => {
      const weight = Number(source.genres[genre]) || 0;
      if (weight > 0) {
        genreMatch += weight;
        matchedGenres.push({ genre, weight });
      }
    });
  }
  matchedGenres.sort((a, b) => b.weight - a.weight);

  const genreNorm = genreTotal > 0 ? Math.min(1, genreMatch / Math.max(genreTotal * 0.42, 1.5)) : 0;
  const formatNorm = formatTotal > 0 && anime.format
    ? Math.min(1, (Number(source.formats[anime.format]) || 0) / Math.max(formatTotal * 0.6, 1))
    : 0;

  let keywordNorm = 0;
  if (keywordTotal > 0) {
    const haystack = `${anime.title || ""} ${(anime.genres || []).join(" ")} ${anime.description || ""}`.toLowerCase();
    let keywordHits = 0;
    for (const [token, weight] of Object.entries(source.keywords || {})) {
      if (haystack.includes(token)) keywordHits += weight;
    }
    keywordNorm = Math.min(1, keywordHits / Math.max(keywordTotal * 0.5, 1));
  }

  const score = Math.min(1, genreNorm * 0.68 + formatNorm * 0.14 + keywordNorm * 0.18);
  return { score, matchedGenres: matchedGenres.map((item) => item.genre) };
}

export function predictAnimeInterest(anime, context = {}) {
  const {
    profile = null,
    session = null,
    savedIds = null,
    dateKey = getLocalDateKey()
  } = context;

  const sessionSignalStrength = Math.min(1, (session?.totalSignals || 0) / 5);
  const sessionVec = vectorAffinity(anime, session);
  const profileVec = vectorAffinity(anime, profile);
  const qualityPrior = Math.max(0.35, Math.min(1, ((Number(anime.score) || 7.0) - 4.5) / 5.0));
  const dailyFactor = deterministicUnit(`${dateKey}:${anime.id}`);
  const sessionJitter = deterministicUnit(`${session?.seed || dateKey}:${anime.id}`);

  const wSession = 0.22 + sessionSignalStrength * 0.34;
  const wProfile = Object.keys(profile?.genres || {}).length ? 0.24 : 0.05;
  const wQuality = Math.max(0.16, 0.52 - wSession * 0.55);
  const wExplore = Math.max(0.08, 1 - (wSession + wProfile + wQuality));

  let rawScore =
    sessionVec.score * wSession +
    profileVec.score * wProfile +
    qualityPrior * wQuality +
    (dailyFactor * 0.55 + sessionJitter * 0.45) * wExplore;

  const isSaved = savedIds?.has?.(anime.id);
  const inspectedCount = session?.inspectedIds?.[anime.id] || 0;
  if (isSaved && inspectedCount === 0) rawScore += 0.04;
  if (inspectedCount > 1) rawScore -= 0.05;

  const matchPercent = Math.round(Math.max(58, Math.min(99, 56 + rawScore * 45)));

  let primaryReason = "Trending this season";
  if (sessionVec.matchedGenres.length) {
    primaryReason = `Session fit · ${sessionVec.matchedGenres.slice(0, 2).join(" & ")}`;
  } else if (profileVec.matchedGenres.length) {
    primaryReason = `Matches your taste · ${profileVec.matchedGenres.slice(0, 2).join(" & ")}`;
  } else if (anime.status === "RELEASING" && (anime.score || 0) >= 7.6) {
    primaryReason = "Hot airing pick";
  } else if (dailyFactor > 0.72) {
    primaryReason = "Daily discovery";
  }

  return {
    score: rawScore,
    matchPercent,
    primaryReason,
    matchedGenres: sessionVec.matchedGenres.length ? sessionVec.matchedGenres : profileVec.matchedGenres
  };
}

export function summarizeSessionInterest(profile, session) {
  const combined = {};
  for (const [genre, val] of Object.entries(profile?.genres || {})) {
    combined[genre] = (combined[genre] || 0) + val * 0.55;
  }
  for (const [genre, val] of Object.entries(session?.genres || {})) {
    combined[genre] = (combined[genre] || 0) + val * 1.4;
  }
  const topGenres = Object.entries(combined)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([genre]) => genre);

  const sessionTop = Object.entries(session?.genres || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([genre]) => genre);

  const confidence = Math.min(99, Math.round(35 + (session?.totalSignals || 0) * 11 + topGenres.length * 4));
  return {
    topGenres,
    sessionGenres: sessionTop,
    hasSessionSignals: (session?.totalSignals || 0) > 0,
    confidence
  };
}

export function buildPersonalizedFeed(items, context = {}) {
  return [...items]
    .map((anime) => ({
      anime,
      prediction: predictAnimeInterest(anime, context)
    }))
    .sort((a, b) => b.prediction.score - a.prediction.score)
    .map(({ anime, prediction }) => ({
      ...anime,
      prediction
    }));
}

export function buildDailyFeed(items, context = {}) {
  const dateKey = context.dateKey || getLocalDateKey();
  return [...items]
    .map((anime) => {
      const dailyNoise = deterministicUnit(`daily:${dateKey}:${anime.id}`);
      const quality = Math.max(0.25, Math.min(1, (Number(anime.score) || 7.0) / 10));
      const affinity = predictAnimeInterest(anime, { ...context, dateKey }).score;
      const dailyScore = dailyNoise * 0.52 + quality * 0.24 + affinity * 0.24;
      return {
        anime,
        dailyScore,
        prediction: {
          ...predictAnimeInterest(anime, { ...context, dateKey }),
          primaryReason: dailyNoise > 0.72 ? "Daily gem" : "Today's rotation"
        }
      };
    })
    .sort((a, b) => b.dailyScore - a.dailyScore)
    .map(({ anime, prediction }) => ({
      ...anime,
      prediction
    }));
}

export function shuffleCatalog(items, seed) {
  return [...items]
    .map((anime) => ({
      anime,
      weight: deterministicUnit(`shuffle:${seed}:${anime.id}`)
    }))
    .sort((a, b) => a.weight - b.weight)
    .map(({ anime }) => anime);
}
