import { apiGet, extractBaseTitle, extractSeriesKey, filterAnime, groupCatalogBySeries, groupSeriesSeasons, normalizeAnime, safeEpisodeEmbedUrl, safeHttpsUrl, safeStreamUrl, uniqueAnime } from "./api.js";
import { buildDailyFeed, buildPersonalizedFeed, createEmptyProfile, createSessionModel, decayProfile, getLocalDateKey, recordInterestSignal, seedProfileFromWatchlist, shuffleCatalog } from "./feedModel.js";
import { groupQualityLevels, normalizeSubtitleTracks } from "./playback.js";

const DEFAULT_FEATURED_QUERY = "Frieren";
const DEFAULT_SOURCE = "anikoto";
const STAR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>';
const PLAY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"></path></svg>';
const BOOKMARK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>';
const CHEVRON_LEFT_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg>';
const CHEVRON_RIGHT_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg>';
const PAUSE_SVG = '<svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"></rect><rect x="14" y="5" width="4" height="14" rx="1"></rect></svg>';
const VP_PLAY_SVG = '<svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"></path></svg>';
const VOLUME_ON_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>';
const VOLUME_OFF_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>';
const PLAYBACK_RATES = [0.5, 1, 1.25, 1.5, 2];

const elements = {
  topbar: document.querySelector("#topbar"),
  mainNav: document.querySelector("#main-nav"),
  navIndicator: document.querySelector("#nav-indicator"),
  mainContent: document.querySelector("#main-content"),
  discoverSection: document.querySelector("#discover"),
  seasonalSection: document.querySelector("#seasonal"),
  brandHome: document.querySelector("#brand-home"),
  footerHome: document.querySelector("#footer-home"),
  welcomeSplash: document.querySelector("#welcome-splash"),
  mascotShadow: document.querySelector("#mascot-shadow"),
  mascotBody: document.querySelector("#mascot-body"),
  mascotHead: document.querySelector("#mascot-head"),
  mascotEarL: document.querySelector("#mascot-ear-l"),
  mascotEarR: document.querySelector("#mascot-ear-r"),
  mascotEyes: document.querySelector("#mascot-eyes"),
  mascotTail: document.querySelector("#mascot-tail"),
  mascotOrb: document.querySelector("#mascot-orb"),
  welcomeStatus: document.querySelector("#welcome-status"),
  welcomePercent: document.querySelector("#welcome-percent"),
  welcomeBarFill: document.querySelector("#welcome-bar-fill"),
  welcomeSkip: document.querySelector("#welcome-skip"),
  headerSearchWrap: document.querySelector("#header-search-wrap"),
  heroArt: document.querySelector("#hero-art"),
  heroTitle: document.querySelector("#hero-title"),
  heroDescription: document.querySelector("#hero-description"),
  heroScore: document.querySelector("#hero-score"),
  heroFormat: document.querySelector("#hero-format"),
  heroGenres: document.querySelector("#hero-genres"),
  heroKicker: document.querySelector("#hero-kicker"),
  heroWatch: document.querySelector("#hero-watch"),
  heroDetails: document.querySelector("#hero-details"),
  heroSave: document.querySelector("#hero-save"),
  heroSwitcher: document.querySelector("#hero-switcher"),
  heroThumbs: document.querySelector("#hero-thumbs"),
  heroPrev: document.querySelector("#hero-prev"),
  heroNext: document.querySelector("#hero-next"),
  searchInput: document.querySelector("#search-input"),
  searchClearBtn: document.querySelector("#search-clear-btn"),
  searchFilterLink: document.querySelector("#search-filter-link"),
  searchDropdown: document.querySelector("#search-dropdown"),
  searchDropdownQuery: document.querySelector("#search-dropdown-query"),
  searchDropdownCount: document.querySelector("#search-dropdown-count"),
  searchDropdownList: document.querySelector("#search-dropdown-list"),
  searchDropdownAll: document.querySelector("#search-dropdown-all"),
  homeShelves: document.querySelector("#categories"),
  shelfList: document.querySelector("#shelf-list"),
  sectionTitle: document.querySelector("#section-title"),
  seasonLabel: document.querySelector("#season-label"),
  animeTrack: document.querySelector("#anime-track"),
  genreFilter: document.querySelector("#genre-filter"),
  formatFilter: document.querySelector("#format-filter"),
  statusFilter: document.querySelector("#status-filter"),
  sortFilter: document.querySelector("#sort-filter"),
  shuffleNowBtn: document.querySelector("#shuffle-now-btn"),
  autoShuffleToggle: document.querySelector("#auto-shuffle-toggle"),
  backToTop: document.querySelector("#back-to-top"),
  catalogCount: document.querySelector("#catalog-count"),
  clearFilters: document.querySelector("#clear-filters"),
  loadMore: document.querySelector("#load-more"),
  loadMoreLabel: document.querySelector("#load-more-label"),
  statusBanner: document.querySelector("#status-banner"),
  statusMessage: document.querySelector("#status-message"),
  retryButton: document.querySelector("#retry-button"),
  searchEmpty: document.querySelector("#search-empty"),
  clearSearch: document.querySelector("#clear-search"),
  detailModal: document.querySelector("#detail-modal"),
  detailArt: document.querySelector("#detail-art"),
  detailPoster: document.querySelector("#detail-poster"),
  detailTitle: document.querySelector("#detail-title"),
  detailMeta: document.querySelector("#detail-meta"),
  detailGenres: document.querySelector("#detail-genres"),
  detailDescription: document.querySelector("#detail-description"),
  detailWatch: document.querySelector("#detail-watch"),
  detailSave: document.querySelector("#detail-save"),
  detailSeasonsWrap: document.querySelector("#detail-seasons-wrap"),
  detailSeasonsCount: document.querySelector("#detail-seasons-count"),
  detailSeasons: document.querySelector("#detail-seasons"),
  watchSeasonsWrap: document.querySelector("#watch-seasons-wrap"),
  watchSeasons: document.querySelector("#watch-seasons"),
  episodeCount: document.querySelector("#episode-count"),
  episodeList: document.querySelector("#episode-list"),
  playerModal: document.querySelector("#player-modal"),
  playerTitle: document.querySelector("#player-title"),
  playerCrumbFormat: document.querySelector("#player-crumb-format"),
  playerCrumbTitle: document.querySelector("#player-crumb-title"),
  playerCrumbEp: document.querySelector("#player-crumb-ep"),
  watchPoster: document.querySelector("#watch-poster"),
  watchBadges: document.querySelector("#watch-badges"),
  watchDescription: document.querySelector("#watch-description"),
  watchFacts: document.querySelector("#watch-facts"),
  watchSave: document.querySelector("#watch-save"),
  watchEpisodeLabel: document.querySelector("#watch-episode-label"),
  audioPills: document.querySelector("#audio-pills"),
  serverPills: document.querySelector("#server-pills"),
  autonextToggle: document.querySelector("#autonext-toggle"),
  episodeRangeSelect: document.querySelector("#episode-range-select"),
  playerLoading: document.querySelector("#player-loading"),
  playerError: document.querySelector("#player-error"),
  videoFrame: document.querySelector("#video-frame"),
  customPlayerUi: document.querySelector("#custom-player-ui"),
  playerCenterPlay: document.querySelector("#player-center-play"),
  playerChrome: document.querySelector("#player-chrome"),
  playerProgress: document.querySelector("#player-progress"),
  playerProgressBuffer: document.querySelector("#player-progress-buffer"),
  playerProgressFill: document.querySelector("#player-progress-fill"),
  playerProgressThumb: document.querySelector("#player-progress-thumb"),
  playerTimeTooltip: document.querySelector("#player-time-tooltip"),
  vpPlayBtn: document.querySelector("#vp-play-btn"),
  vpRewindBtn: document.querySelector("#vp-rewind-btn"),
  vpForwardBtn: document.querySelector("#vp-forward-btn"),
  vpMuteBtn: document.querySelector("#vp-mute-btn"),
  vpVolumeSlider: document.querySelector("#vp-volume-slider"),
  vpTime: document.querySelector("#vp-time"),
  vpSpeedBtn: document.querySelector("#vp-speed-btn"),
  vpPipBtn: document.querySelector("#vp-pip-btn"),
  vpFullscreenBtn: document.querySelector("#vp-fullscreen-btn"),
  videoPlayer: document.querySelector("#video-player"),
  embedPlayer: document.querySelector("#embed-player"),
  qualitySelect: document.querySelector("#quality-select"),
  captionPill: document.querySelector("#caption-pill"),
  captionSelect: document.querySelector("#caption-select"),
  vpCaptions: document.querySelector("#vp-captions"),
  playerEpisodeCount: document.querySelector("#player-episode-count"),
  playerEpisodeList: document.querySelector("#player-episode-list"),
  prevEpisode: document.querySelector("#prev-episode"),
  nextEpisode: document.querySelector("#next-episode"),
  theaterButton: document.querySelector("#theater-button"),
  noticeModal: document.querySelector("#notice-modal"),
  noticeMain: document.querySelector("#notice-main"),
  noticeDeclined: document.querySelector("#notice-declined"),
  noticeAccept: document.querySelector("#notice-accept"),
  noticeDecline: document.querySelector("#notice-decline"),
  noticeReview: document.querySelector("#notice-review"),
  toastRegion: document.querySelector("#toast-region"),
  listButton: document.querySelector(".nav-list-button"),
  listCount: document.querySelector(".list-count")
}

const savedAnimeById = loadSavedAnime();
const initialUserProfile = seedProfileFromWatchlist(loadUserProfile(), [...savedAnimeById.values()]);
const state = {
  catalog: [],
  visibleCatalog: [],
  spotlights: [],
  spotlightIndex: 0,
  featured: null,
  activeAnime: null,
  episodes: [],
  episodesAnimeId: null,
  activeEpisode: 1,
  episodeViewMode: "grid",
  episodeRangeIndex: 0,
  autoNext: true,
  activeSource: DEFAULT_SOURCE,
  activeType: loadStoredAudioType(),
  preferredServer: loadStoredServer(),
  servers: [],
  activeServerIndex: 0,
  activeFilter: "all",
  activeFormat: "all",
  activeStatus: "all",
  sortBy: "top-rated",
  shuffleSeed: String(Date.now()),
  autoShuffle: false,
  autoShuffleTimer: 0,
  isCatalogHovered: false,
  visibleCount: 12,
  viewMode: "grid",
  showingSaved: false,
  isSearchResults: false,
  activeNav: "discover",
  homeSnapshot: null,
  viewTransitionToken: 0,
  navScrollLockUntil: 0,
  scrollAnimId: 0,
  userProfile: initialUserProfile,
  sessionModel: createSessionModel(Date.now()),
  savedAnimeById,
  savedIds: new Set(savedAnimeById.keys()),
  seriesCache: new Map(),
  hlsInstance: null,
  captionTracks: [],
  captionsDisabledByUser: false,
  playbackRequestId: 0,
  playerIdleTimer: null,
  isScrubbing: false,
  dropdownResults: [],
  dropdownQuery: "",
  dropdownActiveIndex: -1,
  searchTimer: null,
  searchController: null,
  homeController: null,
  lastFocusedElement: null,
  toastTimer: null
};

function loadUserProfile() {
  try {
    const raw = JSON.parse(localStorage.getItem("yugen-user-profile") || "null");
    return decayProfile(raw);
  } catch {
    return createEmptyProfile();
  }
}

function persistUserProfile() {
  try {
    localStorage.setItem("yugen-user-profile", JSON.stringify(state.userProfile));
  } catch {
    // Ignore storage quota or private browsing errors.
  }
}

function trackInterest(signal) {
  const updated = recordInterestSignal(state.userProfile, state.sessionModel, signal);
  state.userProfile = updated.profile;
  state.sessionModel = updated.session;
  persistUserProfile();
  if (!state.showingSaved && !state.isSearchResults && state.catalog.length) {
    renderShelves();
    if (state.sortBy === "for-you") applyFilters();
  }
}

function loadStoredAudioType() {
  try {
    return localStorage.getItem("yugen-audio-type") === "dub" ? "dub" : "sub";
  } catch {
    return "sub";
  }
}

