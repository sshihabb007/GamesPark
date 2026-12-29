// MHS Arcade · GamesPark — Unified 30-Game Hub Dashboard Controller

import { GAME_CATALOG, getAllGameSaveKeys } from './catalog.js';
import {
  HUB_PREF_KEYS,
  hydrateAllFromCache,
  mirrorKeyToCache,
  persistDurableValue,
  syncLiveUpdate,
  exportAllSaves,
  importAllSaves,
  getStorageHealth,
} from './save-vault.js';

const THEME_KEY = 'mhs_arcade_theme_v1';
const HAPTICS_KEY = 'mhs_arcade_haptics_v1';
const QUALITY_KEY = 'mhs_arcade_quality_v1';
const FAV_KEY = 'mhs_arcade_favs_v1';
const RECENT_KEY = 'mhs_arcade_recent_v1';
const TAG_VARIANTS = ['tag-blue', 'tag-purple', 'tag-green', 'tag-orange', 'tag-pink'];
const INSTALL_ICON_SVG = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/><polyline points="9 10 12 13 15 10"/><line x1="12" y1="6" x2="12" y2="13"/></svg>';

function getGameInstallUrl(g) {
  return `./games/${g.id}/index.html?install=1`;
}

const ALL_GAME_SAVE_KEYS = getAllGameSaveKeys();
const ALL_MANAGED_KEYS_SET = new Set([...HUB_PREF_KEYS, ...ALL_GAME_SAVE_KEYS]);
const GAME_BY_ID = new Map(GAME_CATALOG.map((g) => [g.id, g]));

// State
let activeFilter = 'all';
let searchQuery = '';
let sortMode = 'featured';
let featuredId = GAME_CATALOG[0].id;
let activeTheatreGame = null;
let activeDetailsGame = null;
let isSavesModalOpen = false;
let resumeHydrateTimer = null;
const heroTabMap = new Map();

