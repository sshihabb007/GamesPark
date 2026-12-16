// MHS Arcade — Unified Game Hub Dashboard Controller

import { GAME_CATALOG } from './catalog.js';

const THEME_KEY = 'mhs_arcade_theme_v1';
const FAV_KEY = 'mhs_arcade_favs_v1';
const RECENT_KEY = 'mhs_arcade_recent_v1';

// State
let activeFilter = 'all';
let searchQuery = '';
let sortMode = 'featured';
let featuredId = GAME_CATALOG[0].id;
let activeTheatreGame = null;
let activeDetailsGame = null;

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
  try { localStorage.setItem(FAV_KEY, JSON.stringify([...favorites])); } catch {}
}

function recordRecent(gameId) {
  recents = [gameId, ...recents.filter((id) => id !== gameId)].slice(0, 12);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(recents)); } catch {}
}

// DOM refs
const searchInput = document.getElementById('search-input');
const sortSelect = document.getElementById('sort-select');
const filterPills = document.getElementById('filter-pills');
const gamesGrid = document.getElementById('games-grid');
const emptyState = document.getElementById('empty-state');
const btnResetFilters = document.getElementById('btn-reset-filters');
const apkList = document.getElementById('apk-download-list');

const heroImg = document.getElementById('hero-img');
const heroGenre = document.getElementById('hero-genre');
const heroMeta = document.getElementById('hero-meta');
const heroTitle = document.getElementById('hero-title');
const heroDesc = document.getElementById('hero-desc');
const heroTags = document.getElementById('hero-tags');
const heroBtnPlay = document.getElementById('hero-btn-play');
const heroPlayOverlay = document.getElementById('hero-play-overlay');
const heroBtnTab = document.getElementById('hero-btn-tab');
const heroBtnApk = document.getElementById('hero-btn-apk');
const heroApkLabel = document.getElementById('hero-apk-label');
const heroSwitcher = document.getElementById('hero-switcher');

const metricCount = document.getElementById('metric-count');
const metricApks = document.getElementById('metric-apks');
const metricScore = document.getElementById('metric-score');
const metricFavs = document.getElementById('metric-favs');
const statTotalGames = document.getElementById('stat-total-games');

const btnTheme = document.getElementById('btn-theme');
const themeSun = document.getElementById('theme-sun');
const themeMoon = document.getElementById('theme-moon');

// Theatre DOM
const theatreModal = document.getElementById('theatre-modal');
const theatreShell = document.getElementById('theatre-shell');
const theatreTitle = document.getElementById('theatre-title');
const theatreGenre = document.getElementById('theatre-genre');
const theatreIframe = document.getElementById('theatre-iframe');
const theatreClose = document.getElementById('theatre-close');
const theatreReload = document.getElementById('theatre-reload');
const theatreFullscreen = document.getElementById('theatre-fullscreen');
const theatreNewtab = document.getElementById('theatre-newtab');
const theatreApk = document.getElementById('theatre-apk');
const theatreControlsBtn = document.getElementById('theatre-controls-btn');
const theatreControlsDrawer = document.getElementById('theatre-controls-drawer');
const theatreControlsList = document.getElementById('theatre-controls-list');

// Details Modal DOM
const detailsModal = document.getElementById('details-modal');
const detailsImg = document.getElementById('details-img');
const detailsGenre = document.getElementById('details-genre');
const detailsVersion = document.getElementById('details-version');
const detailsTitle = document.getElementById('details-title');
const detailsDesc = document.getElementById('details-desc');
const detailsHighlights = document.getElementById('details-highlights');
const detailsControls = document.getElementById('details-controls');
const detailsPlay = document.getElementById('details-play');
const detailsTab = document.getElementById('details-tab');
const detailsApk = document.getElementById('details-apk');
const detailsClose = document.getElementById('details-close');

function applyTheme(mode) {
  const isLight = mode === 'light';
  document.body.classList.toggle('light-mode', isLight);
  themeSun.toggleAttribute('hidden', isLight);
  themeMoon.toggleAttribute('hidden', !isLight);
  try { localStorage.setItem(THEME_KEY, isLight ? 'light' : 'dark'); } catch {}
}

function initTheme() {
  let saved = 'dark';
  try { saved = localStorage.getItem(THEME_KEY) || 'dark'; } catch {}
  applyTheme(saved);
}