function persistAudioType(type) {
  try {
    localStorage.setItem("yugen-audio-type", type);
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
}

function loadStoredServer() {
  try {
    return localStorage.getItem("yugen-preferred-server") || "";
  } catch {
    return "";
  }
}

function persistPreferredServer(serverName) {
  try {
    localStorage.setItem("yugen-preferred-server", serverName);
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
}

function loadSavedAnime() {
  try {
    const saved = JSON.parse(localStorage.getItem("yugen-saved") || "[]");
    if (!Array.isArray(saved)) return new Map();
    return new Map(saved
      .filter((item) => item && typeof item === "object")
      .map(normalizeAnime)
      .filter(Boolean)
      .map((anime) => [anime.id, anime]));
  } catch (error) {
    console.warn("Could not read the saved anime list.", error);
    return new Map();
  }
}

function persistSavedAnime() {
  try {
    localStorage.setItem("yugen-saved", JSON.stringify([...state.savedAnimeById.values()]));
  } catch (error) {
    showToast("Your browser couldn't save this list.");
    console.error("Could not save the anime list.", error);
  }
}

async function loadHome(options = {}) {
  const { silent = false, force = false, navTarget = "discover" } = options;
  if (!force && !silent && state.homeSnapshot && !state.showingSaved && !state.isSearchResults) {
    restoreHomeSnapshot();
    setActiveNav(navTarget);
    if (navTarget === "seasonal") scrollToNavTarget("seasonal", false);
    return;
  }
  state.searchController?.abort();
  state.searchController = null;
  state.homeController?.abort();
  state.homeController = new AbortController();
  if (!silent) {
    state.showingSaved = false;
    state.isSearchResults = false;
    setActiveNav(navTarget);
    updateListCount();
    updateSearchClear();
    hideStatus();
  }
  try {
    const [seasonResult, featuredResult] = await Promise.allSettled([
      apiGet("/api/anilist/season", { signal: state.homeController.signal }),
      apiGet(`/api/search?q=${encodeURIComponent(DEFAULT_FEATURED_QUERY)}`, { signal: state.homeController.signal })
    ]);
    if (seasonResult.status === "rejected" && featuredResult.status === "rejected") {
      throw seasonResult.reason;
    }
    const season = seasonResult.status === "fulfilled" ? seasonResult.value : {};
    const featuredSearch = featuredResult.status === "fulfilled" ? featuredResult.value : {};
    const seasonalAnime = Array.isArray(season.media) ? season.media.map(normalizeAnime).filter(Boolean) : [];
    const featuredAnime = Array.isArray(featuredSearch.results)
      ? featuredSearch.results.map(normalizeAnime).filter(Boolean)[0]
      : null;

    const catalog = uniqueAnime(seasonalAnime.length ? seasonalAnime : (featuredSearch.results || []).map(normalizeAnime).filter(Boolean));
    const spotlightPool = uniqueAnime([
      ...(featuredAnime ? [featuredAnime] : []),
      ...[...catalog].sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
    ]).slice(0, 4);
    const featured = spotlightPool[0] || null;
    await ensureBannerImage(featured, state.homeController.signal);
    const seasonLabel = season.season && season.seasonYear
      ? `${season.season} ${season.seasonYear} · ${catalog.length} SERIES`
      : `${catalog.length} SERIES`;

    state.homeSnapshot = {
      catalog,
      seasonLabel,
      spotlights: spotlightPool,
      featured
    };

    if (silent || state.showingSaved || state.isSearchResults) {
      return;
    }

    restoreHomeSnapshot();
    setActiveNav(navTarget);
    if (navTarget === "seasonal") scrollToNavTarget("seasonal", false);
  } catch (error) {
    if (error.name === "AbortError") return;
    console.error("Could not load the anime catalog.", error);
    if (silent || state.showingSaved || state.isSearchResults) return;
    state.catalog = [];
    state.visibleCatalog = [];
    state.spotlights = [];
    state.featured = null;
    if (elements.discoverSection) elements.discoverSection.hidden = false;
    if (elements.homeShelves) elements.homeShelves.hidden = false;
    elements.seasonalSection?.classList.remove("content-section--standalone");
    renderFeatured(true);
    renderSpotlightSwitcher();
    renderShelves();
    renderCatalog();
    elements.searchEmpty.hidden = true;
    const message = error.message === "API proxy is not configured."
      ? "API proxy is not configured. Add ANIMEFEED_API_BASE in your environment variables."
      : "The anime feed is taking a moment to respond.";
    showStatus(message, true);
  }
}

async function ensureBannerImage(anime, signal) {
  if (!anime || anime.bannerImage || !anime.malId) return;
  try {
    const banners = await apiGet(`/api/anilist/top-banners?malId=${encodeURIComponent(anime.malId)}`, { signal });
    anime.bannerImage = safeHttpsUrl(banners.data?.[anime.malId]);
  } catch (error) {
    if (error.name !== "AbortError") {
      console.warn("Could not load the featured banner.", error);
    }
  }
}

async function selectSpotlight(index) {
  if (!state.spotlights.length) return;
  const total = state.spotlights.length;
  state.spotlightIndex = ((index % total) + total) % total;
  const anime = state.spotlights[state.spotlightIndex];
  state.featured = anime;
  renderFeatured();
  renderSpotlightSwitcher();
  if (!anime.bannerImage && anime.malId) {
    await ensureBannerImage(anime);
    if (state.featured?.id === anime.id && anime.bannerImage) renderFeatured();
  }
}

function renderSpotlightSwitcher() {
  if (state.spotlights.length < 2) {
    elements.heroSwitcher.hidden = true;
    return;
  }
  elements.heroSwitcher.hidden = false;
  elements.heroThumbs.replaceChildren();
  state.spotlights.forEach((anime, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `hero-thumb${index === state.spotlightIndex ? " is-active" : ""}`;
    button.setAttribute("aria-label", `Spotlight ${index + 1}: ${anime.title}`);
    button.setAttribute("aria-pressed", String(index === state.spotlightIndex));
    const img = document.createElement("img");
    img.src = anime.coverImage || anime.bannerImage || "";
    img.alt = anime.title;
    button.append(img);
    button.addEventListener("click", () => selectSpotlight(index));
    elements.heroThumbs.append(button);
  });
}

function renderFeatured(hasError = false) {
  const anime = state.featured;
  if (!anime) {
    elements.heroTitle.innerHTML = hasError
      ? "Catalog<br><span>unavailable.</span>"
      : "Loading<br><span>catalog…</span>";
    elements.heroDescription.textContent = hasError
      ? "The anime feed could not be reached. Please try again in a moment."
      : "Fetching seasonal anime and spotlight artwork.";
    elements.heroScore.textContent = "—";
    elements.heroFormat.textContent = hasError ? "Connection issue" : "Fetching series";
    elements.heroKicker.textContent = hasError ? "STATUS" : "#1 SPOTLIGHT";
    elements.heroGenres.replaceChildren();
    elements.heroGenres.hidden = true;
    elements.heroSave.hidden = true;
    elements.heroArt.classList.remove("is-loaded");
    elements.heroArt.removeAttribute("src");
    return;
  }
  elements.heroTitle.textContent = anime.title;
  elements.heroDescription.textContent = anime.description || "A new story, a new world. Settle in and see where it takes you.";
  elements.heroScore.textContent = anime.score ? anime.score.toFixed(1) : "—";
  elements.heroFormat.textContent = [anime.format, anime.seasonYear, anime.episodes ? `${anime.episodes} ep` : null]
    .filter(Boolean)
    .join(" · ");
  const rank = state.spotlights.length ? `#${state.spotlightIndex + 1} SPOTLIGHT` : "SPOTLIGHT";
  elements.heroKicker.textContent = anime.status === "RELEASING" ? `${rank} · AIRING` : rank;
  renderGenrePills(elements.heroGenres, anime.genres.slice(0, 3));
  updateHeroSaveButton();
  elements.heroArt.classList.remove("is-loaded");
  const image = safeHttpsUrl(anime.bannerImage || anime.coverImage);
  if (image) {
    elements.heroArt.src = image;
    elements.heroArt.onload = () => elements.heroArt.classList.add("is-loaded");
    elements.heroArt.onerror = () => elements.heroArt.classList.remove("is-loaded");
  } else {
    elements.heroArt.removeAttribute("src");
  }
}

function renderGenrePills(container, genres) {
  container.replaceChildren();
  if (!genres.length) {
    container.hidden = true;
    return;
  }
  genres.forEach((genre) => {
    const pill = document.createElement("span");
    pill.className = "genre-pill";
    pill.textContent = genre;
    container.append(pill);
  });
  container.hidden = false;
}

function updateHeroSaveButton() {
  const anime = state.featured;
  if (!anime) {
    elements.heroSave.hidden = true;
    return;
  }
  const saved = state.savedIds.has(anime.id);
  elements.heroSave.hidden = false;
  elements.heroSave.setAttribute("aria-pressed", String(saved));
  elements.heroSave.querySelector("span").textContent = saved ? "In my list" : "Add to list";
}

function restoreHomeSnapshot() {
  const snapshot = state.homeSnapshot;
  if (!snapshot) return false;
  state.showingSaved = false;
  state.isSearchResults = false;
  state.catalog = snapshot.catalog;
  state.visibleCatalog = snapshot.catalog;
  state.spotlights = snapshot.spotlights;
  state.spotlightIndex = 0;
  state.featured = snapshot.featured;
  if (elements.discoverSection) elements.discoverSection.hidden = false;
  if (elements.homeShelves) elements.homeShelves.hidden = false;
  elements.seasonalSection?.classList.remove("content-section--standalone");
  elements.seasonLabel.textContent = snapshot.seasonLabel;
  elements.sectionTitle.innerHTML = 'Browse the season<span class="heading-dot">.</span>';
  populateGenreFilter(state.catalog);
  populateFormatFilter(state.catalog);
  state.activeFilter = "all";
  state.activeFormat = "all";
  state.activeStatus = "all";
  elements.genreFilter.value = "all";
  elements.formatFilter.value = "all";
  elements.statusFilter.value = "all";
  state.sortBy = "top-rated";
  elements.sortFilter.value = state.sortBy;
  state.visibleCount = 12;
  hideStatus();
  updateListCount();
  updateSearchClear();
  renderFeatured();
  renderSpotlightSwitcher();
  renderShelves();
  applyFilters();
  return true;
}

function prefersReducedMotion() {
  return Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
}

function runViewTransition(applyViewFn, afterRevealFn) {
  const token = ++state.viewTransitionToken;
  const main = elements.mainContent;
  document.body.classList.remove("is-entered", "is-initial-reveal");
  if (!main || prefersReducedMotion()) {
    applyViewFn();
    afterRevealFn?.();
    return;
  }
  main.classList.add("is-view-leaving");
  window.setTimeout(() => {
    if (token !== state.viewTransitionToken) return;
    applyViewFn();
    window.requestAnimationFrame(() => {
      if (token !== state.viewTransitionToken) return;
      main.classList.remove("is-view-leaving");
      afterRevealFn?.();
    });
  }, 165);
}

function getSectionScrollTop(target) {
  if (target !== "seasonal" || !elements.seasonalSection) return 0;
  const topbarHeight = elements.topbar?.getBoundingClientRect().height || 70;
  return Math.max(0, elements.seasonalSection.getBoundingClientRect().top + window.scrollY - topbarHeight - 14);
}

function smoothScrollTo(targetTop, duration = 620) {
  if (state.scrollAnimId) {
    window.cancelAnimationFrame(state.scrollAnimId);
    state.scrollAnimId = 0;
  }
  const dest = Math.max(0, targetTop);
  if (prefersReducedMotion()) {
    window.scrollTo(0, dest);
    return;
  }
  const startTop = window.scrollY;
  const delta = dest - startTop;
  if (Math.abs(delta) < 2) {
    window.scrollTo(0, dest);
    return;
  }
  const startTime = performance.now();
  const stopOnUserInput = () => {
    if (state.scrollAnimId) {
      window.cancelAnimationFrame(state.scrollAnimId);
      state.scrollAnimId = 0;
    }
    cleanup();
  };
  const cleanup = () => {
    window.removeEventListener("wheel", stopOnUserInput);
    window.removeEventListener("touchstart", stopOnUserInput);
  };
  window.addEventListener("wheel", stopOnUserInput, { passive: true, once: true });
  window.addEventListener("touchstart", stopOnUserInput, { passive: true, once: true });

  const step = (now) => {
    const t = Math.min(1, (now - startTime) / duration);
    const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    window.scrollTo(0, startTop + delta * eased);
    if (t < 1) {
      state.scrollAnimId = window.requestAnimationFrame(step);
    } else {
      state.scrollAnimId = 0;
      cleanup();
    }
  };
  state.scrollAnimId = window.requestAnimationFrame(step);
}

function smoothScrollElementBy(container, deltaX, duration = 420) {
  if (!container) return;
  if (prefersReducedMotion()) {
    container.scrollLeft += deltaX;
    return;
  }
  const startLeft = container.scrollLeft;
  const maxLeft = Math.max(0, container.scrollWidth - container.clientWidth);
  const targetLeft = Math.max(0, Math.min(maxLeft, startLeft + deltaX));
  const change = targetLeft - startLeft;
  if (Math.abs(change) < 2) return;
  const startTime = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    container.scrollLeft = startLeft + change * eased;
    if (t < 1) window.requestAnimationFrame(step);
  };
  window.requestAnimationFrame(step);
}

function scrollToNavTarget(target, smooth = true) {
  const useSmooth = smooth && !prefersReducedMotion();
  state.navScrollLockUntil = performance.now() + (useSmooth ? 760 : 120);
  const top = getSectionScrollTop(target);
  if (useSmooth) {
    smoothScrollTo(top, 640);
  } else {
    window.scrollTo({ top, behavior: "auto" });
  }
}

function applyWatchlistView() {
  state.showingSaved = true;
  state.isSearchResults = false;
  if (elements.discoverSection) elements.discoverSection.hidden = true;
  if (elements.homeShelves) elements.homeShelves.hidden = true;
  elements.seasonalSection?.classList.add("content-section--standalone");
  state.activeFilter = "all";
  state.activeFormat = "all";
  state.activeStatus = "all";
  state.sortBy = "top-rated";
  elements.sortFilter.value = "top-rated";
  populateGenreFilter([...state.savedAnimeById.values()]);
  populateFormatFilter([...state.savedAnimeById.values()]);
  elements.genreFilter.value = "all";
  elements.formatFilter.value = "all";
  elements.statusFilter.value = "all";
  state.visibleCount = 12;
  hideStatus();
  elements.sectionTitle.innerHTML = 'Your watchlist<span class="heading-dot">.</span>';
  elements.seasonLabel.textContent = `${state.savedAnimeById.size} SAVED`;
  applyFilters();
  setActiveNav("list");
  updateListCount();
}

function switchToHomeView(target = "discover") {
  clearTimeout(state.searchTimer);
  state.searchController?.abort();
  state.searchController = null;
  closeSearchDropdown();
  elements.searchInput.value = "";
  updateSearchClear();
  setActiveNav(target);

  const needsModeReset = state.showingSaved || state.isSearchResults;
  if (window.location.hash && window.history?.replaceState) {
    window.history.replaceState(null, "", target === "seasonal" ? "#seasonal" : "#discover");
  }

  if (!needsModeReset && state.homeSnapshot) {
    scrollToNavTarget(target, true);
    return;
  }

  runViewTransition(() => {
    if (!restoreHomeSnapshot()) {
      loadHome({ force: true, navTarget: target });
    }
    setActiveNav(target);
    scrollToNavTarget(target, false);
  });
}

function switchToWatchlist() {
  clearTimeout(state.searchTimer);
  state.searchController?.abort();
  state.searchController = null;
  closeSearchDropdown();
  elements.searchInput.value = "";
  updateSearchClear();

  if (state.showingSaved) {
    switchToHomeView("discover");
    return;
  }

  setActiveNav("list");
  runViewTransition(() => {
    applyWatchlistView();
    scrollToNavTarget("list", false);
  });
  if (!state.homeSnapshot) {
    loadHome({ silent: true });
  }
}

function renderCatalog() {
  elements.animeTrack.replaceChildren();
  const isFocusedList = state.showingSaved || state.isSearchResults;
  if (elements.discoverSection) elements.discoverSection.hidden = isFocusedList;
  elements.homeShelves.hidden = isFocusedList;
  elements.seasonalSection?.classList.toggle("content-section--standalone", isFocusedList);
  elements.animeTrack.classList.toggle("anime-track--list", state.viewMode === "list");
  const total = state.visibleCatalog.length;
  const shown = state.visibleCatalog.slice(0, state.visibleCount);
  elements.searchEmpty.hidden = total > 0;
  elements.loadMore.hidden = total <= shown.length;
  if (total > shown.length) {
    elements.loadMoreLabel.textContent = `Show more (${total - shown.length} remaining)`;
  }
  elements.catalogCount.textContent = total
    ? `Showing ${shown.length} of ${total} anime`
    : "0 anime";
  elements.clearFilters.hidden = state.activeFilter === "all"
    && state.activeFormat === "all"
    && state.activeStatus === "all"
    && state.sortBy === "top-rated";

  const fragment = document.createDocumentFragment();
  shown.forEach((anime, index) => {
    fragment.append(createAnimeCard(anime, index));
  });
  elements.animeTrack.append(fragment);
}

function createAnimeCard(anime, index) {
  const card = document.createElement("article");
  card.className = "anime-card";
  card.style.animationDelay = `${Math.min(index, 9) * 38}ms`;

  const posterWrap = document.createElement("div");
  posterWrap.className = "poster-wrap";
  const poster = document.createElement("button");
  poster.className = "card-poster";
  poster.type = "button";
  poster.setAttribute("aria-label", `More about ${anime.title}`);
  poster.addEventListener("click", () => openDetails(anime));

  const image = document.createElement("img");
  image.loading = "lazy";
  image.alt = `${anime.title} poster`;
  image.src = anime.coverImage || "";
  if (!anime.coverImage) {
    image.hidden = true;
    poster.classList.add("poster-missing");
  }
  image.addEventListener("error", () => {
    image.hidden = true;
    poster.classList.add("poster-missing");
  }, { once: true });
  poster.append(image);

  const score = document.createElement("span");
  score.className = "card-score";
  score.innerHTML = `${STAR_SVG}<span>${anime.score ? anime.score.toFixed(1) : "NEW"}</span>`;
  poster.append(score);

  const format = document.createElement("span");
  format.className = "card-format";
  format.textContent = anime.format;
  poster.append(format);

  if (Array.isArray(anime.seasons) && anime.seasons.length > 1) {
    const seasonsBadge = document.createElement("span");
    seasonsBadge.className = "card-seasons-badge";
    seasonsBadge.textContent = `${anime.seasons.length} Seasons`;
    poster.append(seasonsBadge);
  }

  const play = document.createElement("span");
  play.className = "card-play";
  play.setAttribute("aria-hidden", "true");
  play.innerHTML = PLAY_SVG;
  poster.append(play);

  const save = document.createElement("button");
  const saved = state.savedIds.has(anime.id);
  save.className = `save-button${saved ? " is-saved" : ""}`;
  save.type = "button";
  save.innerHTML = BOOKMARK_SVG;
  save.setAttribute("aria-label", `${saved ? "Remove" : "Add"} ${anime.title} ${saved ? "from" : "to"} my list`);
  save.setAttribute("aria-pressed", String(saved));
  save.addEventListener("click", () => {
    toggleSaved(anime);
  });
  posterWrap.append(poster, save);

  const copy = document.createElement("div");
  copy.className = "card-copy";
  const title = document.createElement("h3");
  title.className = "card-title";
  title.textContent = anime.title;
  title.title = anime.title;
  const subtitle = document.createElement("div");
  subtitle.className = "card-subtitle";
  const genres = document.createElement("span");
  genres.className = "card-genres";
  genres.textContent = anime.genres.slice(0, 2).join(" · ") || anime.status || "Anime";
  const episodes = document.createElement("span");
  episodes.textContent = anime.episodes ? `${anime.episodes} ep` : "";
  subtitle.append(genres, episodes);
  const desc = document.createElement("p");
  desc.className = "card-desc";
  desc.textContent = anime.description || "Explore episodes and stream details.";
  copy.append(title, subtitle, desc);
  card.append(posterWrap, copy);
  return card;
}

let shelfRevealObserver = null;

function observeShelfReveals() {
  const shelves = [...elements.shelfList.querySelectorAll(".anime-shelf")];
  if (!shelves.length) return;
  if (prefersReducedMotion() || typeof window.IntersectionObserver !== "function") {
    shelves.forEach((shelf) => shelf.classList.add("is-revealed"));
    return;
  }
  shelfRevealObserver?.disconnect();
  shelfRevealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-revealed");
        shelfRevealObserver?.unobserve(entry.target);
      }
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });

  shelves.forEach((shelf, index) => {
    if (index < 2) shelf.classList.add("is-revealed");
    else shelfRevealObserver.observe(shelf);
  });
}