function readJsonList(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

let favorites = new Set(readJsonList(FAV_KEY));
let recents = readJsonList(RECENT_KEY);

function saveFavorites() {
  persistDurableValue(FAV_KEY, JSON.stringify([...favorites]));
}

function recordRecent(gameId) {
  recents = [gameId, ...recents.filter((id) => id !== gameId)].slice(0, 16);
  persistDurableValue(RECENT_KEY, JSON.stringify(recents));
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isContinueState(prog) {
  return Boolean(prog && prog.hasProgress && (prog.currentStage > 1 || prog.inProgress));
}

function formatCacheLayers(health) {
  const layers = [];
  if (health.localStorageOk) layers.push('Browser');
  if (health.indexedDbOk) layers.push('IndexedDB');
  if (health.androidBridgeOk) layers.push('Android APK Bridge');
  return layers.length ? layers.join(' + ') : 'Session Only';
}

// DOM refs
const searchInput = document.getElementById('search-input');
const searchKbd = document.getElementById('search-kbd');
const searchClear = document.getElementById('search-clear');
const sortSelect = document.getElementById('sort-select');
const filterPills = document.getElementById('filter-pills');
const resultsCount = document.getElementById('results-count');
const gamesGrid = document.getElementById('games-grid');
const emptyState = document.getElementById('empty-state');
const btnResetFilters = document.getElementById('btn-reset-filters');
const apkList = document.getElementById('apk-download-list');

const heroMedia = document.getElementById('hero-media');
const heroImg = document.getElementById('hero-img');
const heroGenre = document.getElementById('hero-genre');
const heroCounter = document.getElementById('hero-counter');
const heroMeta = document.getElementById('hero-meta');
const heroTitle = document.getElementById('hero-title');
const heroDesc = document.getElementById('hero-desc');
const heroTags = document.getElementById('hero-tags');
const heroProgress = document.getElementById('hero-progress');
const heroBtnPlay = document.getElementById('hero-btn-play');
const heroPlayLabel = document.getElementById('hero-play-label');
const heroPlayOverlay = document.getElementById('hero-play-overlay');
const heroBtnInstall = document.getElementById('hero-btn-install');
const heroBtnTab = document.getElementById('hero-btn-tab');
const heroBtnApk = document.getElementById('hero-btn-apk');
const heroApkLabel = document.getElementById('hero-apk-label');
const heroSwitcher = document.getElementById('hero-switcher');
const heroPrev = document.getElementById('hero-prev');
const heroNext = document.getElementById('hero-next');

const metricCount = document.getElementById('metric-count');
const metricApks = document.getElementById('metric-apks');
const metricScore = document.getElementById('metric-score');
const metricFavs = document.getElementById('metric-favs');
const statTotalGames = document.getElementById('stat-total-games');

const btnTheme = document.getElementById('btn-theme');
const themeSun = document.getElementById('theme-sun');
const themeMoon = document.getElementById('theme-moon');
const themeColorMeta = document.querySelector('meta[name="theme-color"]');
const btnSaves = document.getElementById('btn-saves');
const savesBtnBadge = document.getElementById('saves-btn-badge');

// Theatre DOM
const theatreModal = document.getElementById('theatre-modal');
const theatreShell = document.getElementById('theatre-shell');
const theatreTitle = document.getElementById('theatre-title');
const theatreGenre = document.getElementById('theatre-genre');
const theatreIframe = document.getElementById('theatre-iframe');
const theatreClose = document.getElementById('theatre-close');
const theatreReload = document.getElementById('theatre-reload');
const theatreFullscreen = document.getElementById('theatre-fullscreen');
const theatreInstall = document.getElementById('theatre-install');
const theatreNewtab = document.getElementById('theatre-newtab');
const theatreApk = document.getElementById('theatre-apk');
const theatreControlsBtn = document.getElementById('theatre-controls-btn');
const theatreControlsDrawer = document.getElementById('theatre-controls-drawer');
const theatreControlsList = document.getElementById('theatre-controls-list');
const theatreBarCollapse = document.getElementById('theatre-bar-collapse');
const theatreFloatingHub = document.getElementById('theatre-floating-hub');
const theatreFloatBack = document.getElementById('theatre-float-back');
const theatreFloatExpand = document.getElementById('theatre-float-expand');

// Details Modal DOM
const detailsModal = document.getElementById('details-modal');
const detailsImg = document.getElementById('details-img');
const detailsGenre = document.getElementById('details-genre');
const detailsVersion = document.getElementById('details-version');
const detailsTitle = document.getElementById('details-title');
const detailsDesc = document.getElementById('details-desc');
const detailsProgress = document.getElementById('details-progress');
const detailsHighlights = document.getElementById('details-highlights');
const detailsControls = document.getElementById('details-controls');
const detailsPlay = document.getElementById('details-play');
const detailsInstall = document.getElementById('details-install');
const detailsTab = document.getElementById('details-tab');
const detailsApk = document.getElementById('details-apk');
const detailsClose = document.getElementById('details-close');

// Save Vault Modal DOM
const savesModal = document.getElementById('saves-modal');
const savesClose = document.getElementById('saves-close');
const vaultPlayed = document.getElementById('vault-played');
const vaultPlays = document.getElementById('vault-plays');
const vaultScore = document.getElementById('vault-score');
const vaultCacheStatus = document.getElementById('vault-cache-status');
const vaultExport = document.getElementById('vault-export');
const vaultImportBtn = document.getElementById('vault-import-btn');
const vaultImportFile = document.getElementById('vault-import-file');
const vaultFeedback = document.getElementById('vault-feedback');
const vaultListMeta = document.getElementById('vault-list-meta');
const vaultList = document.getElementById('vault-list');

function applyTheme(mode, persist = true) {
  const isLight = mode === 'light';
  document.body.classList.toggle('light-mode', isLight);
  document.documentElement.style.colorScheme = isLight ? 'light' : 'dark';
  themeSun.toggleAttribute('hidden', isLight);
  themeMoon.toggleAttribute('hidden', !isLight);
  btnTheme?.setAttribute('aria-pressed', String(isLight));
  btnTheme?.setAttribute('title', isLight ? 'Switch to Dark Theme' : 'Switch to Light Theme');
  if (themeColorMeta) {
    themeColorMeta.setAttribute('content', isLight ? '#F2EFE9' : '#070B14');
  }
  if (persist) {
    persistDurableValue(THEME_KEY, isLight ? 'light' : 'dark');
  }
}

function syncSearchControls() {
  const hasQuery = searchInput.value.length > 0;
  if (searchClear) searchClear.hidden = !hasQuery;
  if (searchKbd) searchKbd.hidden = hasQuery;
}

function initTheme() {
  let saved = 'dark';
  try { saved = localStorage.getItem(THEME_KEY) || 'dark'; } catch {}
  applyTheme(saved, false);
}

function syncHubPrefsFromStorage() {
  let savedTheme = 'dark';
  let savedHaptics = 'on';
  let savedQuality = 'auto';
  try {
    savedTheme = localStorage.getItem(THEME_KEY) || 'dark';
    savedHaptics = localStorage.getItem(HAPTICS_KEY) || 'on';
    savedQuality = localStorage.getItem(QUALITY_KEY) || 'auto';
  } catch {}
  applyTheme(savedTheme, false);
  window.GamesParkHaptics?.setEnabled(savedHaptics !== 'off', { persist: false, broadcast: true });
  window.GamesParkGraphics?.setMode(savedQuality, { persist: false, broadcast: true, toast: false });
  favorites = new Set(readJsonList(FAV_KEY));
  recents = readJsonList(RECENT_KEY);
}

function buildHeroSwitcher() {
  heroTabMap.clear();
  heroSwitcher.replaceChildren(
    ...GAME_CATALOG.map((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hero-tab';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', 'false');
      btn.setAttribute('title', item.title);
      btn.innerHTML = `<img src="${escapeHtml(item.coverUrl)}" alt="" width="38" height="24" decoding="async"><span>${escapeHtml(item.shortTitle)}</span>`;
      btn.addEventListener('click', () => renderHero(item.id, true));
      heroTabMap.set(item.id, btn);
      return btn;
    })
  );
}

function renderHeroProgress(g) {
  if (!heroProgress || !g) return;
  const prog = g.readProgress();

  if (prog.hasProgress) {
    const pills = [
      `<span class="hero-prog-pill hero-prog-pill--stage">📍 ${escapeHtml(prog.stageLabel)}</span>`,
    ];
    if (prog.bestScore > 0) {
      pills.push(`<span class="hero-prog-pill hero-prog-pill--score">🏆 Best ${escapeHtml(prog.bestScore.toLocaleString())}</span>`);
    }
    if (prog.plays > 0) {
      pills.push(`<span class="hero-prog-pill">🎮 ${escapeHtml(`${prog.plays} ${prog.plays === 1 ? 'Play' : 'Plays'}`)}</span>`);
    }
    if (prog.clearedText || prog.cleared) {
      pills.push(`<span class="hero-prog-pill hero-prog-pill--cleared">★ ${escapeHtml(prog.clearedText || 'Cleared')}</span>`);
    }
    heroProgress.innerHTML = pills.join('');
  } else {
    heroProgress.innerHTML = `<span class="hero-prog-pill hero-prog-pill--ready">Ready to Play · ${escapeHtml(prog.stageLabel)}</span>`;
  }

  if (heroPlayLabel) {
    heroPlayLabel.textContent = isContinueState(prog)
      ? `Continue · ${prog.stageLabel}`
      : 'Play Now';
  }
}

function renderHero(gameId, scrollTabIntoView = false) {
  const idx = Math.max(0, GAME_CATALOG.findIndex((x) => x.id === gameId));
  const g = GAME_CATALOG[idx] || GAME_CATALOG[0];
  featuredId = g.id;

  heroImg.src = g.coverUrl;
  heroImg.alt = `${g.title} gameplay preview`;
  heroGenre.textContent = g.genre;
  if (heroCounter) {
    heroCounter.textContent = `${idx + 1} / ${GAME_CATALOG.length}`;
  }
  heroMeta.textContent = `v${g.version} · ${g.playTime} · ${g.languages.join(' / ')}`;
  heroTitle.textContent = g.title;
  heroDesc.textContent = g.description;
  heroBtnTab.href = g.playUrl;
  if (heroBtnInstall) {
    heroBtnInstall.href = getGameInstallUrl(g);
    heroBtnInstall.setAttribute('aria-label', `Install ${g.title} shortcut to phone home screen`);
  }

  if (g.apkUrl) {
    heroBtnApk.hidden = false;
    heroBtnApk.href = g.apkUrl;
    heroBtnApk.setAttribute('download', g.apkName);
    heroApkLabel.textContent = `Android APK (${g.apkSize})`;
  } else {
    heroBtnApk.hidden = true;
    heroBtnApk.removeAttribute('href');
    heroBtnApk.removeAttribute('download');
  }

  heroTags.replaceChildren(
    ...g.tags.map((t, tagIdx) => {
      const span = document.createElement('span');
      span.className = `tag ${TAG_VARIANTS[tagIdx % TAG_VARIANTS.length]}`;
      span.textContent = t;
      return span;
    })
  );

  renderHeroProgress(g);

  for (const [id, btn] of heroTabMap.entries()) {
    const active = id === g.id;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
    if (active && scrollTabIntoView) {
      btn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
  }
}

function stepHero(delta) {
  const curIdx = Math.max(0, GAME_CATALOG.findIndex((x) => x.id === featuredId));
  const nextIdx = (curIdx + delta + GAME_CATALOG.length) % GAME_CATALOG.length;
  renderHero(GAME_CATALOG[nextIdx].id, true);
}

function updatePillCounts() {
  const counts = {
    all: GAME_CATALOG.length,
    favorites: GAME_CATALOG.filter((g) => favorites.has(g.id)).length,
    recent: GAME_CATALOG.filter((g) => recents.includes(g.id)).length,
  };
  for (const g of GAME_CATALOG) {
    counts[g.category] = (counts[g.category] || 0) + 1;
  }
  filterPills.querySelectorAll('[data-filter]').forEach((pill) => {
    const key = pill.getAttribute('data-filter');
    const count = counts[key] || 0;
    let badge = pill.querySelector('.pill-count');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'pill-count';
      pill.appendChild(badge);
    }
    badge.textContent = String(count);
  });
}

function updateMetrics() {
  const health = getStorageHealth(GAME_CATALOG);
  statTotalGames.textContent = `${GAME_CATALOG.length} Games`;
  metricCount.textContent = String(GAME_CATALOG.length);
  metricApks.textContent = `${GAME_CATALOG.filter((g) => Boolean(g.apkUrl)).length} Ready`;
  metricScore.textContent = health.combinedBestScore.toLocaleString();
  metricFavs.textContent = String(favorites.size);
  if (savesBtnBadge) {
    savesBtnBadge.textContent = String(health.savedGamesCount);
    savesBtnBadge.hidden = health.savedGamesCount <= 0;
  }
  updatePillCounts();
}

function filteredGames() {
  const q = searchQuery.trim().toLowerCase();
  let list = GAME_CATALOG.filter((g) => {
    if (activeFilter === 'favorites' && !favorites.has(g.id)) return false;
    if (activeFilter === 'recent' && !recents.includes(g.id)) return false;
    if (!['all', 'favorites', 'recent'].includes(activeFilter) && g.category !== activeFilter) return false;
    if (q) {
      const hay = `${g.title} ${g.genre} ${g.category} ${g.tagline} ${g.tags.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (sortMode === 'title') {
    list = [...list].sort((a, b) => a.title.localeCompare(b.title));
  } else if (sortMode === 'score') {
    list = [...list].sort((a, b) => b.readProgress().bestScore - a.readProgress().bestScore);
  } else if (activeFilter === 'recent') {
    list = [...list].sort((a, b) => recents.indexOf(a.id) - recents.indexOf(b.id));
  }
  return list;
}

function formatCardRightStats(prog) {
  const parts = [];
  if (prog.bestScore > 0) parts.push(`Best ${prog.bestScore.toLocaleString()}`);
  if (prog.plays > 0) parts.push(`${prog.plays} ${prog.plays === 1 ? 'Play' : 'Plays'}`);
  else if (prog.clearedText) parts.push(prog.clearedText);
  else if (prog.cleared) parts.push('Cleared');
  return parts.join(' · ') || 'Saved';
}

function renderGrid() {
  const list = filteredGames();
  gamesGrid.replaceChildren();
  emptyState.hidden = list.length > 0;
  if (resultsCount) {
    resultsCount.textContent =
      list.length === GAME_CATALOG.length
        ? `${GAME_CATALOG.length} titles`
        : `${list.length} of ${GAME_CATALOG.length} titles`;
  }

  const frag = document.createDocumentFragment();
  for (const g of list) {
    const prog = g.readProgress();
    const isFav = favorites.has(g.id);
    const canContinue = isContinueState(prog);
    const card = document.createElement('article');
    card.className = 'game-card';
    card.style.setProperty('--card-accent', g.accent);

    const progressMarkup = prog.hasProgress
      ? `
        <div class="card-progress has-progress" title="${escapeHtml(prog.summary)}">
          <span class="card-stage-pill">${escapeHtml(prog.stageLabel)}</span>
          <span>${escapeHtml(formatCardRightStats(prog))}</span>
        </div>
      `
      : `
        <div class="card-progress">
          <span>Status</span>
          <span>${escapeHtml(prog.summary)}</span>
        </div>
      `;

    const playBtnMarkup = canContinue
      ? `▶ Continue <span class="btn-stage-pill">${escapeHtml(prog.stageLabel)}</span>`
      : '▶ Play';

    const installUrl = getGameInstallUrl(g);

    card.innerHTML = `
      <div class="card-media">
        <button type="button" class="card-thumb" data-play-card="${escapeHtml(g.id)}" aria-label="${canContinue ? 'Continue' : 'Play'} ${escapeHtml(g.title)}">
          <img src="${escapeHtml(g.coverUrl)}" alt="${escapeHtml(g.title)} live gameplay screenshot" decoding="async" width="960" height="540">
          <div class="card-thumb-overlay">
            <span class="card-genre">${escapeHtml(g.genre)}</span>
            ${g.apkUrl ? `<span class="card-apk-pill">APK · ${escapeHtml(g.apkSize)}</span>` : `<span class="card-web-pill">PWA · HTML5</span>`}
          </div>
        </button>
        <button type="button" class="fav-btn${isFav ? ' is-fav' : ''}" data-fav-id="${escapeHtml(g.id)}" aria-label="${isFav ? 'Remove from favorites' : 'Add to favorites'}" aria-pressed="${isFav}">
          ${isFav ? '♥' : '♡'}
        </button>
      </div>
      <div class="card-body">
        <div class="card-title-row">
          <h2 class="card-title">${escapeHtml(g.title)}</h2>
          <span class="card-langs">${escapeHtml(g.languages.join(' · '))}</span>
        </div>
        <p class="card-tagline">${escapeHtml(g.tagline)}</p>
        ${progressMarkup}
        <div class="card-actions">
          <button type="button" class="btn btn-primary card-play-btn" data-play-id="${escapeHtml(g.id)}" title="${escapeHtml(prog.summary)}">${playBtnMarkup}</button>
          <button type="button" class="btn btn-outline card-info-btn" data-info-id="${escapeHtml(g.id)}">Info</button>
          <a href="${escapeHtml(installUrl)}" target="_blank" rel="noopener" class="btn btn-install card-install-btn" data-install-id="${escapeHtml(g.id)}" title="Open standalone game to add phone home-screen shortcut" aria-label="Install ${escapeHtml(g.title)} shortcut to phone home screen">${INSTALL_ICON_SVG}<span>Install</span></a>
          ${g.apkUrl ? `<a href="${escapeHtml(g.apkUrl)}" download="${escapeHtml(g.apkName)}" class="btn btn-apk card-apk-btn" title="Download signed Android APK">APK ⬇</a>` : ''}
        </div>
      </div>
    `;
    frag.appendChild(card);
  }
  gamesGrid.appendChild(frag);
}

function renderApkSection() {
  const apkGames = GAME_CATALOG.filter((g) => Boolean(g.apkUrl));
  apkList.replaceChildren(
    ...apkGames.map((g) => {
      const el = document.createElement('div');
      el.className = 'apk-item';
      el.innerHTML = `
        <div class="apk-item-info">
          <strong>${escapeHtml(g.title)}</strong>
          <span>${escapeHtml(g.apkName)} · ${escapeHtml(g.apkSize)} · ${escapeHtml(g.androidPkg)}</span>
        </div>
        <a href="${escapeHtml(g.apkUrl)}" download="${escapeHtml(g.apkName)}" class="btn btn-apk">⬇ APK</a>
      `;
      return el;
    })
  );
}

function renderDetailsProgress(g) {
  if (!detailsProgress || !g) return;
  const prog = g.readProgress();
  const clearedLabel = prog.cleared
    ? (prog.clearedText || 'Cleared ★')
    : prog.clearedText
      ? prog.clearedText
      : prog.hasProgress
        ? 'In Progress'
        : 'Not Started';
  const playsLabel = prog.plays > 0
    ? String(prog.plays)
    : prog.hasProgress
      ? '1+'
      : '0';

  detailsProgress.innerHTML = `
    <div class="details-progress-head">
      <span class="details-progress-title">Your Cached Progress</span>
      <span class="details-progress-badge">${prog.hasProgress ? 'Saved in Cache' : 'Fresh Start'}</span>
    </div>
    <div class="details-progress-grid">
      <div class="details-prog-item">
        <span>Current Stage</span>
        <strong title="${escapeHtml(prog.stageLabel)}">${escapeHtml(prog.stageLabel)}</strong>
      </div>
      <div class="details-prog-item">
        <span>Best Score</span>
        <strong class="${prog.bestScore > 0 ? 'is-gold' : ''}">${escapeHtml(prog.bestScore.toLocaleString())}</strong>
      </div>
      <div class="details-prog-item">
        <span>Cleared</span>
        <strong class="${prog.cleared ? 'is-green' : ''}" title="${escapeHtml(clearedLabel)}">${escapeHtml(clearedLabel)}</strong>
      </div>
      <div class="details-prog-item">
        <span>Plays</span>
        <strong>${escapeHtml(playsLabel)}</strong>
      </div>
    </div>
  `;

  detailsPlay.textContent = isContinueState(prog)
    ? `▶ Continue (${prog.stageLabel})`
    : '▶ Play Here';
}

function renderSavesModal() {
  const health = getStorageHealth(GAME_CATALOG);
  vaultPlayed.textContent = `${health.savedGamesCount} / ${GAME_CATALOG.length}`;
  vaultPlays.textContent = health.totalPlays.toLocaleString();
  vaultScore.textContent = health.combinedBestScore.toLocaleString();
  vaultCacheStatus.textContent = formatCacheLayers(health);
  vaultListMeta.textContent = `${health.savedGamesCount} of ${GAME_CATALOG.length} titles saved`;

  const savedEntries = GAME_CATALOG
    .map((game) => ({ game, prog: game.readProgress() }))
    .filter(({ prog }) => prog.hasProgress)
    .sort((a, b) =>
      (b.prog.lastPlayed - a.prog.lastPlayed) ||
      (b.prog.bestScore - a.prog.bestScore) ||
      (b.prog.currentStage - a.prog.currentStage)
    );

  if (savedEntries.length === 0) {
    vaultList.innerHTML = `
      <div class="vault-empty">
        No cached game saves yet — launch any of the 30 games and your stage, high score, and progress will automatically mirror across <strong>${escapeHtml(formatCacheLayers(health))}</strong>.
      </div>
    `;
    return;
  }

  const frag = document.createDocumentFragment();
  for (const { game, prog } of savedEntries) {
    const row = document.createElement('div');
    row.className = 'vault-row';
    const canContinue = isContinueState(prog);
    const metaParts = [
      `<span class="vault-stage-tag">${escapeHtml(prog.stageLabel)}</span>`,
    ];
    if (prog.bestScore > 0) {
      metaParts.push(`<span>Best ${escapeHtml(prog.bestScore.toLocaleString())}</span>`);
    }
    if (prog.plays > 0) {
      metaParts.push(`<span>${escapeHtml(`${prog.plays} ${prog.plays === 1 ? 'Play' : 'Plays'}`)}</span>`);
    }
    if (prog.clearedText || prog.cleared) {
      metaParts.push(`<span class="vault-cleared-tag">★ ${escapeHtml(prog.clearedText || 'Cleared')}</span>`);
    }

    row.innerHTML = `
      <div class="vault-row-left">
        <img src="${escapeHtml(game.coverUrl)}" alt="" width="48" height="28" class="vault-row-thumb" decoding="async">
        <div class="vault-row-info">
          <div class="vault-row-title">${escapeHtml(game.title)}</div>
          <div class="vault-row-meta">${metaParts.join('')}</div>
        </div>
      </div>
      <button type="button" class="btn btn-primary" data-vault-play="${escapeHtml(game.id)}">${canContinue ? '▶ Continue' : '▶ Play'}</button>
    `;
    frag.appendChild(row);
  }
  vaultList.replaceChildren(frag);
}

function showVaultFeedback(message, kind = 'ok') {
  if (!vaultFeedback) return;
  vaultFeedback.textContent = message;
  vaultFeedback.classList.remove('is-ok', 'is-err');
  vaultFeedback.classList.add(kind === 'err' ? 'is-err' : 'is-ok');
  vaultFeedback.hidden = false;
}

function refreshDashboard() {
  updateMetrics();
  renderHeroProgress(GAME_BY_ID.get(featuredId) || GAME_CATALOG[0]);
  renderGrid();
  if (activeDetailsGame) renderDetailsProgress(activeDetailsGame);
  if (isSavesModalOpen) renderSavesModal();
}

function updateBodyScrollLock() {
  const locked = Boolean(activeTheatreGame || activeDetailsGame || isSavesModalOpen);
  document.body.style.overflow = locked ? 'hidden' : '';
}

function safeMatchMedia(query) {
  try {
    return Boolean(window.matchMedia && window.matchMedia(query).matches);
  } catch {
    return false;
  }
}

function isTouchViewport() {
  const vw = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 1);
  const vh = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 1);
  const coarse = safeMatchMedia('(pointer: coarse)');
  const noHover = safeMatchMedia('(hover: none)');
  const fineHover = safeMatchMedia('(pointer: fine) and (hover: hover)');
  const maxTouch = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0;
  const hasTouch = maxTouch > 0 || 'ontouchstart' in window;
  const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
  const isMobileUA = /Android|iPhone|iPad|iPod|Mobile|Tablet|Silk|Kindle/i.test(ua);
  const isIPadOS = Boolean(typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && maxTouch > 1);
  const narrowMobile = Math.min(vw, vh) <= 900 && ((vw <= 1024 && vh > vw) || vh <= 540);
  if (coarse || noHover || isMobileUA || isIPadOS || narrowMobile) return true;
  return hasTouch && (!fineHover || Math.max(vw, vh) <= 1366);
}

function getFullscreenElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}

function supportsFullscreen() {
  return Boolean(
    theatreShell &&
      (typeof theatreShell.requestFullscreen === 'function' ||
        typeof theatreShell.webkitRequestFullscreen === 'function')
  );
}

function requestShellFullscreen() {
  if (!theatreShell || getFullscreenElement()) return Promise.resolve();
  try {
    if (typeof theatreShell.requestFullscreen === 'function') {
      return theatreShell.requestFullscreen({ navigationUI: 'hide' }).catch(() =>
        theatreShell.requestFullscreen().catch(() => {})
      );
    }
    if (typeof theatreShell.webkitRequestFullscreen === 'function') {
      theatreShell.webkitRequestFullscreen();
    }
  } catch {
    // Fullscreen unavailable or rejected
  }
  return Promise.resolve();
}

function exitShellFullscreen() {
  if (!getFullscreenElement()) return Promise.resolve();
  try {
    if (typeof document.exitFullscreen === 'function') {
      return document.exitFullscreen().catch(() => {});
    }
    if (typeof document.webkitExitFullscreen === 'function') {
      document.webkitExitFullscreen();
    }
  } catch {
    // Ignore exit errors
  }
  return Promise.resolve();
}

function lockLandscapeOrientation() {
  try {
    const orientation = window.screen && window.screen.orientation;
    if (orientation && typeof orientation.lock === 'function') {
      const res = orientation.lock('landscape');
      if (res && typeof res.catch === 'function') {
        return res.catch(() => {});
      }
    }
  } catch {
    // Orientation lock unsupported in this browser
  }
  return Promise.resolve();
}

function unlockOrientation() {
  try {
    window.screen?.orientation?.unlock?.();
  } catch {
    // Ignore unlock errors
  }
}

function requestTheatreLandscape(withFullscreen = true) {
  if (!activeTheatreGame || activeTheatreGame.orientation !== 'landscape') return;
  if (withFullscreen && supportsFullscreen() && !getFullscreenElement()) {
    requestShellFullscreen().then(() => lockLandscapeOrientation());
  }
  lockLandscapeOrientation();
}

function syncFullscreenButton() {
  if (!theatreFullscreen) return;
  const supported = supportsFullscreen();
  theatreFullscreen.hidden = !supported;
  if (!supported) return;
  const isFs = Boolean(getFullscreenElement());
  theatreFullscreen.textContent = isFs ? 'Exit FS' : 'Fullscreen';
  theatreFullscreen.setAttribute('aria-pressed', String(isFs));
}

function setTheatreBarCollapsed(collapsed) {
  if (!theatreShell) return;
  const isCollapsed = Boolean(collapsed && activeTheatreGame);
  theatreShell.classList.toggle('is-bar-collapsed', isCollapsed);
  if (theatreFloatingHub) {
    theatreFloatingHub.hidden = !isCollapsed;
  }
  if (theatreFloatExpand) {
    theatreFloatExpand.setAttribute('aria-expanded', String(!isCollapsed));
  }
  if (isCollapsed && theatreControlsDrawer) {
    theatreControlsDrawer.hidden = true;
    theatreControlsBtn?.setAttribute('aria-expanded', 'false');
  }
}

function syncTheatreViewportState(rotatedOverride) {
  if (!theatreShell || !activeTheatreGame) return;
  const touchMode = isTouchViewport();
  theatreShell.classList.toggle('is-touch-theatre', touchMode);
  if (theatreBarCollapse) {
    theatreBarCollapse.hidden = !touchMode;
  }
  const rotated =
    typeof rotatedOverride === 'boolean'
      ? rotatedOverride
      : Boolean(
          touchMode &&
            activeTheatreGame.orientation === 'landscape' &&
            window.innerHeight > window.innerWidth
        );
  theatreShell.dataset.embeddedRotated = String(rotated);
  if (!touchMode && theatreShell.classList.contains('is-bar-collapsed')) {
    setTheatreBarCollapsed(false);
  }
  syncFullscreenButton();
}

// ==========================================================================
// Play Theatre, Details & Save Vault Modals
// ==========================================================================
function openTheatre(gameId) {
  const g = GAME_BY_ID.get(gameId);
  if (!g) return;
  closeDetails();
  closeSavesModal();
  activeTheatreGame = g;
  recordRecent(g.id);
  updatePillCounts();

  const touchMode = isTouchViewport();
  theatreShell.dataset.gameOrientation = g.orientation || 'any';
  theatreShell.classList.toggle('is-touch-theatre', touchMode);
  if (theatreBarCollapse) {
    theatreBarCollapse.hidden = !touchMode;
  }
  setTheatreBarCollapsed(touchMode);
  syncTheatreViewportState();

  theatreTitle.textContent = g.title;
  theatreGenre.textContent = g.genre;
  theatreNewtab.href = g.playUrl;
  if (theatreInstall) {
    theatreInstall.href = getGameInstallUrl(g);
    theatreInstall.setAttribute('aria-label', `Open standalone ${g.title} to add phone home-screen shortcut`);
  }
  if (g.apkUrl) {
    theatreApk.hidden = false;
    theatreApk.href = g.apkUrl;
    theatreApk.setAttribute('download', g.apkName);
  } else {
    theatreApk.hidden = true;
    theatreApk.removeAttribute('href');
    theatreApk.removeAttribute('download');
  }

  theatreControlsList.replaceChildren(
    ...g.controls.map((c) => {
      const li = document.createElement('li');
      li.innerHTML = `<kbd>${escapeHtml(c.key)}</kbd><span>${escapeHtml(c.action)}</span>`;
      return li;
    })
  );
  theatreControlsDrawer.hidden = true;
  theatreControlsBtn.setAttribute('aria-expanded', 'false');

  theatreIframe.src = g.playUrl;
  theatreModal.hidden = false;
  updateBodyScrollLock();

  if (touchMode && g.orientation === 'landscape') {
    requestTheatreLandscape(true);
  }

  theatreIframe.onload = () => {
    try { theatreIframe.contentWindow?.focus(); } catch {}
    try {
      const enabled = window.GamesParkHaptics
        ? window.GamesParkHaptics.isEnabled()
        : (localStorage.getItem(HAPTICS_KEY) !== 'off');
      const qualityMode = window.GamesParkGraphics
        ? window.GamesParkGraphics.getMode()
        : (localStorage.getItem(QUALITY_KEY) || 'auto');
      const targetOrigin =
        location.origin && location.origin !== 'null' ? location.origin : '*';
      theatreIframe.contentWindow?.postMessage(
        { type: 'GAMESPARK_HAPTICS_CHANGE', enabled },
        targetOrigin
      );
      theatreIframe.contentWindow?.postMessage(
        { type: 'GAMESPARK_QUALITY_CHANGE', mode: qualityMode },
        targetOrigin
      );
    } catch {}
  };
}

function closeTheatre() {
  if (!activeTheatreGame) return;
  const finishedGame = activeTheatreGame;
  unlockOrientation();
  exitShellFullscreen();
  theatreIframe.src = 'about:blank';
  theatreModal.hidden = true;
  activeTheatreGame = null;
  setTheatreBarCollapsed(false);
  theatreShell.classList.remove('is-touch-theatre');
  delete theatreShell.dataset.gameOrientation;
  delete theatreShell.dataset.embeddedRotated;
  if (theatreBarCollapse) theatreBarCollapse.hidden = true;
  updateBodyScrollLock();

  // Mirror newly earned progress to IndexedDB / APK bridge and refresh UI
  if (finishedGame.saveKey) {
    mirrorKeyToCache(finishedGame.saveKey).catch(() => {});
  }
  if (finishedGame.legacySaveKey) {
    mirrorKeyToCache(finishedGame.legacySaveKey).catch(() => {});
  }
  refreshDashboard();
}

function openDetails(gameId) {
  const g = GAME_BY_ID.get(gameId);
  if (!g) return;
  closeSavesModal();
  activeDetailsGame = g;
  detailsImg.src = g.coverUrl;
  detailsImg.alt = `${g.title} preview`;
  detailsGenre.textContent = g.genre;
  detailsVersion.textContent = g.apkUrl
    ? `v${g.version} · ${g.playTime} · APK ${g.apkSize}`
    : `v${g.version} · ${g.playTime} · Instant Web Play`;
  detailsTitle.textContent = g.title;
  detailsDesc.textContent = g.description;
  detailsTab.href = g.playUrl;
  if (detailsInstall) {
    detailsInstall.href = getGameInstallUrl(g);
    detailsInstall.setAttribute('aria-label', `Install ${g.title} shortcut to phone home screen`);
  }
  if (g.apkUrl) {
    detailsApk.hidden = false;
    detailsApk.href = g.apkUrl;
    detailsApk.setAttribute('download', g.apkName);
  } else {
    detailsApk.hidden = true;
    detailsApk.removeAttribute('href');
    detailsApk.removeAttribute('download');
  }

  renderDetailsProgress(g);

  detailsHighlights.replaceChildren(
    ...g.highlights.map((h) => {
      const li = document.createElement('li');
      li.textContent = h;
      return li;
    })
  );
  detailsControls.replaceChildren(
    ...g.controls.map((c) => {
      const li = document.createElement('li');
      li.innerHTML = `<kbd>${escapeHtml(c.key)}</kbd><span>${escapeHtml(c.action)}</span>`;
      return li;
    })
  );

  detailsModal.hidden = false;
  updateBodyScrollLock();
}

function closeDetails() {
  if (!activeDetailsGame) return;
  detailsModal.hidden = true;
  activeDetailsGame = null;
  updateBodyScrollLock();
}

function openSavesModal() {
  closeDetails();
  isSavesModalOpen = true;
  if (vaultFeedback) vaultFeedback.hidden = true;
  renderSavesModal();
  savesModal.hidden = false;
  updateBodyScrollLock();
}

function closeSavesModal() {
  if (!isSavesModalOpen) return;
  savesModal.hidden = true;
  isSavesModalOpen = false;
  updateBodyScrollLock();
}

// ==========================================================================
// Live Multi-Tab, Iframe & APK Cache Sync
// ==========================================================================
function scheduleResumeHydrate() {
  if (resumeHydrateTimer) clearTimeout(resumeHydrateTimer);
  resumeHydrateTimer = setTimeout(async () => {
    resumeHydrateTimer = null;
    try {
      const res = await hydrateAllFromCache(ALL_GAME_SAVE_KEYS);
      if (res.restoredKeys.some((k) => HUB_PREF_KEYS.includes(k))) {
        syncHubPrefsFromStorage();
      }
    } catch {
      // Ignore cache sync errors on restricted browsers
    }
    refreshDashboard();
  }, 80);
}

window.addEventListener('message', async (event) => {
  // Only accept same-origin messages or file:// / WebView null-origin messages
  if (
    event.origin &&
    event.origin !== 'null' &&
    location.origin &&
    location.origin !== 'null' &&
    event.origin !== location.origin
  ) {
    return;
  }

  const msg = event.data;
  if (!msg || typeof msg !== 'object') {
    return;
  }

  if (msg.type === 'GAMESPARK_REQUEST_LANDSCAPE') {
    requestTheatreLandscape(true);
    return;
  }

  if (msg.type === 'GAMESPARK_EXIT_TO_HUB') {
    closeTheatre();
    return;
  }

  if (msg.type === 'GAMESPARK_LANDSCAPE_STATE') {
    syncTheatreViewportState(Boolean(msg.rotated));
    return;
  }

  if (msg.type === 'GAMESPARK_HAPTICS_CHANGE') {
    const enabled = Boolean(msg.enabled);
    persistDurableValue(HAPTICS_KEY, enabled ? 'on' : 'off');
    window.GamesParkHaptics?.setEnabled(enabled, { persist: false, broadcast: false });
    return;
  }

  if (msg.type === 'GAMESPARK_QUALITY_CHANGE') {
    const mode = typeof msg.mode === 'string' ? msg.mode : 'auto';
    persistDurableValue(QUALITY_KEY, mode);
    window.GamesParkGraphics?.setMode(mode, { persist: false, broadcast: false, toast: false });
    return;
  }

  if (msg.type !== 'GAMESPARK_STATS_UPDATE') {
    return;
  }

  const matchedGame =
    (typeof msg.gameId === 'string' && GAME_BY_ID.get(msg.gameId)) ||
    (typeof msg.slug === 'string' && GAME_BY_ID.get(msg.slug)) ||
    activeTheatreGame ||
    null;

  const candidateKey =
    (typeof msg.saveKey === 'string' && msg.saveKey) ||
    (typeof msg.key === 'string' && msg.key) ||
    matchedGame?.saveKey ||
    null;

  if (candidateKey && ALL_MANAGED_KEYS_SET.has(candidateKey)) {
    const inlinePayload = msg.raw ?? msg.save ?? msg.data ?? msg.payload ?? msg.stats ?? null;
    try {
      if (inlinePayload !== null && inlinePayload !== undefined) {
        await syncLiveUpdate(candidateKey, inlinePayload);
      } else {
        await mirrorKeyToCache(candidateKey);
      }
      if (matchedGame?.legacySaveKey && ALL_MANAGED_KEYS_SET.has(matchedGame.legacySaveKey)) {
        await mirrorKeyToCache(matchedGame.legacySaveKey);
      }
    } catch {
      // Ignore mirroring errors
    }
  }

  refreshDashboard();
});

window.addEventListener('storage', (event) => {
  if (event.key !== null && !ALL_MANAGED_KEYS_SET.has(event.key)) {
    return;
  }
  if (event.key === null || HUB_PREF_KEYS.includes(event.key)) {
    syncHubPrefsFromStorage();
  }
  if (event.key && event.newValue !== null) {
    mirrorKeyToCache(event.key, event.newValue).catch(() => {});
  }
  refreshDashboard();
});

window.addEventListener('focus', scheduleResumeHydrate);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    scheduleResumeHydrate();
  }
});

// ==========================================================================
// UI Event Listeners
// ==========================================================================
btnTheme.addEventListener('click', () => {
  applyTheme(document.body.classList.contains('light-mode') ? 'dark' : 'light');
});

btnSaves?.addEventListener('click', openSavesModal);
savesClose?.addEventListener('click', closeSavesModal);
savesModal?.addEventListener('click', (e) => {
  if (e.target === savesModal) closeSavesModal();
});

vaultList?.addEventListener('click', (e) => {
  const playBtn = e.target.closest('[data-vault-play]');
  if (playBtn) {
    openTheatre(playBtn.getAttribute('data-vault-play'));
  }
});

vaultExport?.addEventListener('click', async () => {
  try {
    const res = await exportAllSaves(ALL_GAME_SAVE_KEYS);
    showVaultFeedback(
      `Exported ${res.savedEntriesCount} game save${res.savedEntriesCount === 1 ? '' : 's'} + Hub preferences to ${res.filename}.`,
      'ok'
    );
  } catch {
    showVaultFeedback('Could not export saves on this browser.', 'err');
  }
});

vaultImportBtn?.addEventListener('click', () => {
  vaultImportFile?.click();
});

vaultImportFile?.addEventListener('change', async () => {
  const file = vaultImportFile.files?.[0];
  vaultImportFile.value = '';
  if (!file) return;
  try {
    const text = await file.text();
    const res = await importAllSaves(text, ALL_GAME_SAVE_KEYS);
    if (!res.ok) {
      showVaultFeedback(res.error || 'Import failed.', 'err');
      return;
    }
    syncHubPrefsFromStorage();
    refreshDashboard();
    showVaultFeedback(
      `Imported and safely merged ${res.gameSavesMerged} game save${res.gameSavesMerged === 1 ? '' : 's'} (${res.importedCount} total keys) into Browser + IndexedDB.`,
      'ok'
    );
  } catch {
    showVaultFeedback('Failed to read the selected backup file.', 'err');
  }
});

searchInput.addEventListener('input', () => {
  searchQuery = searchInput.value;
  syncSearchControls();
  renderGrid();
});

searchClear?.addEventListener('click', () => {
  searchInput.value = '';
  searchQuery = '';
  syncSearchControls();
  renderGrid();
  searchInput.focus();
});

sortSelect.addEventListener('change', () => {
  sortMode = sortSelect.value;
  renderGrid();
});

filterPills.addEventListener('click', (e) => {
  const pill = e.target.closest('[data-filter]');
  if (!pill) return;
  activeFilter = pill.getAttribute('data-filter');
  filterPills.querySelectorAll('.pill').forEach((p) => {
    const active = p === pill;
    p.classList.toggle('is-active', active);
    p.setAttribute('aria-pressed', String(active));
  });
  pill.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
  renderGrid();
});

btnResetFilters.addEventListener('click', () => {
  activeFilter = 'all';
  searchQuery = '';
  searchInput.value = '';
  syncSearchControls();
  filterPills.querySelectorAll('.pill').forEach((p) => {
    const active = p.getAttribute('data-filter') === 'all';
    p.classList.toggle('is-active', active);
    p.setAttribute('aria-pressed', String(active));
  });
  renderGrid();
});

heroBtnPlay.addEventListener('click', () => openTheatre(featuredId));
heroPlayOverlay.addEventListener('click', () => openTheatre(featuredId));
heroPrev?.addEventListener('click', () => stepHero(-1));
heroNext?.addEventListener('click', () => stepHero(1));

// Touch swipe support on hero media banner
let heroSwipeStartX = 0;
let heroSwipeStartY = 0;
let heroSwiped = false;

heroMedia.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 1) return;
  heroSwipeStartX = e.touches[0].clientX;
  heroSwipeStartY = e.touches[0].clientY;
  heroSwiped = false;
}, { passive: true });

heroMedia.addEventListener('touchend', (e) => {
  if (!e.changedTouches.length) return;
  const dx = e.changedTouches[0].clientX - heroSwipeStartX;
  const dy = e.changedTouches[0].clientY - heroSwipeStartY;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
    heroSwiped = true;
    stepHero(dx < 0 ? 1 : -1);
  }
}, { passive: true });

heroMedia.addEventListener('click', (e) => {
  if (heroSwiped) {
    heroSwiped = false;
    return;
  }
  if (!e.target.closest('button')) openTheatre(featuredId);
});

gamesGrid.addEventListener('click', (e) => {
  const fav = e.target.closest('[data-fav-id]');
  if (fav) {
    e.stopPropagation();
    const id = fav.getAttribute('data-fav-id');
    if (favorites.has(id)) favorites.delete(id);
    else favorites.add(id);
    saveFavorites();
    updateMetrics();
    renderGrid();
    return;
  }
  const playBtn = e.target.closest('[data-play-id], [data-play-card]');
  if (playBtn) {
    openTheatre(playBtn.getAttribute('data-play-id') || playBtn.getAttribute('data-play-card'));
    return;
  }
  const infoBtn = e.target.closest('[data-info-id]');
  if (infoBtn) {
    openDetails(infoBtn.getAttribute('data-info-id'));
  }
});

theatreClose.addEventListener('click', closeTheatre);
theatreFloatBack?.addEventListener('click', closeTheatre);
theatreFloatExpand?.addEventListener('click', () => setTheatreBarCollapsed(false));
theatreBarCollapse?.addEventListener('click', () => setTheatreBarCollapsed(true));
theatreReload.addEventListener('click', () => {
  if (!activeTheatreGame) return;
  theatreIframe.src = activeTheatreGame.playUrl;
  if (isTouchViewport()) setTheatreBarCollapsed(true);
});
theatreFullscreen.addEventListener('click', () => {
  if (getFullscreenElement()) {
    unlockOrientation();
    exitShellFullscreen();
  } else {
    requestShellFullscreen().then(() => {
      if (activeTheatreGame?.orientation === 'landscape' && isTouchViewport()) {
        lockLandscapeOrientation();
      }
    });
  }
});
document.addEventListener('fullscreenchange', () => {
  syncFullscreenButton();
  if (!getFullscreenElement()) unlockOrientation();
  syncTheatreViewportState();
});
document.addEventListener('webkitfullscreenchange', () => {
  syncFullscreenButton();
  if (!getFullscreenElement()) unlockOrientation();
  syncTheatreViewportState();
});
window.addEventListener('resize', () => {
  if (activeTheatreGame) syncTheatreViewportState();
}, { passive: true });
window.addEventListener('orientationchange', () => {
  if (activeTheatreGame) {
    syncTheatreViewportState();
    setTimeout(() => syncTheatreViewportState(), 120);
  }
});
theatreControlsBtn.addEventListener('click', () => {
  const next = theatreControlsDrawer.hidden;
  theatreControlsDrawer.hidden = !next;
  theatreControlsBtn.setAttribute('aria-expanded', String(next));
});

detailsClose.addEventListener('click', closeDetails);
detailsPlay.addEventListener('click', () => {
  if (activeDetailsGame) openTheatre(activeDetailsGame.id);
});
detailsModal.addEventListener('click', (e) => {
  if (e.target === detailsModal) closeDetails();
});

window.addEventListener('keydown', (e) => {
  if (
    e.key === '/' &&
    !activeTheatreGame &&
    !activeDetailsGame &&
    !isSavesModalOpen &&
    document.activeElement !== searchInput
  ) {
    e.preventDefault();
    searchInput.focus();
  } else if (e.key === 'Escape') {
    if (isSavesModalOpen) closeSavesModal();
    else if (activeDetailsGame) closeDetails();
    else if (activeTheatreGame) closeTheatre();
  }
});

// ==========================================================================
// Offline-First Service Worker Registration (HTTPS / localhost only)
// ==========================================================================
function registerServiceWorker() {
  if (
    'serviceWorker' in navigator &&
    (location.protocol === 'https:' ||
      location.hostname === 'localhost' ||
      location.hostname === '127.0.0.1')
  ) {
    window.addEventListener('load', () => {
      if (!window.GamesParkPWA) {
        navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
      }
    });
  }
}

// ==========================================================================
// Boot & Durable Cache Hydration
// ==========================================================================
initTheme();
syncSearchControls();
buildHeroSwitcher();
renderHero(featuredId);
updateMetrics();
renderGrid();
renderApkSection();
registerServiceWorker();

hydrateAllFromCache(ALL_GAME_SAVE_KEYS)
  .then((res) => {
    if (res.restoredKeys.some((k) => HUB_PREF_KEYS.includes(k))) {
      syncHubPrefsFromStorage();
    }
    refreshDashboard();
  })
  .catch(() => {});

function bindHapticsVaultSync() {
  if (window.GamesParkHaptics && typeof window.GamesParkHaptics.onChange === 'function') {
    window.GamesParkHaptics.onChange((enabled) => {
      persistDurableValue(HAPTICS_KEY, enabled ? 'on' : 'off');
    });
  }
  if (window.GamesParkGraphics && typeof window.GamesParkGraphics.onChange === 'function') {
    window.GamesParkGraphics.onChange((profile) => {
      persistDurableValue(QUALITY_KEY, profile.mode || 'auto');
    });
  }
}

if (window.GamesParkHaptics || window.GamesParkGraphics) {
  bindHapticsVaultSync();
} else {
  window.addEventListener('DOMContentLoaded', bindHapticsVaultSync, { once: true });
}