function renderHero(gameId) {
  const g = GAME_CATALOG.find((x) => x.id === gameId) || GAME_CATALOG[0];
  featuredId = g.id;
  heroImg.src = g.coverUrl;
  heroImg.alt = `${g.title} gameplay preview`;
  heroGenre.textContent = g.genre;
  heroMeta.textContent = `v${g.version} · ${g.playTime} · ${g.languages.join(' / ')}`;
  heroTitle.textContent = g.title;
  heroDesc.textContent = g.description;
  heroBtnTab.href = g.playUrl;
  heroBtnApk.href = g.apkUrl;
  heroBtnApk.setAttribute('download', g.apkName);
  heroApkLabel.textContent = `Android APK (${g.apkSize})`;

  heroTags.replaceChildren(
    ...g.tags.map((t) => {
      const span = document.createElement('span');
      span.className = 'tag-chip';
      span.textContent = t;
      return span;
    })
  );

  heroSwitcher.replaceChildren(
    ...GAME_CATALOG.map((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `hero-tab${item.id === g.id ? ' is-active' : ''}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(item.id === g.id));
      btn.innerHTML = `<img src="${item.coverUrl}" alt=""><span>${item.shortTitle}</span>`;
      btn.addEventListener('click', () => renderHero(item.id));
      return btn;
    })
  );
}

function updateMetrics() {
  const totalBest = GAME_CATALOG.reduce((sum, g) => sum + (g.readProgress().bestScore || 0), 0);
  statTotalGames.textContent = `${GAME_CATALOG.length} Games`;
  metricCount.textContent = String(GAME_CATALOG.length);
  metricApks.textContent = `${GAME_CATALOG.filter((g) => Boolean(g.apkUrl)).length} Ready`;
  metricScore.textContent = totalBest.toLocaleString();
  metricFavs.textContent = String(favorites.size);
}

function filteredGames() {
  const q = searchQuery.trim().toLowerCase();
  let list = GAME_CATALOG.filter((g) => {
    if (activeFilter === 'favorites' && !favorites.has(g.id)) return false;
    if (activeFilter === 'recent' && !recents.includes(g.id)) return false;
    if (!['all', 'favorites', 'recent'].includes(activeFilter) && g.category !== activeFilter) return false;
    if (q) {
      const hay = `${g.title} ${g.genre} ${g.tagline} ${g.tags.join(' ')}`.toLowerCase();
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

function renderGrid() {
  const list = filteredGames();
  gamesGrid.replaceChildren();
  emptyState.hidden = list.length > 0;

  for (const g of list) {
    const prog = g.readProgress();
    const isFav = favorites.has(g.id);
    const card = document.createElement('article');
    card.className = 'game-card';
    card.style.setProperty('--card-accent', g.accent);
    card.innerHTML = `
      <div class="card-media">
        <button type="button" class="card-thumb" data-play-card="${g.id}" aria-label="Play ${g.title}">
          <img src="${g.coverUrl}" alt="${g.title} live gameplay screenshot" loading="lazy" width="960" height="540">
          <div class="card-thumb-overlay">
            <span class="card-genre">${g.genre}</span>
            <span class="card-apk-pill">APK · ${g.apkSize}</span>
          </div>
        </button>
        <button type="button" class="fav-btn${isFav ? ' is-fav' : ''}" data-fav-id="${g.id}" aria-label="${isFav ? 'Remove from favorites' : 'Add to favorites'}" aria-pressed="${isFav}">
          ${isFav ? '♥' : '♡'}
        </button>
      </div>
      <div class="card-body">
        <div class="card-title-row">
          <h2 class="card-title">${g.title}</h2>
          <span class="card-langs">${g.languages.join(' · ')}</span>
        </div>
        <p class="card-tagline">${g.tagline}</p>
        <div class="card-progress">
          <span>Status</span>
          <span>${prog.summary}</span>
        </div>
        <div class="card-actions">
          <button type="button" class="btn btn-primary" data-play-id="${g.id}">▶ Play</button>
          <button type="button" class="btn btn-outline" data-info-id="${g.id}">Info</button>
          <a href="${g.apkUrl}" download="${g.apkName}" class="btn btn-apk" title="Download signed Android APK">APK ⬇</a>
        </div>
      </div>
    `;
    gamesGrid.appendChild(card);
  }
}

function renderApkSection() {
  apkList.replaceChildren(
    ...GAME_CATALOG.map((g) => {
      const el = document.createElement('div');
      el.className = 'apk-item';
      el.innerHTML = `
        <div class="apk-item-info">
          <strong>${g.title}</strong>
          <span>${g.apkName} · ${g.apkSize} · ${g.androidPkg}</span>
        </div>
        <a href="${g.apkUrl}" download="${g.apkName}" class="btn btn-apk">⬇ APK</a>
      `;
      return el;
    })
  );
}

// ==========================================================================
// Play Theatre & Details Modals
// ==========================================================================
function openTheatre(gameId) {
  const g = GAME_CATALOG.find((x) => x.id === gameId);
  if (!g) return;
  closeDetails();
  activeTheatreGame = g;
  recordRecent(g.id);

  theatreTitle.textContent = g.title;
  theatreGenre.textContent = g.genre;
  theatreNewtab.href = g.playUrl;
  theatreApk.href = g.apkUrl;
  theatreApk.setAttribute('download', g.apkName);

  theatreControlsList.replaceChildren(
    ...g.controls.map((c) => {
      const li = document.createElement('li');
      li.innerHTML = `<kbd>${c.key}</kbd><span>${c.action}</span>`;
      return li;
    })
  );
  theatreControlsDrawer.hidden = true;
  theatreControlsBtn.setAttribute('aria-expanded', 'false');

  theatreIframe.src = g.playUrl;
  theatreModal.hidden = false;
  document.body.style.overflow = 'hidden';

  theatreIframe.onload = () => {
    try { theatreIframe.contentWindow?.focus(); } catch {}
  };
}

function closeTheatre() {
  if (!activeTheatreGame) return;
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  }
  theatreIframe.src = 'about:blank';
  theatreModal.hidden = true;
  document.body.style.overflow = '';
  activeTheatreGame = null;
  // Refresh live localStorage high scores earned during the session!
  updateMetrics();
  renderGrid();
}

function openDetails(gameId) {
  const g = GAME_CATALOG.find((x) => x.id === gameId);
  if (!g) return;
  activeDetailsGame = g;
  detailsImg.src = g.coverUrl;
  detailsImg.alt = `${g.title} preview`;
  detailsGenre.textContent = g.genre;
  detailsVersion.textContent = `v${g.version} · ${g.playTime} · APK ${g.apkSize}`;
  detailsTitle.textContent = g.title;
  detailsDesc.textContent = g.description;
  detailsTab.href = g.playUrl;
  detailsApk.href = g.apkUrl;
  detailsApk.setAttribute('download', g.apkName);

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
      li.innerHTML = `<kbd>${c.key}</kbd><span>${c.action}</span>`;
      return li;
    })
  );

  detailsModal.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeDetails() {
  if (!activeDetailsGame) return;
  detailsModal.hidden = true;
  if (!activeTheatreGame) document.body.style.overflow = '';
  activeDetailsGame = null;
}

// ==========================================================================
// Event Listeners
// ==========================================================================
btnTheme.addEventListener('click', () => {
  applyTheme(document.body.classList.contains('light-mode') ? 'dark' : 'light');
});

searchInput.addEventListener('input', () => {
  searchQuery = searchInput.value;
  renderGrid();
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
  renderGrid();
});

btnResetFilters.addEventListener('click', () => {
  activeFilter = 'all';
  searchQuery = '';
  searchInput.value = '';
  filterPills.querySelectorAll('.pill').forEach((p) => {
    const active = p.getAttribute('data-filter') === 'all';
    p.classList.toggle('is-active', active);
    p.setAttribute('aria-pressed', String(active));
  });
  renderGrid();
});

heroBtnPlay.addEventListener('click', () => openTheatre(featuredId));
heroPlayOverlay.addEventListener('click', () => openTheatre(featuredId));
document.querySelector('.hero-media').addEventListener('click', (e) => {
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
theatreReload.addEventListener('click', () => {
  if (!activeTheatreGame) return;
  theatreIframe.src = activeTheatreGame.playUrl;
});
theatreFullscreen.addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else theatreShell.requestFullscreen?.().catch(() => {});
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
  if (e.key === '/' && !activeTheatreGame && !activeDetailsGame && document.activeElement !== searchInput) {
    e.preventDefault();
    searchInput.focus();
  } else if (e.key === 'Escape') {
    if (activeDetailsGame) closeDetails();
    else if (activeTheatreGame) closeTheatre();
  }
});

// Boot
initTheme();
renderHero(featuredId);
updateMetrics();
renderGrid();
renderApkSection();