function renderShelves() {
  const anime = state.catalog;
  const dateKey = getLocalDateKey();
  const feedContext = {
    profile: state.userProfile,
    session: state.sessionModel,
    savedIds: state.savedIds,
    dateKey
  };
  const personalizedItems = buildPersonalizedFeed(anime, feedContext);
  const dailyItems = buildDailyFeed(anime, feedContext);
  const todayLabel = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" });

  const genres = [...new Set(anime.flatMap((item) => item.genres))]
    .map((genre) => ({
      title: genre,
      items: anime.filter((item) => item.genres.includes(genre))
        .sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
    }))
    .sort((a, b) => b.items.length - a.items.length)
    .slice(0, 2);
  const categories = [
    { title: "For you · Session feed", items: personalizedItems },
    { title: `Daily feed · ${todayLabel}`, items: dailyItems },
    { title: "Currently airing", items: anime.filter((item) => item.status === "RELEASING") },
    ...genres.map((genre) => ({ title: `Best in ${genre.title}`, items: genre.items }))
  ].filter((category) => category.items.length);

  elements.shelfList.replaceChildren();
  categories.forEach((category, shelfIndex) => {
    const shelfItems = category.items.slice(0, 12);
    const shelf = document.createElement("section");
    shelf.className = "anime-shelf";

    const heading = document.createElement("div");
    heading.className = "shelf-heading";

    const titleGroup = document.createElement("div");
    titleGroup.className = "shelf-title-group";
    const bar = document.createElement("span");
    bar.className = "heading-bar heading-bar--sm";
    bar.setAttribute("aria-hidden", "true");
    const title = document.createElement("h2");
    title.textContent = category.title;
    const count = document.createElement("span");
    count.className = "shelf-count";
    count.textContent = `${shelfItems.length} titles`;
    titleGroup.append(bar, title, count);

    const controls = document.createElement("div");
    controls.className = "shelf-controls";
    const prevBtn = document.createElement("button");
    prevBtn.className = "shelf-nav-btn";
    prevBtn.type = "button";
    prevBtn.innerHTML = CHEVRON_LEFT_SVG;
    prevBtn.setAttribute("aria-label", `Scroll ${category.title} left`);
    const nextBtn = document.createElement("button");
    nextBtn.className = "shelf-nav-btn";
    nextBtn.type = "button";
    nextBtn.innerHTML = CHEVRON_RIGHT_SVG;
    nextBtn.setAttribute("aria-label", `Scroll ${category.title} right`);
    controls.append(prevBtn, nextBtn);

    heading.append(titleGroup, controls);

    const track = document.createElement("div");
    track.className = "shelf-track";
    shelfItems.forEach((item, index) => {
      const card = createAnimeCard(item, index + shelfIndex);
      track.append(card);
    });

    const syncShelfButtons = () => {
      const maxScroll = track.scrollWidth - track.clientWidth;
      prevBtn.disabled = track.scrollLeft <= 4;
      nextBtn.disabled = maxScroll <= 4 || track.scrollLeft >= maxScroll - 4;
    };
    prevBtn.addEventListener("click", () => {
      smoothScrollElementBy(track, -Math.max(260, track.clientWidth * 0.78), 420);
    });
    nextBtn.addEventListener("click", () => {
      smoothScrollElementBy(track, Math.max(260, track.clientWidth * 0.78), 420);
    });
    track.addEventListener("scroll", syncShelfButtons, { passive: true });
    requestAnimationFrame(syncShelfButtons);

    shelf.append(heading, track);
    elements.shelfList.append(shelf);
  });
  observeShelfReveals();
}

function setCatalog(items, title, label) {
  const normalized = uniqueAnime(items);
  state.catalog = state.isSearchResults ? groupCatalogBySeries(normalized) : normalized;
  state.showingSaved = false;
  state.isSearchResults = true;
  updateListCount();
  state.activeFilter = "all";
  state.activeFormat = "all";
  state.activeStatus = "all";
  state.visibleCount = 12;
  populateGenreFilter(state.catalog);
  populateFormatFilter(state.catalog);
  elements.sectionTitle.textContent = title;
  elements.seasonLabel.textContent = label;
  applyFilters();
  trackInterest({ type: "search", query: title });
}

function populateGenreFilter(anime) {
  const current = state.activeFilter;
  const genres = [...new Set(anime.flatMap((item) => item.genres))].sort((a, b) => a.localeCompare(b));
  elements.genreFilter.replaceChildren(new Option("All genres", "all"));
  genres.forEach((genre) => elements.genreFilter.add(new Option(genre, genre)));
  state.activeFilter = genres.includes(current) ? current : "all";
  elements.genreFilter.value = state.activeFilter;
}

function populateFormatFilter(anime) {
  const formats = [...new Set(anime.map((item) => item.format).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));
  elements.formatFilter.replaceChildren(new Option("All formats", "all"));
  formats.forEach((format) => elements.formatFilter.add(new Option(format, format)));
  if (!formats.includes(state.activeFormat)) state.activeFormat = "all";
  elements.formatFilter.value = state.activeFormat;
}

function applyFilters() {
  const anime = state.showingSaved
    ? [...state.savedAnimeById.values()]
    : state.catalog;
  const modelSorts = new Set(["for-you", "daily", "shuffle"]);
  const filtered = filterAnime(anime, {
    genre: state.activeFilter,
    format: state.activeFormat,
    status: state.activeStatus,
    sortBy: modelSorts.has(state.sortBy) ? "relevance" : state.sortBy
  });

  const feedContext = {
    profile: state.userProfile,
    session: state.sessionModel,
    savedIds: state.savedIds,
    dateKey: getLocalDateKey()
  };

  if (state.sortBy === "for-you") {
    state.visibleCatalog = buildPersonalizedFeed(filtered, feedContext);
  } else if (state.sortBy === "daily") {
    state.visibleCatalog = buildDailyFeed(filtered, feedContext);
  } else if (state.sortBy === "shuffle") {
    state.visibleCatalog = shuffleCatalog(filtered, state.shuffleSeed);
  } else {
    state.visibleCatalog = filtered;
  }
  renderCatalog();
}

function reshuffleCatalog(animate = true) {
  state.shuffleSeed = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  state.sortBy = "shuffle";
  elements.sortFilter.value = "shuffle";
  state.visibleCount = 12;
  if (elements.shuffleNowBtn && !prefersReducedMotion()) {
    elements.shuffleNowBtn.classList.remove("is-spinning");
    void elements.shuffleNowBtn.offsetWidth;
    elements.shuffleNowBtn.classList.add("is-spinning");
  }
  if (animate && elements.animeTrack && !prefersReducedMotion()) {
    elements.animeTrack.classList.add("is-shuffling");
    window.setTimeout(() => {
      applyFilters();
      window.requestAnimationFrame(() => elements.animeTrack.classList.remove("is-shuffling"));
    }, 150);
    return;
  }
  applyFilters();
}

function syncAutoShuffleTimer() {
  window.clearInterval(state.autoShuffleTimer);
  state.autoShuffleTimer = 0;
  elements.autoShuffleToggle?.setAttribute("aria-pressed", String(state.autoShuffle));
  if (!state.autoShuffle) return;
  state.autoShuffleTimer = window.setInterval(() => {
    const modalOpen = !elements.detailModal.hidden || !elements.playerModal.hidden;
    if (modalOpen || state.showingSaved || state.isCatalogHovered || state.sortBy !== "shuffle") return;
    reshuffleCatalog(true);
  }, 30_000);
}

function closeSearchDropdown() {
  elements.searchDropdown.hidden = true;
  elements.searchInput.setAttribute("aria-expanded", "false");
  state.dropdownActiveIndex = -1;
}

function renderSearchDropdown(query, items, isLoading = false) {
  elements.searchDropdown.hidden = false;
  elements.searchInput.setAttribute("aria-expanded", "true");
  elements.searchDropdownQuery.textContent = isLoading ? `Searching “${query}”…` : `Results for “${query}”`;
  elements.searchDropdownCount.textContent = isLoading ? "" : `${items.length} found`;
  elements.searchDropdownList.replaceChildren();
  state.dropdownActiveIndex = -1;

  if (isLoading) {
    elements.searchDropdownAll.hidden = true;
    const msg = document.createElement("div");
    msg.className = "search-dropdown-empty";
    msg.textContent = "Searching catalog…";
    elements.searchDropdownList.append(msg);
    return;
  }

  if (!items.length) {
    elements.searchDropdownAll.hidden = true;
    const msg = document.createElement("div");
    msg.className = "search-dropdown-empty";
    msg.textContent = `No anime matched “${query}”.`;
    elements.searchDropdownList.append(msg);
    return;
  }

  const grouped = groupCatalogBySeries(items);
  const fragment = document.createDocumentFragment();
  grouped.slice(0, 6).forEach((anime, index) => {
    const row = document.createElement("button");
    row.type = "button";
    row.className = "search-result-row";
    row.setAttribute("role", "option");
    row.dataset.index = String(index);

    const img = document.createElement("img");
    img.className = "search-result-thumb";
    img.src = anime.coverImage || "";
    img.alt = "";
    img.loading = "lazy";
    img.onerror = () => {
      img.style.visibility = "hidden";
    };

    const info = document.createElement("div");
    info.className = "search-result-info";
    const title = document.createElement("div");
    title.className = "search-result-title";
    title.textContent = anime.title;

    const meta = document.createElement("div");
    meta.className = "search-result-meta";
    if (anime.score) {
      const score = document.createElement("span");
      score.className = "search-result-score";
      score.textContent = `★ ${anime.score.toFixed(1)}`;
      meta.append(score);
    }
    const details = [anime.format, anime.seasonYear, anime.episodes ? `${anime.episodes} ep` : null]
      .filter(Boolean)
      .join(" · ");
    if (details) {
      const span = document.createElement("span");
      span.textContent = details;
      meta.append(span);
    }
    info.append(title, meta);

    const badge = document.createElement("span");
    badge.className = "search-result-badge";
    badge.textContent = anime.seasons?.length > 1
      ? `${anime.seasons.length} Seasons`
      : (anime.status === "RELEASING" ? "Airing" : (anime.format || "TV"));

    row.append(img, info, badge);
    row.addEventListener("click", () => {
      closeSearchDropdown();
      openDetails(anime);
    });
    fragment.append(row);
  });

  elements.searchDropdownList.append(fragment);
  elements.searchDropdownAll.hidden = false;
  elements.searchDropdownAll.querySelector("span").textContent = `View all results for “${query}” (${items.length})`;
}

function updateDropdownHighlight() {
  const rows = elements.searchDropdownList.querySelectorAll(".search-result-row");
  rows.forEach((row, index) => {
    const active = index === state.dropdownActiveIndex;
    row.classList.toggle("is-active", active);
    if (active) row.scrollIntoView({ block: "nearest" });
  });
}

async function fetchSearchDropdown(query) {
  if (state.searchController) state.searchController.abort();
  state.searchController = new AbortController();
  renderSearchDropdown(query, [], true);
  try {
    const result = await apiGet(`/api/search?q=${encodeURIComponent(query)}`, { signal: state.searchController.signal });
    const items = uniqueAnime(Array.isArray(result.results) ? result.results.map(normalizeAnime).filter(Boolean) : []);
    state.dropdownQuery = query;
    state.dropdownResults = items;
    if (elements.searchInput.value.trim() === query) {
      renderSearchDropdown(query, items, false);
    }
  } catch (error) {
    if (error.name === "AbortError") return;
    console.error("Live search failed.", error);
    elements.searchDropdownList.innerHTML = '<div class="search-dropdown-empty">Search is temporarily unavailable.</div>';
    elements.searchDropdownAll.hidden = true;
  }
}

function applyFullSearchResults(query, items) {
  state.homeController?.abort();
  state.homeController = null;
  closeSearchDropdown();
  runViewTransition(() => {
    state.showingSaved = false;
    state.isSearchResults = true;
    state.sortBy = "relevance";
    elements.sortFilter.value = state.sortBy;
    setActiveNav("seasonal");
    setCatalog(items, "Search results", `${items.length} TITLES FOR “${query.toUpperCase()}”`);
    elements.sectionTitle.innerHTML = 'Search results<span class="heading-dot">.</span>';
    scrollToNavTarget("list", false);
  });
}

async function searchAnime(query) {
  if (state.dropdownQuery === query && state.dropdownResults.length) {
    applyFullSearchResults(query, state.dropdownResults);
    return;
  }
  state.homeController?.abort();
  state.homeController = null;
  state.showingSaved = false;
  state.isSearchResults = true;
  if (elements.discoverSection) elements.discoverSection.hidden = true;
  elements.homeShelves.hidden = true;
  elements.seasonalSection?.classList.add("content-section--standalone");
  if (state.searchController) state.searchController.abort();
  state.searchController = new AbortController();
  hideStatus();
  setActiveNav("seasonal");
  elements.seasonLabel.textContent = `SEARCHING FOR “${query.toUpperCase()}”`;
  elements.sectionTitle.innerHTML = 'Search results<span class="heading-dot">.</span>';
  elements.animeTrack.replaceChildren(...Array.from({ length: 6 }, () => {
    const skeleton = document.createElement("div");
    skeleton.className = "skeleton-card";
    skeleton.setAttribute("aria-hidden", "true");
    skeleton.innerHTML = "<span></span><i></i><i></i>";
    return skeleton;
  }));
  elements.searchEmpty.hidden = true;
  closeSearchDropdown();
  scrollToNavTarget("list", true);
  try {
    const result = await apiGet(`/api/search?q=${encodeURIComponent(query)}`, { signal: state.searchController.signal });
    const items = uniqueAnime(Array.isArray(result.results) ? result.results.map(normalizeAnime).filter(Boolean) : []);
    state.dropdownQuery = query;
    state.dropdownResults = items;
    applyFullSearchResults(query, items);
  } catch (error) {
    if (error.name === "AbortError") return;
    console.error("Anime search failed.", error);
    state.catalog = [];
    state.visibleCatalog = [];
    state.isSearchResults = true;
    renderCatalog();
    elements.searchEmpty.hidden = true;
    showStatus("Search is unavailable right now. Please try again.", true);
  }
}

function goHome(event) {
  if (event) event.preventDefault();
  clearTimeout(state.searchTimer);
  state.searchController?.abort();
  state.searchController = null;
  state.dropdownResults = [];
  state.dropdownQuery = "";
  closeModal(elements.playerModal);
  closeModal(elements.detailModal);
  switchToHomeView("discover");
}

async function fetchSeriesSeasons(anime) {
  if (!anime) return [];
  const key = extractSeriesKey(anime.title);
  if (key.length < 3) return [anime];

  if (state.seriesCache.has(key)) {
    return groupSeriesSeasons(state.seriesCache.get(key), anime);
  }

  const baseTitle = extractBaseTitle(anime.title) || anime.title;
  let searchItems = [];
  try {
    const result = await apiGet(`/api/search?q=${encodeURIComponent(baseTitle)}`);
    searchItems = Array.isArray(result.results) ? result.results.map(normalizeAnime).filter(Boolean) : [];
  } catch (error) {
    console.warn("Could not load related seasons.", error);
  }

  const combined = [
    ...(Array.isArray(anime.seasons) ? anime.seasons : []),
    ...state.catalog,
    ...searchItems
  ];
  const seasons = groupSeriesSeasons(combined, anime);
  state.seriesCache.set(key, seasons);
  return seasons;
}

function renderSeasonsStrip(container, wrap, seasons, currentAnime, onSelect, countEl = null) {
  container.replaceChildren();
  if (!Array.isArray(seasons) || seasons.length <= 1) {
    wrap.hidden = true;
    return;
  }
  wrap.hidden = false;
  if (countEl) {
    countEl.textContent = `${seasons.length} entries`;
  }
  const fragment = document.createDocumentFragment();
  seasons.forEach((seasonAnime) => {
    const btn = document.createElement("button");
    btn.type = "button";
    const active = seasonAnime.id === currentAnime.id;
    btn.className = `season-chip${active ? " is-current" : ""}`;
    btn.setAttribute("aria-pressed", String(active));
    btn.title = seasonAnime.title;

    const label = document.createElement("span");
    label.textContent = seasonAnime.seasonLabel || seasonAnime.title;
    btn.append(label);

    if (seasonAnime.episodes) {
      const ep = document.createElement("span");
      ep.className = "season-chip-ep";
      ep.textContent = `${seasonAnime.episodes}ep`;
      btn.append(ep);
    }

    btn.addEventListener("click", () => {
      if (seasonAnime.id !== state.activeAnime?.id) {
        onSelect(seasonAnime);
      }
    });
    fragment.append(btn);
  });
  container.append(fragment);
}

function populateDetailContent(anime) {
  state.activeAnime = anime;
  elements.detailArt.src = anime.bannerImage || anime.coverImage || "";
  elements.detailArt.hidden = !anime.bannerImage && !anime.coverImage;
  if (anime.coverImage) {
    elements.detailPoster.src = anime.coverImage;
    elements.detailPoster.alt = `${anime.title} poster`;
    elements.detailPoster.hidden = false;
    elements.detailPoster.onerror = () => {
      elements.detailPoster.hidden = true;
    };
  } else {
    elements.detailPoster.hidden = true;
    elements.detailPoster.removeAttribute("src");
  }
  elements.detailTitle.textContent = anime.title;
  elements.detailDescription.textContent = anime.description || "No synopsis available.";
  elements.detailMeta.replaceChildren();
  [anime.score ? `★ ${anime.score.toFixed(1)}` : null, anime.format, anime.seasonYear, anime.status, anime.episodes ? `${anime.episodes} episodes` : null]
    .filter(Boolean)
    .forEach((value) => {
      const meta = document.createElement("span");
      meta.textContent = value;
      elements.detailMeta.append(meta);
    });
  renderGenrePills(elements.detailGenres, anime.genres.slice(0, 5));
  updateSaveButton();
  elements.episodeCount.textContent = "Loading";
  elements.episodeList.innerHTML = '<p class="inline-loading">Finding episodes…</p>';

  fetchEpisodes(anime).then((episodes) => {
    if (state.activeAnime?.id !== anime.id || elements.detailModal.hidden) return;
    state.episodes = episodes;
    state.episodesAnimeId = anime.id;
    renderEpisodes(episodes, elements.episodeList, anime, false);
    elements.episodeCount.textContent = `${episodes.length} ${episodes.length === 1 ? "episode" : "episodes"}`;
  }).catch((error) => {
    if (state.activeAnime?.id !== anime.id || elements.detailModal.hidden) return;
    console.error("Could not load anime episodes.", error);
    elements.episodeCount.textContent = "Unavailable";
    elements.episodeList.innerHTML = '<p class="inline-loading">Episodes could not be loaded. Please try again later.</p>';
  });
}

function openDetails(anime) {
  state.lastFocusedElement = document.activeElement;
  trackInterest({ type: "detail", anime });
  elements.detailSeasonsWrap.hidden = true;
  populateDetailContent(anime);
  showModal(elements.detailModal);
  elements.detailModal.querySelector(".modal-close").focus();

  const onSelectSeason = (seasonAnime) => {
    populateDetailContent(seasonAnime);
    const key = extractSeriesKey(seasonAnime.title);
    const cached = state.seriesCache.get(key) || [];
    renderSeasonsStrip(elements.detailSeasons, elements.detailSeasonsWrap, cached, seasonAnime, onSelectSeason, elements.detailSeasonsCount);
  };

  if (Array.isArray(anime.seasons) && anime.seasons.length > 1) {
    renderSeasonsStrip(elements.detailSeasons, elements.detailSeasonsWrap, anime.seasons, anime, onSelectSeason, elements.detailSeasonsCount);
  }
  fetchSeriesSeasons(anime).then((seasons) => {
    if (state.activeAnime?.id !== anime.id || elements.detailModal.hidden) return;
    renderSeasonsStrip(elements.detailSeasons, elements.detailSeasonsWrap, seasons, anime, onSelectSeason, elements.detailSeasonsCount);
  });
}

function updateSaveButton() {
  if (!state.activeAnime) return;
  const saved = state.savedIds.has(state.activeAnime.id);
  elements.detailSave.querySelector("span").textContent = saved ? "In my list" : "Add to my list";
  elements.detailSave.setAttribute("aria-pressed", String(saved));
}

function toggleSaved(anime) {
  const adding = !state.savedIds.has(anime.id);
  if (!adding) {
    state.savedIds.delete(anime.id);
    state.savedAnimeById.delete(anime.id);
    showToast("Removed from your list.");
  } else {
    state.savedIds.add(anime.id);
    state.savedAnimeById.set(anime.id, anime);
    showToast("Added to your list.");
  }
  trackInterest({ type: adding ? "save" : "unsave", anime });
  persistSavedAnime();
  updateListCount();
  updateHeroSaveButton();
  updateWatchSaveButton();
  if (!state.showingSaved && !state.isSearchResults) renderShelves();
  renderCatalog();
  if (state.activeAnime?.id === anime.id) updateSaveButton();
  if (state.showingSaved) applyFilters();
}

function updateWatchSaveButton() {
  const anime = state.activeAnime;
  if (!anime) return;
  const saved = state.savedIds.has(anime.id);
  elements.watchSave.setAttribute("aria-pressed", String(saved));
  elements.watchSave.querySelector("span").textContent = saved ? "In watchlist" : "Add to list";
}

function updateListCount() {
  elements.listCount.textContent = String(state.savedIds.size);
  elements.listCount.classList.toggle("has-items", state.savedIds.size > 0);
  elements.listButton.setAttribute("aria-pressed", String(state.showingSaved));
  window.requestAnimationFrame(updateNavIndicator);
}

function updateNavIndicator() {
  const nav = elements.mainNav;
  const indicator = elements.navIndicator;
  if (!nav || !indicator) return;
  const activeLink = nav.querySelector(".nav-link--active");
  if (!activeLink || !activeLink.offsetWidth) {
    indicator.classList.remove("is-ready");
    return;
  }
  nav.classList.add("has-indicator");
  indicator.style.width = `${activeLink.offsetWidth}px`;
  indicator.style.transform = `translateX(${activeLink.offsetLeft}px)`;
  indicator.classList.add("is-ready");
}

function setActiveNav(target) {
  state.activeNav = target;
  document.querySelectorAll("[data-nav]").forEach((link) => {
    link.classList.toggle("nav-link--active", link.dataset.nav === target);
  });
  updateNavIndicator();
}

function updateSearchClear() {
  elements.searchClearBtn.hidden = elements.searchInput.value.length === 0;
}

async function fetchEpisodes(anime) {
  const params = new URLSearchParams({ source: state.activeSource });
  if (anime.anilistId) params.set("anilistId", String(anime.anilistId));
  else if (anime.malId) params.set("malId", String(anime.malId));
  else throw new Error("This title is missing an anime identifier.");

  const result = await apiGet(`/api/episodes?${params}`);
  if (!Array.isArray(result.episodes)) throw new Error("The anime service returned no episode list.");
  return result.episodes;
}

function renderEpisodes(episodes, container, anime, inPlayer) {
  container.replaceChildren();
  if (!episodes.length) {
    const message = document.createElement("p");
    message.className = "inline-loading";
    message.textContent = "No episodes are available for this title yet.";
    container.append(message);
    return;
  }
  const fragment = document.createDocumentFragment();
  episodes.forEach((episode) => {
    const number = Number(episode.num);
    const button = document.createElement("button");
    button.className = `episode-row${inPlayer && number === state.activeEpisode ? " is-current" : ""}`;
    button.type = "button";
    const episodeNumber = document.createElement("span");
    episodeNumber.className = "episode-number";
    episodeNumber.textContent = String(number);
    const title = document.createElement("span");
    title.className = "episode-title";
    title.textContent = episode.title || `Episode ${number}`;
    const play = document.createElement("span");
    play.className = "episode-play";
    play.innerHTML = PLAY_SVG;
    play.setAttribute("aria-hidden", "true");
    button.append(episodeNumber, title, play);
    button.addEventListener("click", () => {
      if (inPlayer) {
        switchEpisode(number);
      } else {
        const returnFocus = state.lastFocusedElement;
        closeModal(elements.detailModal);
        startPlayback(anime, number, returnFocus);
      }
    });
    fragment.append(button);
  });
  container.append(fragment);
}

function renderWatchSidebar(anime) {
  elements.playerCrumbFormat.textContent = anime.format || "TV";
  elements.playerCrumbTitle.textContent = anime.title;
  elements.playerCrumbEp.textContent = `Ep ${state.activeEpisode} · ${state.activeType.toUpperCase()}`;
  elements.watchEpisodeLabel.textContent = `Episode ${state.activeEpisode} · ${state.activeType.toUpperCase()}`;
  elements.playerTitle.textContent = anime.title;

  if (anime.coverImage) {
    elements.watchPoster.src = anime.coverImage;
    elements.watchPoster.alt = `${anime.title} poster`;
    elements.watchPoster.hidden = false;
    elements.watchPoster.onerror = () => {
      elements.watchPoster.hidden = true;
    };
  } else {
    elements.watchPoster.hidden = true;
    elements.watchPoster.removeAttribute("src");
  }

  elements.watchBadges.replaceChildren();
  [
    anime.score ? { text: `★ ${anime.score.toFixed(1)}`, cls: "watch-badge watch-badge--accent" } : null,
    anime.episodes ? { text: `${anime.episodes} ep`, cls: "watch-badge watch-badge--mint" } : null,
    anime.format ? { text: anime.format, cls: "watch-badge" } : null
  ].filter(Boolean).forEach(({ text, cls }) => {
    const badge = document.createElement("span");
    badge.className = cls;
    badge.textContent = text;
    elements.watchBadges.append(badge);
  });

  elements.watchDescription.textContent = anime.description || "No synopsis available.";
  elements.watchFacts.replaceChildren();
  [
    ["Status", anime.status === "RELEASING" ? "Airing" : (anime.status === "FINISHED" ? "Completed" : anime.status)],
    ["Format", anime.format],
    ["Year", anime.seasonYear ? String(anime.seasonYear) : ""],
    ["Genres", anime.genres.slice(0, 3).join(", ")]
  ].filter(([, value]) => Boolean(value)).forEach(([label, value]) => {
    const row = document.createElement("div");
    row.className = "watch-fact-row";
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = value;
    row.append(dt, dd);
    elements.watchFacts.append(row);
  });
  updateWatchSaveButton();
}

const EPISODE_CHUNK_SIZE = 100;

function renderPlayerEpisodes() {
  const episodes = state.episodes;
  const anime = state.activeAnime;
  const container = elements.playerEpisodeList;
  container.replaceChildren();
  container.classList.toggle("player-episode-list--grid", state.episodeViewMode === "grid");

  if (!episodes.length) {
    elements.episodeRangeSelect.hidden = true;
    const message = document.createElement("p");
    message.className = "inline-loading";
    message.textContent = "No episodes are available for this title yet.";
    container.append(message);
    return;
  }

  const totalChunks = Math.ceil(episodes.length / EPISODE_CHUNK_SIZE);
  if (totalChunks > 1) {
    elements.episodeRangeSelect.hidden = false;
    elements.episodeRangeSelect.replaceChildren();
    for (let i = 0; i < totalChunks; i += 1) {
      const slice = episodes.slice(i * EPISODE_CHUNK_SIZE, (i + 1) * EPISODE_CHUNK_SIZE);
      const firstNum = slice[0]?.num ?? i * EPISODE_CHUNK_SIZE + 1;
      const lastNum = slice[slice.length - 1]?.num ?? (i + 1) * EPISODE_CHUNK_SIZE;
      elements.episodeRangeSelect.add(new Option(`${firstNum}–${lastNum}`, String(i)));
    }
    if (state.episodeRangeIndex >= totalChunks) state.episodeRangeIndex = 0;
    elements.episodeRangeSelect.value = String(state.episodeRangeIndex);
  } else {
    state.episodeRangeIndex = 0;
    elements.episodeRangeSelect.hidden = true;
  }

  const start = state.episodeRangeIndex * EPISODE_CHUNK_SIZE;
  const visibleEpisodes = episodes.slice(start, start + EPISODE_CHUNK_SIZE);
  const fragment = document.createDocumentFragment();

  if (state.episodeViewMode === "grid") {
    visibleEpisodes.forEach((episode) => {
      const number = Number(episode.num);
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = `ep-tile${number === state.activeEpisode ? " is-current" : ""}`;
      tile.textContent = String(number);
      tile.title = episode.title || `Episode ${number}`;
      tile.setAttribute("aria-label", `Episode ${number}${episode.title ? `: ${episode.title}` : ""}`);
      tile.addEventListener("click", () => switchEpisode(number));
      fragment.append(tile);
    });
    container.append(fragment);
  } else {
    renderEpisodes(visibleEpisodes, container, anime, true);
  }
}

async function switchEpisode(episodeNumber) {
  if (!state.activeAnime) return;
  state.activeEpisode = episodeNumber;
  const epIndex = state.episodes.findIndex((ep) => Number(ep.num) === episodeNumber);
  if (epIndex >= 0) {
    state.episodeRangeIndex = Math.floor(epIndex / EPISODE_CHUNK_SIZE);
  }
  renderPlayerEpisodes();
  updateEpisodeNavButtons();
  const activeItem = elements.playerEpisodeList.querySelector(".is-current");
  activeItem?.scrollIntoView({ block: "nearest" });
  await loadStream();
}

async function startPlayback(anime, episodeNumber = 1, returnFocus = null) {
  const playbackRequestId = ++state.playbackRequestId;
  state.activeAnime = anime;
  state.activeEpisode = episodeNumber;
  state.lastFocusedElement = returnFocus || document.activeElement;
  trackInterest({ type: "play", anime });
  renderWatchSidebar(anime);
  syncAudioPills();
  elements.watchSeasonsWrap.hidden = true;
  const onSelectWatchSeason = (seasonAnime) => startPlayback(seasonAnime, 1, state.lastFocusedElement);
  fetchSeriesSeasons(anime).then((seasons) => {
    if (state.activeAnime?.id !== anime.id || elements.playerModal.hidden) return;
    renderSeasonsStrip(elements.watchSeasons, elements.watchSeasonsWrap, seasons, anime, onSelectWatchSeason);
  });
  elements.playerLoading.hidden = false;
  elements.playerLoading.querySelector("p").textContent = "Finding the best stream…";
  elements.playerError.hidden = true;
  resetCustomPlayerUi();
  elements.videoPlayer.hidden = true;
  elements.embedPlayer.hidden = true;
  resetQualitySelect("Loading…");
  resetCaptionSelect("Loading…");
  state.servers = [];
  state.activeServerIndex = 0;
  elements.serverPills.replaceChildren();
  elements.playerEpisodeList.classList.remove("player-episode-list--grid");
  elements.playerEpisodeList.innerHTML = '<p class="inline-loading">Loading episodes…</p>';
  updateEpisodeNavButtons();
  showModal(elements.playerModal);
  elements.playerModal.querySelector(".modal-close").focus();
  destroyHls();
  elements.videoPlayer.pause();
  elements.videoPlayer.removeAttribute("src");
  elements.videoPlayer.load();
  elements.embedPlayer.removeAttribute("src");

  try {
    if (state.episodesAnimeId !== anime.id) {
      state.episodes = await fetchEpisodes(anime);
      state.episodesAnimeId = anime.id;
    }
    if (state.activeAnime?.id !== anime.id || elements.playerModal.hidden) return;
    const epIndex = state.episodes.findIndex((ep) => Number(ep.num) === episodeNumber);
    state.episodeRangeIndex = epIndex >= 0 ? Math.floor(epIndex / EPISODE_CHUNK_SIZE) : 0;
    elements.playerEpisodeCount.textContent = String(state.episodes.length);
    renderPlayerEpisodes();
    updateEpisodeNavButtons();
    if (playbackRequestId !== state.playbackRequestId) return;
    await loadStream();
  } catch (error) {
    if (playbackRequestId !== state.playbackRequestId || elements.playerModal.hidden) return;
    console.error("Could not start anime playback.", error);
    showPlayerError(error.message || "The stream could not be loaded.");
  }
}

function watchIdentifier(anime) {
  if (anime.anilistId) return String(anime.anilistId);
  if (anime.malId) return `mal-${anime.malId}`;
  throw new Error("This title is missing an anime identifier.");
}

function syncAudioPills() {
  elements.audioPills.querySelectorAll("[data-audio]").forEach((btn) => {
    const active = btn.dataset.audio === state.activeType;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
}

function syncServerPills(activeServerName) {
  elements.serverPills.querySelectorAll("[data-server]").forEach((btn) => {
    const active = btn.dataset.server === activeServerName;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
}

async function loadStream() {
  const anime = state.activeAnime;
  if (!anime) return;
  const playbackRequestId = ++state.playbackRequestId;
  const requestedType = state.activeType;
  syncAudioPills();
  elements.playerCrumbEp.textContent = `Ep ${state.activeEpisode} · ${requestedType.toUpperCase()}`;
  elements.watchEpisodeLabel.textContent = `Episode ${state.activeEpisode} · ${requestedType.toUpperCase()}`;
  elements.playerLoading.hidden = false;
  elements.playerLoading.querySelector("p").textContent = `Finding ${requestedType.toUpperCase()} stream…`;
  elements.playerError.hidden = true;
  resetCustomPlayerUi();
  elements.videoPlayer.hidden = true;
  elements.embedPlayer.hidden = true;
  resetQualitySelect("Loading…");
  resetCaptionSelect("Loading…");
  state.servers = [];
  state.activeServerIndex = 0;
  elements.serverPills.replaceChildren();
  destroyHls();
  elements.videoPlayer.pause();
  elements.videoPlayer.removeAttribute("src");
  elements.videoPlayer.load();
  elements.embedPlayer.removeAttribute("src");

  const params = new URLSearchParams({
    ep: String(state.activeEpisode),
    type: requestedType,
    source: state.activeSource
  });
  if (anime.anilistId) params.set("anilistId", String(anime.anilistId));
  else params.set("malId", anime.malId);
  try {
    const response = await apiGet(`/api/servers?${params}`);
    if (playbackRequestId !== state.playbackRequestId || elements.playerModal.hidden) return;
    const servers = Array.isArray(response.servers) ? response.servers : [];
    if (!servers.length) {
      throw new Error(requestedType === "dub"
        ? `Dub isn't available for Episode ${state.activeEpisode} yet. Switch to SUB to watch.`
        : "No stream servers are available for this episode.");
    }
    const initialServer = populateServerSelect(servers);
    await loadServer(initialServer, playbackRequestId);
  } catch (error) {
    if (playbackRequestId !== state.playbackRequestId || elements.playerModal.hidden) return;
    console.error("Could not find a stream for this episode.", error);
    showPlayerError(error.message || "No stream could be found for this episode.");
  }
}

function populateServerSelect(servers) {
  state.servers = servers;
  const preferredIdx = state.preferredServer
    ? servers.findIndex((server) => server.name === state.preferredServer)
    : -1;
  state.activeServerIndex = preferredIdx >= 0 ? preferredIdx : 0;
  elements.serverPills.replaceChildren();
  servers.forEach((server, index) => {
    const active = index === state.activeServerIndex;
    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = `pill-choice${active ? " is-active" : ""}`;
    pill.dataset.server = server.name;
    pill.textContent = server.name;
    pill.setAttribute("aria-pressed", String(active));
    pill.addEventListener("click", () => {
      state.activeServerIndex = index;
      state.preferredServer = server.name;
      persistPreferredServer(server.name);
      syncServerPills(server.name);
      loadServer(server.name);
    });
    elements.serverPills.append(pill);
  });
  return servers[state.activeServerIndex].name;
}

async function loadServer(serverName, playbackRequestId = ++state.playbackRequestId) {
  const anime = state.activeAnime;
  if (!anime) return;
  const serverIndex = state.servers.findIndex((item) => item.name === serverName);
  if (serverIndex >= 0) state.activeServerIndex = serverIndex;
  syncServerPills(serverName);
  destroyHls();
  resetCustomPlayerUi();
  elements.videoPlayer.hidden = true;
  elements.embedPlayer.hidden = true;
  elements.videoPlayer.pause();
  elements.videoPlayer.removeAttribute("src");
  elements.videoPlayer.load();
  elements.embedPlayer.removeAttribute("src");
  resetQualitySelect("Loading…");
  resetCaptionSelect("Loading…");
  elements.playerLoading.hidden = false;
  elements.playerLoading.querySelector("p").textContent = `Connecting to ${serverName}…`;
  elements.playerError.hidden = true;

  try {
    const identifier = encodeURIComponent(watchIdentifier(anime));
    const type = encodeURIComponent(state.activeType);
    const source = encodeURIComponent(state.activeSource);
    const server = encodeURIComponent(serverName);
    const result = await apiGet(`/api/watch/${source}/${identifier}/${state.activeEpisode}/${type}?server=${server}`);
    if (playbackRequestId !== state.playbackRequestId || elements.playerModal.hidden) return;
    const streamUrl = safeStreamUrl(result.hlsProxyUrl) || safeStreamUrl(result.m3u8);
    if (streamUrl) {
      playHls(streamUrl, result.embedUrl, playbackRequestId, result.subtitles);
    } else if (result.embedUrl) {
      if (!playEmbed(result.embedUrl)) {
        throw new Error("This server returned its homepage instead of an episode player. Select another server.");
      }
    } else {
      throw new Error(result.note || "This server did not return a playable stream.");
    }
    if (result.note) showToast(result.note);
  } catch (error) {
    if (playbackRequestId !== state.playbackRequestId || elements.playerModal.hidden) return;
    console.error("Could not load the selected stream server.", error);
    showPlayerError(error.message || "This stream could not be loaded.");
  }
}

function playHls(url, fallbackUrl, playbackRequestId, subtitles) {
  const streamUrl = safeStreamUrl(url);
  if (!streamUrl) {
    if (!playEmbed(fallbackUrl)) {
      showPlayerError("This server did not return a valid stream or an episode player. Try another server.");
    }
    return;
  }
  populateCaptionTracks(subtitles);
  elements.playerLoading.hidden = true;
  elements.videoPlayer.hidden = false;
  elements.customPlayerUi.hidden = false;
  syncPlayerPlayState();
  syncPlayerProgress();
  syncPlayerVolume();

  if (window.Hls && window.Hls.isSupported()) {
    state.hlsInstance = new window.Hls({ enableWorker: true, lowLatencyMode: true });
    const hls = state.hlsInstance;
    const updateQualityOptions = () => {
      if (playbackRequestId === state.playbackRequestId && !elements.playerModal.hidden) {
        populateQualitySelect(hls);
      }
    };
    const syncHlsAudioTrack = () => {
      if (state.activeType === "dub" && Array.isArray(hls.audioTracks) && hls.audioTracks.length > 1) {
        const engIdx = hls.audioTracks.findIndex((track) => /eng|english/i.test(`${track.name || ""} ${track.lang || ""}`));
        if (engIdx >= 0 && hls.audioTrack !== engIdx) hls.audioTrack = engIdx;
      }
    };
    hls.on(window.Hls.Events.LEVELS_UPDATED, updateQualityOptions);
    hls.on(window.Hls.Events.AUDIO_TRACKS_UPDATED, syncHlsAudioTrack);
    hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
      if (playbackRequestId !== state.playbackRequestId || elements.playerModal.hidden) return;
      updateQualityOptions();
      syncHlsAudioTrack();
      elements.videoPlayer.play().catch(() => showToast("Press play when you're ready."));
    });
    hls.on(window.Hls.Events.ERROR, (_event, data) => {
      if (playbackRequestId !== state.playbackRequestId || elements.playerModal.hidden) return;
      if (data.fatal && !playEmbed(fallbackUrl)) {
        showPlayerError("Browser playback failed. The provider fallback is a homepage, not an episode player.");
      }
    });
    hls.loadSource(streamUrl);
    hls.attachMedia(elements.videoPlayer);
  } else if (elements.videoPlayer.canPlayType("application/vnd.apple.mpegurl")) {
    resetQualitySelect("Auto (browser)");
    elements.videoPlayer.src = streamUrl;
    elements.videoPlayer.play().catch(() => showToast("Press play when you're ready."));
  } else if (fallbackUrl) {
    if (!playEmbed(fallbackUrl)) {
      showPlayerError("This browser can't play this HLS stream, and its fallback is not an episode player.");
    }
  } else {
    showPlayerError("This browser can't play this stream format. Try a different server.");
  }
}

function resetQualitySelect(label) {
  elements.qualitySelect.replaceChildren(new Option(label, ""));
  elements.qualitySelect.disabled = true;
}

function resetCaptionSelect(label) {
  state.captionTracks = [];
  elements.vpCaptions.replaceChildren();
  elements.vpCaptions.hidden = true;
  elements.captionPill.classList.remove("is-active");
  elements.videoPlayer.removeAttribute("crossorigin");
  elements.videoPlayer.querySelectorAll("track[data-managed-caption]").forEach((track) => track.remove());
  elements.captionSelect.replaceChildren(new Option(label, ""));
  elements.captionSelect.disabled = true;
}

function renderActiveCaptions() {
  const selected = elements.captionSelect.value === "off" || elements.captionSelect.disabled
    ? -1
    : Number(elements.captionSelect.value);
  const activeTrack = selected >= 0 ? state.captionTracks[selected]?.track : null;
  const cues = activeTrack?.activeCues;
  elements.vpCaptions.replaceChildren();
  if (!cues || !cues.length) {
    elements.vpCaptions.hidden = true;
    return;
  }
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < cues.length; i += 1) {
    const rawText = (typeof cues[i].getCueAsHTML === "function"
      ? cues[i].getCueAsHTML().textContent
      : String(cues[i].text || "").replace(/<[^>]+>/g, ""))
      .replace(/\{\\[^}]+\}/g, "")
      .trim();
    if (!rawText) continue;
    rawText.split(/\r?\n/).forEach((lineText) => {
      const cleaned = lineText.trim();
      if (!cleaned) return;
      const line = document.createElement("span");
      line.className = "vp-caption-line";
      line.textContent = cleaned;
      fragment.append(line);
    });
  }
  elements.vpCaptions.append(fragment);
  elements.vpCaptions.hidden = elements.vpCaptions.childElementCount === 0;
}

function applyCaptionSelection() {
  const selected = elements.captionSelect.value === "off" ? -1 : Number(elements.captionSelect.value);
  elements.captionPill.classList.toggle("is-active", selected >= 0);
  state.captionTracks.forEach((track, index) => {
    track.track.mode = index === selected ? "hidden" : "disabled";
  });
  renderActiveCaptions();
}

function populateCaptionTracks(subtitles) {
  resetCaptionSelect("Unavailable");
  const tracks = normalizeSubtitleTracks(subtitles);
  if (!tracks.length) return;

  elements.videoPlayer.crossOrigin = "anonymous";
  elements.captionSelect.replaceChildren(new Option("Off", "off"));
  tracks.forEach(({ url, label }, index) => {
    const track = document.createElement("track");
    track.kind = "subtitles";
    track.src = url;
    track.srclang = "und";
    track.label = label;
    track.dataset.managedCaption = "true";
    track.addEventListener("load", renderActiveCaptions);
    track.track.addEventListener("cuechange", renderActiveCaptions);
    elements.videoPlayer.append(track);
    state.captionTracks.push(track);
    elements.captionSelect.add(new Option(label, String(index)));
  });
  elements.captionSelect.disabled = false;

  if (state.activeType === "sub" && !state.captionsDisabledByUser) {
    const englishIndex = tracks.findIndex((item) => /\benglish\b|\beng\b/i.test(item.label));
    elements.captionSelect.value = String(englishIndex >= 0 ? englishIndex : 0);
  } else {
    elements.captionSelect.value = "off";
  }
  applyCaptionSelection();
}

function populateQualitySelect(hls) {
  const levels = groupQualityLevels(hls.levels);
  elements.qualitySelect.replaceChildren(new Option("Auto", "-1"));
  levels.forEach(({ height, index }) => {
    elements.qualitySelect.add(new Option(`${height}p`, String(index)));
  });
  elements.qualitySelect.disabled = levels.length < 2;
  elements.qualitySelect.value = "-1";
}

function playEmbed(value) {
  const url = safeEpisodeEmbedUrl(value);
  if (!url) return false;
  destroyHls();
  resetQualitySelect("Not available");
  resetCaptionSelect("Not available");
  elements.playerLoading.hidden = true;
  resetCustomPlayerUi();
  elements.videoPlayer.hidden = true;
  elements.embedPlayer.hidden = false;
  elements.embedPlayer.src = url;
  return true;
}

function showPlayerError(message) {
  elements.playerLoading.hidden = true;
  resetCustomPlayerUi();
  elements.videoPlayer.hidden = true;
  elements.embedPlayer.hidden = true;
  resetQualitySelect("Unavailable");
  resetCaptionSelect("Unavailable");
  elements.playerError.replaceChildren();
  const text = document.createElement("p");
  text.textContent = message;
  const retry = document.createElement("button");
  retry.type = "button";
  retry.textContent = state.servers.length > 1 ? "Try another server" : "Reload stream";
  retry.addEventListener("click", () => {
    if (state.servers.length > 1) {
      const next = (state.activeServerIndex + 1) % state.servers.length;
      state.activeServerIndex = next;
      loadServer(state.servers[next].name);
    } else {
      loadStream().catch((error) => showPlayerError(error.message));
    }
  });
  elements.playerError.append(text, retry);
  elements.playerError.hidden = false;
}

function destroyHls() {
  if (state.hlsInstance) {
    state.hlsInstance.destroy();
    state.hlsInstance = null;
  }
}

function showModal(modal) {
  modal.hidden = false;
  document.body.classList.add("modal-open");
}

function closeModal(modal) {
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  const anotherModalOpen = [...document.querySelectorAll(".modal-backdrop")].some((item) => !item.hidden);
  document.body.classList.toggle("modal-open", anotherModalOpen);
  if (modal === elements.playerModal) {
    state.playbackRequestId += 1;
    destroyHls();
    resetCustomPlayerUi();
    elements.videoPlayer.pause();
    elements.videoPlayer.removeAttribute("src");
    elements.videoPlayer.load();
    elements.embedPlayer.removeAttribute("src");
    resetQualitySelect("Unavailable");
    resetCaptionSelect("Unavailable");
  }
  if (!anotherModalOpen && state.lastFocusedElement instanceof HTMLElement) {
    state.lastFocusedElement.focus();
  }
}

function showStatus(message, canRetry) {
  elements.statusMessage.textContent = message;
  elements.retryButton.hidden = !canRetry;
  elements.statusBanner.hidden = false;
}

function hideStatus() {
  elements.statusBanner.hidden = true;
}

function showToast(message) {
  clearTimeout(state.toastTimer);
  elements.toastRegion.replaceChildren();
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  elements.toastRegion.append(toast);
  state.toastTimer = window.setTimeout(() => toast.remove(), 3200);
}

function updateEpisodeNavButtons() {
  const index = state.episodes.findIndex((ep) => Number(ep.num) === state.activeEpisode);
  elements.prevEpisode.disabled = index <= 0;
  elements.nextEpisode.disabled = index === -1 || index >= state.episodes.length - 1;
}

function stepEpisode(delta) {
  if (!state.activeAnime || !state.episodes.length) return;
  const index = state.episodes.findIndex((ep) => Number(ep.num) === state.activeEpisode);
  const next = state.episodes[index + delta];
  if (next) switchEpisode(Number(next.num));
}

function formatPlayerTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function resetCustomPlayerUi() {
  clearTimeout(state.playerIdleTimer);
  elements.customPlayerUi.hidden = true;
  elements.videoFrame.classList.remove("is-playing", "is-paused", "is-idle");
  elements.playerProgressBuffer.style.width = "0%";
  elements.playerProgressFill.style.width = "0%";
  elements.playerProgressThumb.style.left = "0%";
  elements.playerProgress.setAttribute("aria-valuenow", "0");
  elements.vpTime.textContent = "0:00 / 0:00";
  elements.playerTimeTooltip.hidden = true;
  elements.videoPlayer.playbackRate = 1;
  elements.vpSpeedBtn.textContent = "1x";
}

function syncPlayerPlayState() {
  const paused = elements.videoPlayer.paused || elements.videoPlayer.ended;
  elements.videoFrame.classList.toggle("is-paused", paused);
  elements.videoFrame.classList.toggle("is-playing", !paused);
  elements.vpPlayBtn.innerHTML = paused ? VP_PLAY_SVG : PAUSE_SVG;
  elements.vpPlayBtn.setAttribute("aria-label", paused ? "Play" : "Pause");
  if (paused) {
    clearTimeout(state.playerIdleTimer);
    elements.videoFrame.classList.remove("is-idle");
  } else {
    wakePlayerChrome();
  }
}

function syncPlayerProgress() {
  const video = elements.videoPlayer;
  const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
  const current = Number.isFinite(video.currentTime) ? video.currentTime : 0;
  const pct = duration ? Math.min(100, Math.max(0, (current / duration) * 100)) : 0;
  elements.playerProgressFill.style.width = `${pct}%`;
  elements.playerProgressThumb.style.left = `${pct}%`;
  elements.playerProgress.setAttribute("aria-valuenow", String(Math.round(pct)));
  elements.vpTime.textContent = `${formatPlayerTime(current)} / ${formatPlayerTime(duration)}`;

  if (duration && video.buffered.length) {
    let bufferedEnd = 0;
    for (let i = 0; i < video.buffered.length; i += 1) {
      if (video.buffered.start(i) <= current && video.buffered.end(i) >= bufferedEnd) {
        bufferedEnd = video.buffered.end(i);
      }
    }
    const bufPct = Math.min(100, Math.max(pct, (bufferedEnd / duration) * 100));
    elements.playerProgressBuffer.style.width = `${bufPct}%`;
  } else {
    elements.playerProgressBuffer.style.width = "0%";
  }
}

function syncPlayerVolume() {
  const video = elements.videoPlayer;
  const effectiveVolume = video.muted ? 0 : video.volume;
  const pct = Math.round(effectiveVolume * 100);
  elements.vpVolumeSlider.value = String(effectiveVolume);
  elements.vpVolumeSlider.style.background = `linear-gradient(90deg, var(--accent-bright) ${pct}%, rgba(255,255,255,0.22) ${pct}%)`;
  elements.vpMuteBtn.innerHTML = effectiveVolume === 0 ? VOLUME_OFF_SVG : VOLUME_ON_SVG;
  elements.vpMuteBtn.setAttribute("aria-label", effectiveVolume === 0 ? "Unmute" : "Mute");
}

function wakePlayerChrome() {
  elements.videoFrame.classList.remove("is-idle");
  clearTimeout(state.playerIdleTimer);
  if (!elements.videoPlayer.paused && !elements.videoPlayer.hidden) {
    state.playerIdleTimer = window.setTimeout(() => {
      elements.videoFrame.classList.add("is-idle");
    }, 2600);
  }
}

function toggleVideoPlayback() {
  const video = elements.videoPlayer;
  if (video.hidden) return;
  if (video.paused || video.ended) {
    video.play().catch(() => showToast("Press play when you're ready."));
  } else {
    video.pause();
  }
}

function seekBy(delta) {
  const video = elements.videoPlayer;
  if (video.hidden || !Number.isFinite(video.duration)) return;
  video.currentTime = Math.min(video.duration, Math.max(0, video.currentTime + delta));
  wakePlayerChrome();
}

async function toggleFullscreen() {
  const target = elements.videoPlayer.hidden ? elements.embedPlayer : elements.videoFrame;
  const isMediaVisible = !elements.videoPlayer.hidden || !elements.embedPlayer.hidden;
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else if (isMediaVisible && typeof target.requestFullscreen === "function") {
      await target.requestFullscreen();
    } else {
      showToast("Fullscreen isn't available in this browser.");
    }
  } catch (error) {
    console.error("Could not toggle fullscreen.", error);
    showToast("Fullscreen couldn't be opened.");
  }
}

function seekFromPointer(clientX) {
  const rect = elements.playerProgress.getBoundingClientRect();
  if (!rect.width) return 0;
  const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  const duration = Number.isFinite(elements.videoPlayer.duration) ? elements.videoPlayer.duration : 0;
  if (duration > 0) {
    elements.videoPlayer.currentTime = ratio * duration;
  }
  return ratio;
}

function bindEvents() {
  elements.brandHome.addEventListener("click", goHome);
  elements.footerHome.addEventListener("click", goHome);
  elements.welcomeSkip?.addEventListener("click", dismissWelcomeSplash);
  elements.welcomeSplash?.addEventListener("click", (event) => {
    if (event.target === elements.welcomeSplash) dismissWelcomeSplash();
  });
  elements.heroWatch.addEventListener("click", () => {
    if (state.featured) startPlayback(state.featured);
    else showToast("The featured story is still loading.");
  });
  elements.heroDetails.addEventListener("click", () => {
    if (state.featured) openDetails(state.featured);
  });
  elements.heroSave.addEventListener("click", () => {
    if (state.featured) toggleSaved(state.featured);
  });
  elements.heroPrev.addEventListener("click", () => selectSpotlight(state.spotlightIndex - 1));
  elements.heroNext.addEventListener("click", () => selectSpotlight(state.spotlightIndex + 1));
  elements.searchFilterLink.addEventListener("click", (event) => {
    event.preventDefault();
    if (state.showingSaved || state.isSearchResults) {
      scrollToNavTarget("seasonal", true);
    } else {
      switchToHomeView("seasonal");
    }
    window.setTimeout(() => elements.genreFilter.focus({ preventScroll: true }), 260);
  });
  elements.watchSave.addEventListener("click", () => {
    if (state.activeAnime) toggleSaved(state.activeAnime);
  });
  elements.prevEpisode.addEventListener("click", () => stepEpisode(-1));
  elements.nextEpisode.addEventListener("click", () => stepEpisode(1));
  elements.autonextToggle.addEventListener("click", () => {
    state.autoNext = !state.autoNext;
    elements.autonextToggle.classList.toggle("is-active", state.autoNext);
    elements.autonextToggle.setAttribute("aria-pressed", String(state.autoNext));
  });
  elements.videoPlayer.addEventListener("ended", () => {
    syncPlayerPlayState();
    if (state.autoNext && !elements.nextEpisode.disabled) {
      stepEpisode(1);
    }
  });
  elements.videoPlayer.addEventListener("play", syncPlayerPlayState);
  elements.videoPlayer.addEventListener("pause", syncPlayerPlayState);
  elements.videoPlayer.addEventListener("loadedmetadata", syncPlayerProgress);
  elements.videoPlayer.addEventListener("timeupdate", syncPlayerProgress);
  elements.videoPlayer.addEventListener("progress", syncPlayerProgress);
  elements.videoPlayer.addEventListener("volumechange", syncPlayerVolume);
  elements.videoPlayer.addEventListener("click", toggleVideoPlayback);
  elements.videoPlayer.addEventListener("dblclick", toggleFullscreen);
  elements.playerCenterPlay.addEventListener("click", toggleVideoPlayback);
  elements.vpPlayBtn.addEventListener("click", toggleVideoPlayback);
  elements.vpRewindBtn.addEventListener("click", () => seekBy(-10));
  elements.vpForwardBtn.addEventListener("click", () => seekBy(10));
  elements.vpMuteBtn.addEventListener("click", () => {
    elements.videoPlayer.muted = !elements.videoPlayer.muted;
    if (!elements.videoPlayer.muted && elements.videoPlayer.volume === 0) {
      elements.videoPlayer.volume = 0.7;
    }
    syncPlayerVolume();
  });
  elements.vpVolumeSlider.addEventListener("input", () => {
    const val = Number(elements.vpVolumeSlider.value);
    elements.videoPlayer.volume = val;
    elements.videoPlayer.muted = val === 0;
    syncPlayerVolume();
  });
  elements.vpSpeedBtn.addEventListener("click", () => {
    const currentIndex = PLAYBACK_RATES.indexOf(elements.videoPlayer.playbackRate);
    const nextRate = PLAYBACK_RATES[(currentIndex + 1) % PLAYBACK_RATES.length];
    elements.videoPlayer.playbackRate = nextRate;
    elements.vpSpeedBtn.textContent = `${nextRate}x`;
  });
  if (!document.pictureInPictureEnabled) {
    elements.vpPipBtn.hidden = true;
  } else {
    elements.vpPipBtn.addEventListener("click", async () => {
      try {
        if (document.pictureInPictureElement) {
          await document.exitPictureInPicture();
        } else if (!elements.videoPlayer.hidden) {
          await elements.videoPlayer.requestPictureInPicture();
        }
      } catch (error) {
        console.warn("Picture-in-Picture unavailable.", error);
      }
    });
  }
  elements.vpFullscreenBtn.addEventListener("click", toggleFullscreen);
  elements.videoFrame.addEventListener("mousemove", wakePlayerChrome);
  elements.videoFrame.addEventListener("touchstart", wakePlayerChrome, { passive: true });
  elements.playerProgress.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    state.isScrubbing = true;
    elements.playerProgress.classList.add("is-dragging");
    elements.playerProgress.setPointerCapture(event.pointerId);
    seekFromPointer(event.clientX);
    wakePlayerChrome();
  });
  elements.playerProgress.addEventListener("pointermove", (event) => {
    const rect = elements.playerProgress.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const duration = Number.isFinite(elements.videoPlayer.duration) ? elements.videoPlayer.duration : 0;
    if (duration > 0) {
      elements.playerTimeTooltip.textContent = formatPlayerTime(ratio * duration);
      elements.playerTimeTooltip.style.left = `${ratio * 100}%`;
      elements.playerTimeTooltip.hidden = false;
    }
    if (state.isScrubbing) seekFromPointer(event.clientX);
  });
  elements.playerProgress.addEventListener("pointerup", () => {
    state.isScrubbing = false;
    elements.playerProgress.classList.remove("is-dragging");
  });
  elements.playerProgress.addEventListener("pointercancel", () => {
    state.isScrubbing = false;
    elements.playerProgress.classList.remove("is-dragging");
    elements.playerTimeTooltip.hidden = true;
  });
  elements.playerProgress.addEventListener("pointerleave", () => {
    if (!state.isScrubbing) elements.playerTimeTooltip.hidden = true;
  });
  elements.playerProgress.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      seekBy(-5);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      seekBy(5);
    }
  });
  elements.audioPills.querySelectorAll("[data-audio]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (state.activeType === btn.dataset.audio) return;
      state.activeType = btn.dataset.audio;
      persistAudioType(state.activeType);
      loadStream().catch((error) => showPlayerError(error.message));
    });
  });
  elements.episodeRangeSelect.addEventListener("change", () => {
    state.episodeRangeIndex = Number(elements.episodeRangeSelect.value) || 0;
    renderPlayerEpisodes();
  });
  document.querySelectorAll("[data-ep-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.episodeViewMode = btn.dataset.epView;
      document.querySelectorAll("[data-ep-view]").forEach((item) => {
        const active = item === btn;
        item.classList.toggle("is-active", active);
        item.setAttribute("aria-pressed", String(active));
      });
      renderPlayerEpisodes();
    });
  });
  document.querySelectorAll('.nav-link[data-nav="discover"], .nav-link[data-nav="seasonal"]').forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      switchToHomeView(link.dataset.nav);
    });
  });

  let scrollSpyFrame = 0;
  const syncNavWithScroll = () => {
    scrollSpyFrame = 0;
    if (elements.backToTop) {
      elements.backToTop.hidden = window.scrollY < 480;
    }
    if (state.showingSaved || state.isSearchResults || !elements.seasonalSection) return;
    if (performance.now() < state.navScrollLockUntil) return;
    const topbarHeight = elements.topbar?.getBoundingClientRect().height || 70;
    const seasonalTop = elements.seasonalSection.getBoundingClientRect().top;
    const nextNav = seasonalTop <= topbarHeight + window.innerHeight * 0.28 ? "seasonal" : "discover";
    if (nextNav !== state.activeNav) setActiveNav(nextNav);
  };
  elements.backToTop?.addEventListener("click", () => smoothScrollTo(0, 660));
  window.addEventListener("scroll", () => {
    if (!scrollSpyFrame) scrollSpyFrame = window.requestAnimationFrame(syncNavWithScroll);
  }, { passive: true });
  window.addEventListener("resize", () => updateNavIndicator(), { passive: true });
  document.fonts?.ready?.then(() => updateNavIndicator());
  elements.detailWatch.addEventListener("click", () => {
    if (!state.activeAnime) return;
    const anime = state.activeAnime;
    const returnFocus = state.lastFocusedElement;
    closeModal(elements.detailModal);
    startPlayback(anime, 1, returnFocus);
  });
  elements.detailSave.addEventListener("click", () => {
    if (state.activeAnime) toggleSaved(state.activeAnime);
  });
  elements.qualitySelect.addEventListener("change", () => {
    if (!state.hlsInstance) return;
    const level = Number(elements.qualitySelect.value);
    if (Number.isInteger(level) && level >= -1) state.hlsInstance.currentLevel = level;
  });
  elements.captionSelect.addEventListener("change", () => {
    state.captionsDisabledByUser = elements.captionSelect.value === "off";
    applyCaptionSelection();
  });
  elements.searchInput.addEventListener("input", () => {
    clearTimeout(state.searchTimer);
    updateSearchClear();
    const query = elements.searchInput.value.trim();
    state.searchController?.abort();
    state.searchController = null;
    if (!query) {
      state.dropdownResults = [];
      state.dropdownQuery = "";
      closeSearchDropdown();
      if (state.isSearchResults) switchToHomeView("discover");
      return;
    }
    state.searchTimer = window.setTimeout(() => fetchSearchDropdown(query), 260);
  });
  elements.searchInput.addEventListener("focus", () => {
    const query = elements.searchInput.value.trim();
    if (query && state.dropdownQuery === query) {
      renderSearchDropdown(query, state.dropdownResults, false);
    }
  });
  elements.searchDropdownAll.addEventListener("click", () => {
    const query = elements.searchInput.value.trim();
    if (query) searchAnime(query);
  });
  elements.searchClearBtn.addEventListener("click", () => {
    clearTimeout(state.searchTimer);
    state.searchController?.abort();
    state.dropdownResults = [];
    state.dropdownQuery = "";
    elements.searchInput.value = "";
    updateSearchClear();
    closeSearchDropdown();
    elements.searchInput.focus();
    if (state.isSearchResults) switchToHomeView("discover");
  });
  elements.searchInput.addEventListener("keydown", (event) => {
    const rows = elements.searchDropdownList.querySelectorAll(".search-result-row");
    if (event.key === "ArrowDown" && !elements.searchDropdown.hidden && rows.length) {
      event.preventDefault();
      state.dropdownActiveIndex = (state.dropdownActiveIndex + 1) % rows.length;
      updateDropdownHighlight();
      return;
    }
    if (event.key === "ArrowUp" && !elements.searchDropdown.hidden && rows.length) {
      event.preventDefault();
      state.dropdownActiveIndex = state.dropdownActiveIndex <= 0 ? rows.length - 1 : state.dropdownActiveIndex - 1;
      updateDropdownHighlight();
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (!elements.searchDropdown.hidden && state.dropdownActiveIndex >= 0 && rows[state.dropdownActiveIndex]) {
        rows[state.dropdownActiveIndex].click();
        return;
      }
      const query = elements.searchInput.value.trim();
      if (query) {
        clearTimeout(state.searchTimer);
        searchAnime(query);
      }
      return;
    }
    if (event.key === "Escape") {
      if (!elements.searchDropdown.hidden) {
        closeSearchDropdown();
        return;
      }
      clearTimeout(state.searchTimer);
      state.searchController?.abort();
      elements.searchInput.value = "";
      updateSearchClear();
      elements.searchInput.blur();
      if (state.isSearchResults) switchToHomeView("discover");
    }
  });
  document.addEventListener("click", (event) => {
    if (!elements.headerSearchWrap.contains(event.target)) {
      closeSearchDropdown();
    }
  });
  document.addEventListener("keydown", (event) => {
    const tag = document.activeElement?.tagName;
    const inFormControl = ["INPUT", "TEXTAREA", "SELECT"].includes(tag);
    if (event.key === "/" && !inFormControl) {
      event.preventDefault();
      elements.searchInput.focus();
    }
    if (event.key === "Escape") {
      if (!elements.searchDropdown.hidden) closeSearchDropdown();
      const activeModal = [...document.querySelectorAll(".modal-backdrop")].find((modal) => !modal.hidden && modal.dataset.static !== "true");
      if (activeModal) closeModal(activeModal);
    }
    if (!elements.playerModal.hidden && !elements.videoPlayer.hidden && !inFormControl) {
      const key = event.key.toLowerCase();
      if ((event.code === "Space" && tag !== "BUTTON") || key === "k") {
        event.preventDefault();
        toggleVideoPlayback();
      } else if (key === "j" || (event.key === "ArrowLeft" && event.target !== elements.playerProgress)) {
        event.preventDefault();
        seekBy(-10);
      } else if (key === "l" || (event.key === "ArrowRight" && event.target !== elements.playerProgress)) {
        event.preventDefault();
        seekBy(10);
      } else if (key === "m") {
        elements.vpMuteBtn.click();
      } else if (key === "f") {
        event.preventDefault();
        toggleFullscreen();
      }
    }
  });
  document.querySelectorAll("[data-close]").forEach((button) => {
    button.addEventListener("click", () => closeModal(document.getElementById(button.dataset.close)));
  });
  document.querySelectorAll(".modal-backdrop").forEach((modal) => {
    modal.addEventListener("click", (event) => {
      if (event.target === modal && modal.dataset.static !== "true") closeModal(modal);
    });
  });
  elements.noticeAccept?.addEventListener("click", () => {
    closeModal(elements.noticeModal);
  });
  elements.noticeDecline?.addEventListener("click", () => {
    if (elements.noticeMain) elements.noticeMain.hidden = true;
    if (elements.noticeDeclined) elements.noticeDeclined.hidden = false;
    elements.noticeReview?.focus();
  });
  elements.noticeReview?.addEventListener("click", () => {
    if (elements.noticeDeclined) elements.noticeDeclined.hidden = true;
    if (elements.noticeMain) elements.noticeMain.hidden = false;
    elements.noticeAccept?.focus();
  });
  elements.listButton.addEventListener("click", switchToWatchlist);
  elements.retryButton.addEventListener("click", () => {
    const query = elements.searchInput.value.trim();
    if (query) searchAnime(query);
    else loadHome({ force: true });
  });
  elements.genreFilter.addEventListener("change", () => {
    state.activeFilter = elements.genreFilter.value;
    state.visibleCount = 12;
    if (state.activeFilter !== "all") trackInterest({ type: "filter", filterGenre: state.activeFilter });
    applyFilters();
  });
  elements.formatFilter.addEventListener("change", () => {
    state.activeFormat = elements.formatFilter.value;
    state.visibleCount = 12;
    if (state.activeFormat !== "all") trackInterest({ type: "filter", filterFormat: state.activeFormat });
    applyFilters();
  });
  elements.statusFilter.addEventListener("change", () => {
    state.activeStatus = elements.statusFilter.value;
    state.visibleCount = 12;
    applyFilters();
  });
  elements.sortFilter.addEventListener("change", () => {
    state.sortBy = elements.sortFilter.value;
    if (state.sortBy === "shuffle") state.shuffleSeed = String(Date.now());
    state.visibleCount = 12;
    applyFilters();
  });
  elements.shuffleNowBtn?.addEventListener("click", () => reshuffleCatalog(true));
  elements.autoShuffleToggle?.addEventListener("click", () => {
    state.autoShuffle = !state.autoShuffle;
    if (state.autoShuffle) {
      reshuffleCatalog(true);
      showToast("Auto-shuffle enabled (every 30s).");
    } else {
      showToast("Auto-shuffle paused.");
    }
    syncAutoShuffleTimer();
  });
  elements.animeTrack.addEventListener("mouseenter", () => { state.isCatalogHovered = true; });
  elements.animeTrack.addEventListener("mouseleave", () => { state.isCatalogHovered = false; });
  elements.clearFilters.addEventListener("click", () => {
    state.activeFilter = "all";
    state.activeFormat = "all";
    state.activeStatus = "all";
    state.sortBy = "top-rated";
    state.autoShuffle = false;
    syncAutoShuffleTimer();
    state.visibleCount = 12;
    elements.genreFilter.value = "all";
    elements.formatFilter.value = "all";
    elements.statusFilter.value = "all";
    elements.sortFilter.value = state.sortBy;
    applyFilters();
  });
  elements.loadMore.addEventListener("click", () => {
    state.visibleCount += 12;
    renderCatalog();
  });
  document.querySelectorAll("[data-view]").forEach((button) => {
    button.addEventListener("click", () => {
      state.viewMode = button.dataset.view;
      document.querySelectorAll("[data-view]").forEach((item) => {
        const active = item === button;
        item.classList.toggle("is-active", active);
        item.setAttribute("aria-pressed", String(active));
      });
      renderCatalog();
    });
  });
  elements.theaterButton.addEventListener("click", toggleFullscreen);
  elements.clearSearch.addEventListener("click", () => {
    elements.searchInput.value = "";
    updateSearchClear();
    closeSearchDropdown();
    if (state.showingSaved) {
      elements.genreFilter.value = "all";
      elements.formatFilter.value = "all";
      elements.statusFilter.value = "all";
      elements.sortFilter.value = "top-rated";
      state.activeFilter = "all";
      state.activeFormat = "all";
      state.activeStatus = "all";
      state.sortBy = "top-rated";
      applyFilters();
      return;
    }
    switchToHomeView("discover");
  });
}

let splashFrameId = 0;
let splashHoldTimer = 0;
let splashCleanupTimer = 0;

function waitForImageReady(img, timeoutMs = 1600) {
  if (!img || !img.getAttribute("src")) return Promise.resolve();
  img.loading = "eager";
  const decodeSafe = () => (typeof img.decode === "function" ? img.decode().catch(() => {}) : Promise.resolve());
  const work = img.complete
    ? decodeSafe()
    : new Promise((resolve) => {
        const done = () => resolve();
        img.addEventListener("load", () => decodeSafe().finally(done), { once: true });
        img.addEventListener("error", done, { once: true });
      });
  return Promise.race([
    work,
    new Promise((resolve) => window.setTimeout(resolve, timeoutMs))
  ]);
}

async function waitForInitialMediaReady() {
  const eagerImages = [
    elements.heroArt,
    ...document.querySelectorAll("#hero-thumbs img"),
    ...Array.from(document.querySelectorAll("#shelf-list .anime-shelf:first-child .shelf-track img, #anime-track img")).slice(0, 12)
  ].filter(Boolean);
  if (!eagerImages.length) return;
  await Promise.race([
    Promise.all(eagerImages.map((img) => waitForImageReady(img, 1600))),
    new Promise((resolve) => window.setTimeout(resolve, 1800))
  ]);
  if (elements.heroArt?.complete && elements.heroArt?.naturalWidth > 0) {
    elements.heroArt.classList.add("is-loaded");
  }
}

function renderMascotFrame(elapsedMs = 0) {
  const t = elapsedMs / 1000;
  const beat = Math.sin(t * 5.2);
  const hop = Math.max(0, -beat);
  const squashX = 1 + (0.06 * beat);
  const stretchY = 1 - (0.06 * beat);
  const liftY = -hop * 10;

  if (elements.mascotBody) {
    elements.mascotBody.style.transform = `translateY(${liftY.toFixed(2)}px) scale(${squashX.toFixed(3)}, ${stretchY.toFixed(3)})`;
  }
  if (elements.mascotHead) {
    const headTilt = Math.sin(t * 2.6) * 5.5;
    const headLagY = -Math.max(0, -Math.sin(t * 5.2 - 0.35)) * 12;
    elements.mascotHead.style.transform = `translateY(${headLagY.toFixed(2)}px) rotate(${headTilt.toFixed(2)}deg)`;
  }
  if (elements.mascotEarL) {
    const earL = Math.sin(t * 5.2 - 0.8) * 7;
    elements.mascotEarL.style.transform = `rotate(${earL.toFixed(2)}deg)`;
  }
  if (elements.mascotEarR) {
    const earR = -Math.sin(t * 5.2 - 0.8) * 7;
    elements.mascotEarR.style.transform = `rotate(${earR.toFixed(2)}deg)`;
  }
  if (elements.mascotTail) {
    const tailAngle = Math.sin(t * 6.4) * 14;
    elements.mascotTail.style.transform = `translateY(${(liftY * 0.65).toFixed(2)}px) rotate(${tailAngle.toFixed(2)}deg)`;
  }
  if (elements.mascotOrb) {
    const orbX = Math.cos(t * 2.8) * 6;
    const orbY = Math.sin(t * 5.6) * 7;
    elements.mascotOrb.style.transform = `translate(${orbX.toFixed(2)}px, ${orbY.toFixed(2)}px)`;
  }
  if (elements.mascotShadow) {
    const shadowScale = 1 - hop * 0.18;
    elements.mascotShadow.style.transform = `scale(${shadowScale.toFixed(3)}, 1)`;
  }
  if (elements.mascotEyes) {
    const blinkCycle = t % 1.9;
    const blinkScale = blinkCycle > 1.72 ? Math.max(0.12, 1 - Math.sin(((blinkCycle - 1.72) / 0.18) * Math.PI) * 0.9) : 1;
    elements.mascotEyes.style.transform = `scaleY(${blinkScale.toFixed(3)})`;
  }
}

function renderSplashProgress(value, stage = "loading", elapsedMs = 0) {
  const clamped = Math.max(0, Math.min(100, value));
  const rounded = Math.round(clamped);
  renderMascotFrame(elapsedMs);
  if (elements.welcomeBarFill) {
    elements.welcomeBarFill.style.width = `${clamped.toFixed(2)}%`;
  }
  if (elements.welcomePercent) {
    const label = `${rounded}%`;
    if (elements.welcomePercent.textContent !== label) {
      elements.welcomePercent.textContent = label;
    }
  }
  if (elements.welcomeStatus) {
    let status = "Preparing catalog";
    if (rounded >= 100) status = "Ready";
    else if (stage === "media" || rounded >= 85) status = "Rendering artwork";
    else if (rounded >= 38) status = "Loading series";
    if (elements.welcomeStatus.textContent !== status) {
      elements.welcomeStatus.textContent = status;
    }
  }
}

function openVisitNotice() {
  if (!elements.noticeModal || !elements.noticeModal.hidden) return;
  if (elements.noticeMain) elements.noticeMain.hidden = false;
  if (elements.noticeDeclined) elements.noticeDeclined.hidden = true;
  showModal(elements.noticeModal);
  elements.noticeAccept?.focus();
}

function dismissWelcomeSplash() {
  if (splashFrameId) {
    window.cancelAnimationFrame(splashFrameId);
    splashFrameId = 0;
  }
  if (splashHoldTimer) {
    window.clearTimeout(splashHoldTimer);
    splashHoldTimer = 0;
  }
  const splash = elements.welcomeSplash;
  document.body.classList.remove("is-entering");
  if (!splash || splash.hidden || splash.classList.contains("is-leaving")) return;
  renderSplashProgress(100, "ready");
  document.body.classList.add("is-initial-reveal", "is-entered");
  splash.classList.add("is-leaving");
  window.clearTimeout(splashCleanupTimer);
  splashCleanupTimer = window.setTimeout(() => {
    splash.hidden = true;
    openVisitNotice();
  }, 640);
  window.setTimeout(() => {
    document.body.classList.remove("is-initial-reveal", "is-entered");
  }, 960);
}

function runInitialLoadWithSplash() {
  if (!elements.welcomeSplash) {
    document.body.classList.add("is-entered");
    loadHome();
    openVisitNotice();
    return;
  }

  document.body.classList.add("is-entering");
  renderSplashProgress(0, "loading");

  let seriesLoaded = false;
  let mediaReady = false;
  let finishingStart = 0;
  let finishFrom = 0;
  let currentProgress = 0;
  const startTime = performance.now();
  const minClimbDuration = 1400;
  const finishDuration = 440;

  loadHome()
    .finally(() => {
      seriesLoaded = true;
      return waitForInitialMediaReady();
    })
    .finally(() => {
      mediaReady = true;
    });

  const tick = (now) => {
    if (!elements.welcomeSplash || elements.welcomeSplash.classList.contains("is-leaving")) {
      splashFrameId = 0;
      return;
    }
    const elapsed = now - startTime;
    const readyToFinish = seriesLoaded && mediaReady && elapsed >= minClimbDuration;

    if (!finishingStart && readyToFinish) {
      finishingStart = now;
      finishFrom = currentProgress;
    }

    if (finishingStart) {
      const t = Math.min(1, (now - finishingStart) / finishDuration);
      const eased = 1 - Math.pow(1 - t, 3);
      currentProgress = finishFrom + (100 - finishFrom) * eased;
      renderSplashProgress(currentProgress, "ready", elapsed);
      if (t >= 1) {
        splashFrameId = 0;
        window.requestAnimationFrame(() => {
          splashHoldTimer = window.setTimeout(dismissWelcomeSplash, 180);
        });
        return;
      }
    } else {
      const baseRatio = Math.min(1, elapsed / minClimbDuration);
      const baseEased = (1 - Math.pow(1 - baseRatio, 2.2)) * 84;
      const tailElapsed = Math.max(0, elapsed - minClimbDuration);
      const cap = seriesLoaded ? 95 : 89;
      const tailGain = (cap - 84) * (1 - Math.exp(-tailElapsed / 2200));
      const target = Math.min(cap, baseEased + (baseRatio >= 1 ? tailGain : 0));
      currentProgress = Math.max(currentProgress, target);
      renderSplashProgress(currentProgress, seriesLoaded ? "media" : "loading", elapsed);
    }

    splashFrameId = window.requestAnimationFrame(tick);
  };

  splashFrameId = window.requestAnimationFrame(tick);
}

bindEvents();
updateListCount();
runInitialLoadWithSplash();
