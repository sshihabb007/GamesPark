// GamesPark — Reusable Zero-Dependency PWA Service Worker & Install Runtime
// Loaded by both the GamesPark Hub (index.html) and all 30 standalone games (games/<slug>/index.html).
// Exposes window.GamesParkPWA = { promptInstall, openGuide, isStandalone, canNativePrompt }.

(function () {
  'use strict';

  if (window.__GAMESPARK_PWA_INIT__) return;
  window.__GAMESPARK_PWA_INIT__ = true;

  // =========================================================================
  // Configuration & Context Detection
  // =========================================================================
  const scriptEl =
    document.currentScript ||
    document.querySelector('script[src*="pwa-install.js"]');

  function deriveAppName() {
    const attr = scriptEl && scriptEl.getAttribute('data-pwa-app');
    if (attr && attr.trim()) return attr.trim();
    const rawTitle = (document.title || 'GamesPark').trim();
    return rawTitle.replace(/\s*[—–|-]\s*(MHS Arcade|GamesPark).*$/i, '').trim() || 'GamesPark';
  }

  function detectIsHub() {
    if (scriptEl && scriptEl.hasAttribute('data-pwa-hub')) {
      return scriptEl.getAttribute('data-pwa-hub') === 'true';
    }
    return !/\/games\/[^/]+\//i.test(window.location.pathname || '');
  }

  function deriveSlug() {
    const match = (window.location.pathname || '').match(/\/games\/([^/]+)\//i);
    return match ? match[1].toLowerCase() : 'hub';
  }

  const appName = deriveAppName();
  const isHub = detectIsHub();
  const appSlug = deriveSlug();
  const hubUrl =
    (scriptEl && scriptEl.getAttribute('data-pwa-hub-url')) || '../../index.html';
  const dismissKey = `gamespark_pwa_dismissed_${appSlug}`;

  let inIframe = false;
  try {
    inIframe = window.self !== window.top;
  } catch {
    inIframe = true;
  }

  let forceInstallBanner = false;
  try {
    const params = new URLSearchParams(window.location.search || '');
    const flag = (params.get('install') || '').toLowerCase();
    forceInstallBanner = flag === '1' || flag === 'true';
  } catch {
    forceInstallBanner = false;
  }

  // =========================================================================
  // Runtime State
  // =========================================================================
  let deferredPrompt = null;
  let installedNow = false;
  let stylesInjected = false;
  let bannerEl = null;
  let modalEl = null;
  let toastEl = null;
  let toastTimer = null;
  let lastFocusedEl = null;
  let activeGuideTab = null;

  function checkStandaloneMode() {
    try {
      if (window.navigator && window.navigator.standalone === true) return true;
      if (typeof window.matchMedia === 'function') {
        if (window.matchMedia('(display-mode: standalone)').matches) return true;
        if (window.matchMedia('(display-mode: window-controls-overlay)').matches) return true;
        if (window.matchMedia('(display-mode: fullscreen)').matches) return true;
      }
      if (document.referrer && document.referrer.startsWith('android-app://')) return true;
    } catch {
      // Ignore restricted matchMedia contexts
    }
    return false;
  }

  function isStandalone() {
    return installedNow || checkStandaloneMode();
  }

  function canNativePrompt() {
    return Boolean(deferredPrompt);
  }

  function detectPlatform() {
    const ua = navigator.userAgent || '';
    const isIPadOS =
      navigator.platform === 'MacIntel' &&
      typeof navigator.maxTouchPoints === 'number' &&
      navigator.maxTouchPoints > 1;
    if (/iPad|iPhone|iPod/i.test(ua) || isIPadOS) return 'ios';
    if (/Android/i.test(ua)) return 'android';
    return 'desktop';
  }

  function isDismissedInSession() {
    try {
      return window.sessionStorage.getItem(dismissKey) === '1';
    } catch {
      return false;
    }
  }

  function markDismissedInSession() {
    try {
      window.sessionStorage.setItem(dismissKey, '1');
    } catch {
      // Ignore storage restrictions
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getDeclaredIconHref() {
    const apple = document.querySelector('link[rel="apple-touch-icon"]');
    if (apple && apple.getAttribute('href')) return apple.getAttribute('href');
    const pngIcon = document.querySelector('link[rel="icon"][type="image/png"]');
    if (pngIcon && pngIcon.getAttribute('href')) return pngIcon.getAttribute('href');
    return '';
  }

  function hasExistingHubLink() {
    const links = document.querySelectorAll('a[href]');
    for (let i = 0; i < links.length; i += 1) {
      const href = (links[i].getAttribute('href') || '').trim();
      if (
        href === '../../index.html' ||
        href === '../../' ||
        href === '../..' ||
        /\/\.\.\/\.\.\/index\.html$/i.test(href)
      ) {
        return true;
      }
    }
    return false;
  }

  // =========================================================================
  // Auto Service Worker Registration (HTTPS & localhost; silent on file://)
  // =========================================================================
  function registerServiceWorker() {
    try {
      if (!('serviceWorker' in navigator)) return;
      const proto = window.location.protocol;
      const host = window.location.hostname;
      const isLocal =
        host === 'localhost' ||
        host === '127.0.0.1' ||
        host === '[::1]' ||
        host.endsWith('.localhost');
      if (proto !== 'https:' && !(proto === 'http:' && isLocal)) return;

      const hadController = Boolean(navigator.serviceWorker.controller);
      let reloading = false;

      if (hadController && typeof navigator.serviceWorker.addEventListener === 'function') {
        navigator.serviceWorker.addEventListener('controllerchange', () => {
          if (!hadController || reloading) return;
          const reloadKey = `gp_sw_reloaded_${window.location.pathname || '/'}`;
          const now = Date.now();
          try {
            const lastReload = Number(window.sessionStorage.getItem(reloadKey) || '0');
            if (Number.isFinite(lastReload) && lastReload > 0 && now - lastReload < 15000) {
              return;
            }
            window.sessionStorage.setItem(reloadKey, String(now));
          } catch {
            return;
          }
          reloading = true;
          window.location.reload();
        });
      }

      navigator.serviceWorker
        .register('./sw.js', { scope: './', updateViaCache: 'none' })
        .then((reg) => {
          if (reg && typeof reg.update === 'function') {
            reg.update().catch(() => {});
          }
        })
        .catch(() => {});
    } catch {
      // Silent fallback on restricted WebViews / file://
    }
  }

  registerServiceWorker();

  // =========================================================================
  // Capture Native Install Lifecycle Immediately
  // =========================================================================
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    syncInstallButtons();
    updateBannerState();
    updateModalNativeButton();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installedNow = true;
    removeBanner();
    closeGuide();
    syncInstallButtons();
    showToast(`${appName} installed! Launch anytime from your Home Screen.`);
  });

  try {
    const mq = window.matchMedia && window.matchMedia('(display-mode: standalone)');
    if (mq && typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', () => {
        if (isStandalone()) {
          removeBanner();
          closeGuide();
        }
        syncInstallButtons();
      });
    }
  } catch {
    // Ignore older browsers without MediaQueryList.addEventListener
  }

  // =========================================================================
  // Scoped Styles (Matches v5 shihabCV DESIGN.md Dark & Light Tokens)
  // =========================================================================
  const FALLBACK_ICON_SVG =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="2" y="6" width="20" height="12" rx="4"/>' +
    '<path d="M6 12h4M8 10v4M15 11h.01M18 13h.01"/>' +
    '</svg>';

  const DOWNLOAD_ICON_SVG =
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>' +
    '<polyline points="7 10 12 15 17 10"/>' +
    '<line x1="12" y1="15" x2="12" y2="3"/>' +
    '</svg>';

  function ensureStyles() {
    if (stylesInjected) return;
    stylesInjected = true;

    const style = document.createElement('style');
    style.id = 'gp-pwa-styles';
    style.textContent = `
      :root {
        --gp-pwa-bg: #070B14;
        --gp-pwa-surface: #111526;
        --gp-pwa-surface-elev: #161C32;
        --gp-pwa-hover: #1A2033;
        --gp-pwa-border: #1F293B;
        --gp-pwa-border-accent: rgba(59, 130, 246, 0.45);
        --gp-pwa-text: #F8FAFC;
        --gp-pwa-muted: #94A3B8;
        --gp-pwa-accent: #3B82F6;
        --gp-pwa-accent-hover: #2563EB;
        --gp-pwa-gradient: linear-gradient(135deg, #3B82F6 0%, #8B5CF6 100%);
        --gp-pwa-green-bg: rgba(16, 185, 129, 0.14);
        --gp-pwa-green-text: #10B981;
        --gp-pwa-backdrop: rgba(7, 11, 20, 0.76);
        --gp-pwa-shadow: 0 20px 50px rgba(0, 0, 0, 0.55);
      }

      body.light-mode,
      html.light-mode {
        --gp-pwa-bg: #F2EFE9;
        --gp-pwa-surface: #FAF8F2;
        --gp-pwa-surface-elev: #FFFFFF;
        --gp-pwa-hover: #E8E4DB;
        --gp-pwa-border: #D5CFC4;
        --gp-pwa-border-accent: rgba(59, 130, 246, 0.45);
        --gp-pwa-text: #36312B;
        --gp-pwa-muted: #736C61;
        --gp-pwa-accent: #3B82F6;
        --gp-pwa-accent-hover: #2563EB;
        --gp-pwa-gradient: linear-gradient(135deg, #3B82F6 0%, #3B82F6 100%);
        --gp-pwa-green-bg: rgba(16, 185, 129, 0.12);
        --gp-pwa-green-text: #059669;
        --gp-pwa-backdrop: rgba(54, 49, 43, 0.48);
        --gp-pwa-shadow: 0 18px 44px rgba(54, 49, 43, 0.18);
      }

      /* Standalone Floating Install Pill (Top-Anchored, Auto-Hidden During Gameplay) */
      .gp-pwa-banner {
        position: fixed;
        top: max(8px, var(--gp-safe-top, env(safe-area-inset-top, 0px)));
        left: 50%;
        bottom: auto;
        transform: translateX(-50%);
        z-index: 2147483000;
        box-sizing: border-box;
        width: max-content;
        max-width: calc(100% - 20px);
        padding: 7px 10px;
        border-radius: 12px;
        background: color-mix(in srgb, var(--gp-pwa-surface) 94%, transparent);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border: 1px solid var(--gp-pwa-border-accent);
        box-shadow: var(--gp-pwa-shadow), 0 0 0 1px rgba(59, 130, 246, 0.12);
        color: var(--gp-pwa-text);
        font-family: 'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 12.5px;
        line-height: 1.3;
        display: flex;
        align-items: center;
        gap: 8px;
        pointer-events: auto;
        touch-action: manipulation;
        animation: gpPwaSlideDown 200ms cubic-bezier(0.2, 0.8, 0.2, 1);
      }

      .gp-pwa-banner[hidden] {
        display: none !important;
      }

      .gp-pwa-banner.gp-pwa-banner--compact {
        left: auto;
        right: max(10px, var(--gp-safe-right, env(safe-area-inset-right, 0px)));
        transform: none;
        padding: 5px 7px;
        border-radius: 999px;
        gap: 6px;
        animation: gpPwaSlideDownCompact 180ms cubic-bezier(0.2, 0.8, 0.2, 1);
      }

      .gp-pwa-banner--compact .gp-pwa-app-icon {
        width: 24px;
        height: 24px;
        border-radius: 999px;
      }

      .gp-pwa-banner--compact .gp-pwa-btn-primary {
        min-height: 28px;
        padding: 4px 10px;
        border-radius: 999px;
        font-size: 11.5px;
        gap: 5px;
      }

      .gp-pwa-banner--compact .gp-pwa-btn-dismiss {
        width: 26px;
        height: 26px;
        border-radius: 999px;
        font-size: 15px;
      }

      .gp-pwa-banner *,
      .gp-pwa-banner *::before,
      .gp-pwa-banner *::after,
      .gp-pwa-modal-backdrop *,
      .gp-pwa-modal-backdrop *::before,
      .gp-pwa-modal-backdrop *::after {
        box-sizing: border-box;
      }

      @keyframes gpPwaSlideDown {
        from { transform: translate(-50%, -8px); opacity: 0; }
        to { transform: translate(-50%, 0); opacity: 1; }
      }

      @keyframes gpPwaSlideDownCompact {
        from { transform: translateY(-8px); opacity: 0; }
        to { transform: translateY(0); opacity: 1; }
      }

      @keyframes gpPwaSlideUp {
        from { transform: translate(-50%, 10px); }
        to { transform: translate(-50%, 0); }
      }

      .gp-pwa-banner-hub {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        padding: 6px 10px;
        min-height: 32px;
        border-radius: 7px;
        border: 1px solid var(--gp-pwa-border);
        background: var(--gp-pwa-hover);
        color: var(--gp-pwa-text);
        font-size: 12px;
        font-weight: 600;
        text-decoration: none;
        white-space: nowrap;
        flex-shrink: 0;
        transition: border-color 140ms ease, background-color 140ms ease;
      }

      .gp-pwa-banner-hub:hover {
        border-color: var(--gp-pwa-accent);
        color: var(--gp-pwa-text);
      }

      .gp-pwa-banner-info {
        display: flex;
        align-items: center;
        gap: 9px;
        min-width: 0;
        flex: 1 1 auto;
      }

      .gp-pwa-app-icon {
        width: 30px;
        height: 30px;
        border-radius: 7px;
        background: var(--gp-pwa-hover);
        border: 1px solid var(--gp-pwa-border);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: var(--gp-pwa-accent);
        overflow: hidden;
        flex-shrink: 0;
      }

      .gp-pwa-app-icon img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }

      .gp-pwa-banner-copy {
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 1px;
        text-align: left;
      }

      .gp-pwa-banner-title {
        font-size: 12.5px;
        font-weight: 700;
        color: var(--gp-pwa-text);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 260px;
      }

      .gp-pwa-banner-sub {
        font-size: 11px;
        font-weight: 500;
        color: var(--gp-pwa-muted);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .gp-pwa-banner-actions {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        flex-shrink: 0;
      }

      .gp-pwa-btn-primary {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        min-height: 32px;
        padding: 6px 13px;
        border-radius: 7px;
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: var(--gp-pwa-accent);
        color: #FFFFFF;
        font-family: inherit;
        font-size: 12.5px;
        font-weight: 700;
        white-space: nowrap;
        cursor: pointer;
        transition: background-color 140ms ease, transform 100ms ease;
      }

      .gp-pwa-btn-primary:hover {
        background: var(--gp-pwa-accent-hover);
      }

      .gp-pwa-btn-primary:active {
        transform: scale(0.97);
      }

      .gp-pwa-btn-dismiss {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 30px;
        height: 30px;
        padding: 0;
        border-radius: 7px;
        border: 1px solid var(--gp-pwa-border);
        background: transparent;
        color: var(--gp-pwa-muted);
        font-family: inherit;
        font-size: 17px;
        line-height: 1;
        cursor: pointer;
        flex-shrink: 0;
        transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;
      }

      .gp-pwa-btn-dismiss:hover {
        background: var(--gp-pwa-hover);
        color: var(--gp-pwa-text);
        border-color: var(--gp-pwa-border-accent);
      }

      @media (max-width: 560px) {
        .gp-pwa-banner:not(.gp-pwa-banner--compact) {
          width: calc(100% - 16px);
          max-width: calc(100% - 16px);
          padding: 7px 9px;
          gap: 7px;
        }

        .gp-pwa-banner:not(.gp-pwa-banner--compact) .gp-pwa-banner-title {
          max-width: 170px;
        }

        .gp-pwa-banner:not(.gp-pwa-banner--compact) .gp-pwa-banner-sub {
          display: none;
        }
      }

      .gp-pwa-btn-dismiss:focus {
        outline: none;
      }

      .gp-pwa-btn-dismiss:focus-visible,
      .gp-pwa-btn-primary:focus-visible,
      .gp-pwa-btn-outline:focus-visible,
      .gp-pwa-tab:focus-visible,
      .gp-pwa-banner-hub:focus-visible {
        outline: 2px solid var(--gp-pwa-accent);
        outline-offset: 2px;
      }

      /* Install Guide Modal */
      .gp-pwa-modal-backdrop {
        position: fixed;
        inset: 0;
        z-index: 2147483010;
        background: var(--gp-pwa-backdrop);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        pointer-events: auto;
        touch-action: manipulation;
        font-family: 'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        color: var(--gp-pwa-text);
      }

      .gp-pwa-modal-backdrop[hidden] {
        display: none !important;
      }

      @keyframes gpPwaPopIn {
        from { transform: translateY(6px) scale(0.98); }
        to { transform: translateY(0) scale(1); }
      }

      .gp-pwa-modal-card {
        position: relative;
        width: 100%;
        max-width: 450px;
        max-height: min(90vh, 660px);
        overflow-y: auto;
        overflow-x: hidden;
        border-radius: 14px;
        background: var(--gp-pwa-surface);
        border: 1px solid var(--gp-pwa-border);
        border-top: 3px solid var(--gp-pwa-accent);
        box-shadow: var(--gp-pwa-shadow);
        padding: 20px 22px 18px;
        text-align: left;
        touch-action: pan-y;
        animation: gpPwaPopIn 140ms cubic-bezier(0.2, 0.8, 0.2, 1);
      }

      .gp-pwa-modal-card:focus {
        outline: none;
      }

      .gp-pwa-modal-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 14px;
      }

      .gp-pwa-modal-title-wrap {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
      }

      .gp-pwa-modal-icon {
        width: 42px;
        height: 42px;
        border-radius: 10px;
      }

      .gp-pwa-modal-kicker {
        display: inline-block;
        font-size: 10.5px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--gp-pwa-accent);
        margin-bottom: 2px;
      }

      .gp-pwa-modal-title {
        margin: 0;
        font-size: 17px;
        font-weight: 800;
        line-height: 1.25;
        color: var(--gp-pwa-text);
      }

      .gp-pwa-modal-badge {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 5px 10px;
        border-radius: 999px;
        background: var(--gp-pwa-green-bg);
        color: var(--gp-pwa-green-text);
        font-size: 11.5px;
        font-weight: 600;
        margin-bottom: 14px;
      }

      .gp-pwa-modal-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: currentColor;
        flex-shrink: 0;
      }

      .gp-pwa-native-box {
        margin-bottom: 14px;
        padding: 12px;
        border-radius: 10px;
        background: rgba(59, 130, 246, 0.1);
        border: 1px solid var(--gp-pwa-border-accent);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }

      .gp-pwa-native-box[hidden] {
        display: none !important;
      }

      .gp-pwa-native-box span {
        font-size: 12.5px;
        font-weight: 600;
        color: var(--gp-pwa-text);
      }

      .gp-pwa-tabs {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 6px;
        margin-bottom: 14px;
        padding: 4px;
        border-radius: 10px;
        background: var(--gp-pwa-bg);
        border: 1px solid var(--gp-pwa-border);
      }

      .gp-pwa-tab {
        border: none;
        border-radius: 7px;
        padding: 7px 8px;
        background: transparent;
        color: var(--gp-pwa-muted);
        font-family: inherit;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        transition: background-color 140ms ease, color 140ms ease;
      }

      .gp-pwa-tab:hover {
        color: var(--gp-pwa-text);
      }

      .gp-pwa-tab.is-active {
        background: var(--gp-pwa-accent);
        color: #FFFFFF;
      }

      .gp-pwa-steps {
        list-style: none;
        margin: 0 0 14px;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .gp-pwa-step {
        display: flex;
        align-items: flex-start;
        gap: 11px;
        padding: 11px 12px;
        border-radius: 9px;
        background: var(--gp-pwa-hover);
        border: 1px solid var(--gp-pwa-border);
        font-size: 13px;
        line-height: 1.45;
        color: var(--gp-pwa-text);
      }

      .gp-pwa-step-num {
        width: 24px;
        height: 24px;
        border-radius: 50%;
        background: rgba(59, 130, 246, 0.16);
        color: var(--gp-pwa-accent);
        font-size: 12px;
        font-weight: 800;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        margin-top: 1px;
      }

      .gp-pwa-step strong {
        color: var(--gp-pwa-text);
        font-weight: 700;
      }

      .gp-pwa-inline-kbd {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 1px 6px;
        border-radius: 5px;
        border: 1px solid var(--gp-pwa-border);
        background: var(--gp-pwa-surface);
        color: var(--gp-pwa-text);
        font-size: 11.5px;
        font-weight: 700;
        vertical-align: middle;
      }

      .gp-pwa-modal-note {
        margin: 0 0 16px;
        font-size: 12px;
        line-height: 1.45;
        color: var(--gp-pwa-muted);
      }

      .gp-pwa-modal-foot {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 8px;
      }

      .gp-pwa-btn-outline {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 36px;
        padding: 8px 16px;
        border-radius: 7px;
        border: 1px solid var(--gp-pwa-border);
        background: transparent;
        color: var(--gp-pwa-text);
        font-family: inherit;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        transition: background-color 140ms ease, border-color 140ms ease;
      }

      .gp-pwa-btn-outline:hover {
        background: var(--gp-pwa-hover);
        border-color: var(--gp-pwa-accent);
      }

      /* Brief Status Toast */
      .gp-pwa-toast {
        position: fixed;
        left: 50%;
        bottom: max(18px, env(safe-area-inset-bottom, 0px));
        transform: translateX(-50%);
        z-index: 2147483020;
        max-width: calc(100vw - 24px);
        padding: 10px 16px;
        border-radius: 10px;
        background: var(--gp-pwa-surface);
        border: 1px solid var(--gp-pwa-border-accent);
        box-shadow: var(--gp-pwa-shadow);
        color: var(--gp-pwa-text);
        font-family: 'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 13px;
        font-weight: 600;
        text-align: center;
        pointer-events: none;
        animation: gpPwaSlideUp 180ms ease-out;
      }

      /* Injected Game HUD Haptics Button */
      .gp-hud-haptics-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        cursor: pointer;
        touch-action: manipulation;
      }

      /* Injected Game HUD Graphics Quality / Anti-Lag Button */
      .gp-hud-quality-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        flex-shrink: 0;
        cursor: pointer;
        touch-action: manipulation;
        font-family: 'Inter', system-ui, -apple-system, sans-serif;
        font-size: 10.5px;
        font-weight: 800;
        letter-spacing: 0.04em;
        line-height: 1;
        padding: 0 7px;
        min-width: 38px;
      }
      .gp-hud-quality-btn[data-gp-quality-tier="ultra"] {
        border-color: rgba(56, 189, 248, 0.55) !important;
        color: #38bdf8 !important;
      }
      .gp-hud-quality-btn[data-gp-quality-tier="high"] {
        border-color: rgba(52, 211, 153, 0.55) !important;
        color: #34d399 !important;
      }
      .gp-hud-quality-btn[data-gp-quality-tier="medium"] {
        border-color: rgba(251, 191, 36, 0.55) !important;
        color: #fbbf24 !important;
      }
      .gp-hud-quality-btn[data-gp-quality-tier="eco"] {
        border-color: rgba(244, 114, 182, 0.55) !important;
        color: #f472b6 !important;
      }
      html[data-gp-quality="eco"] .hud,
      html[data-gp-quality="eco"] .hud *,
      html[data-gp-quality="eco"] .overlay-card,
      html[data-gp-quality="eco"] .gp-pwa-modal-backdrop {
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }

      .gp-hud-haptics-btn svg {
        width: 17px;
        height: 17px;
        flex-shrink: 0;
        pointer-events: none;
      }

      .gp-hud-haptics-btn.is-haptics-off {
        opacity: 0.68;
      }

      .gp-hud-haptics-btn:focus-visible {
        outline: 2px solid var(--gp-pwa-accent, #3B82F6);
        outline-offset: 2px;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function renderAppIconMarkup(extraClass) {
    const cls = extraClass ? `gp-pwa-app-icon ${extraClass}` : 'gp-pwa-app-icon';
    const iconHref = getDeclaredIconHref();
    if (!iconHref) {
      return `<span class="${cls}" aria-hidden="true">${FALLBACK_ICON_SVG}</span>`;
    }
    return `<span class="${cls}" aria-hidden="true"><img src="${escapeHtml(iconHref)}" alt="" width="30" height="30" decoding="async"></span>`;
  }

  function attachIconFallback(container) {
    if (!container) return;
    const imgs = container.querySelectorAll('.gp-pwa-app-icon img');
    for (let i = 0; i < imgs.length; i += 1) {
      imgs[i].addEventListener('error', function onErr() {
        const parent = this.parentElement;
        if (parent) parent.innerHTML = FALLBACK_ICON_SVG;
      });
    }
  }

  function blockUnderlyingGameInput(el) {
    const stop = (e) => e.stopPropagation();
    el.addEventListener('pointerdown', stop);
    el.addEventListener('mousedown', stop);
    el.addEventListener('touchstart', stop, { passive: true });
    el.addEventListener('touchend', stop, { passive: true });
  }

  // =========================================================================
  // Toast Notification
  // =========================================================================
  function showToast(message) {
    ensureStyles();
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'gp-pwa-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = message;
    toastEl.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (toastEl) toastEl.hidden = true;
    }, 3200);
  }

  // =========================================================================
  // Install Guide Modal (Tailored for iOS, Android, Desktop)
  // =========================================================================
  const GUIDE_DATA = {
    android: {
      label: 'Android',
      steps: (name) => [
        `Tap the browser menu <span class="gp-pwa-inline-kbd">⋮</span> in the top-right corner of Chrome or Edge.`,
        `Tap <strong>"Install app"</strong> or <strong>"Add to Home screen"</strong>.`,
        `Confirm <strong>"Install"</strong> — <strong>${escapeHtml(name)}</strong> will appear as a standalone icon on your Home Screen.`,
      ],
      note: 'Works offline after opening once. On supported Android browsers, tapping Install also triggers the native install sheet directly.',
    },
    ios: {
      label: 'iOS Safari',
      steps: (name) => [
        `Tap the <strong>Share</strong> button <span class="gp-pwa-inline-kbd" aria-label="Share icon">⎋</span> (square with upward arrow) in Safari's toolbar.`,
        `Scroll down and tap <strong>"Add to Home Screen"</strong>.`,
        `Tap <strong>"Add"</strong> in the top-right corner to launch <strong>${escapeHtml(name)}</strong> full-screen from your Home Screen.`,
      ],
      note: 'Tip: On iPhone and iPad, open this page in Safari to add a standalone Home Screen app shortcut.',
    },
    desktop: {
      label: 'Desktop',
      steps: (name) => [
        `Click the <strong>Install</strong> icon <span class="gp-pwa-inline-kbd">⊕</span> on the right side of the Chrome or Edge address bar.`,
        `Or open the browser menu <span class="gp-pwa-inline-kbd">⋮</span> → <strong>Cast, save, and share</strong> → <strong>Install page as app</strong>.`,
        `Click <strong>"Install"</strong> to launch <strong>${escapeHtml(name)}</strong> in its own standalone window — even offline.`,
      ],
      note: 'Available in Chrome, Edge, Brave, and other Chromium desktop browsers.',
    },
  };

  function renderGuideSteps(platformKey) {
    if (!modalEl) return;
    const key = GUIDE_DATA[platformKey] ? platformKey : detectPlatform();
    activeGuideTab = key;
    const info = GUIDE_DATA[key];

    const tabs = modalEl.querySelectorAll('.gp-pwa-tab');
    for (let i = 0; i < tabs.length; i += 1) {
      const active = tabs[i].getAttribute('data-gp-tab') === key;
      tabs[i].classList.toggle('is-active', active);
      tabs[i].setAttribute('aria-selected', String(active));
    }

    const listEl = modalEl.querySelector('#gp-pwa-steps-list');
    if (listEl) {
      const steps = info.steps(appName);
      listEl.innerHTML = steps
        .map(
          (html, idx) =>
            `<li class="gp-pwa-step"><span class="gp-pwa-step-num">${idx + 1}</span><span>${html}</span></li>`
        )
        .join('');
    }

    const noteEl = modalEl.querySelector('#gp-pwa-guide-note');
    if (noteEl) noteEl.textContent = info.note;
  }

  function updateModalNativeButton() {
    if (!modalEl) return;
    const box = modalEl.querySelector('#gp-pwa-native-box');
    if (box) {
      box.hidden = !canNativePrompt() || isStandalone();
    }
  }

  function ensureModal() {
    if (modalEl) return modalEl;
    ensureStyles();

    const detected = detectPlatform();
    const backdrop = document.createElement('div');
    backdrop.id = 'gp-pwa-modal';
    backdrop.className = 'gp-pwa-modal-backdrop';
    backdrop.setAttribute('data-pwa-modal', 'true');
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'gp-pwa-modal-title');
    backdrop.hidden = true;

    backdrop.innerHTML = `
      <div class="gp-pwa-modal-card" tabindex="-1">
        <div class="gp-pwa-modal-head">
          <div class="gp-pwa-modal-title-wrap">
            ${renderAppIconMarkup('gp-pwa-modal-icon')}
            <div>
              <span class="gp-pwa-modal-kicker">Install Standalone App</span>
              <h2 id="gp-pwa-modal-title" class="gp-pwa-modal-title">Install ${escapeHtml(appName)}</h2>
            </div>
          </div>
          <button type="button" class="gp-pwa-btn-dismiss" data-gp-close="true" aria-label="Close install guide">&times;</button>
        </div>

        <div class="gp-pwa-modal-badge">
          <span class="gp-pwa-modal-dot" aria-hidden="true"></span>
          <span>Offline-ready · Full-screen Home Screen shortcut</span>
        </div>

        <div id="gp-pwa-native-box" class="gp-pwa-native-box" hidden>
          <span>Instant install is ready on this browser</span>
          <button type="button" class="gp-pwa-btn-primary" data-gp-native-install="true" data-gp-pwa-internal="true">
            ${DOWNLOAD_ICON_SVG}
            <span>Install Now</span>
          </button>
        </div>

        <div class="gp-pwa-tabs" role="tablist" aria-label="Select device platform">
          <button type="button" class="gp-pwa-tab" role="tab" data-gp-tab="android" aria-selected="false">Android</button>
          <button type="button" class="gp-pwa-tab" role="tab" data-gp-tab="ios" aria-selected="false">iOS Safari</button>
          <button type="button" class="gp-pwa-tab" role="tab" data-gp-tab="desktop" aria-selected="false">Desktop</button>
        </div>

        <ol id="gp-pwa-steps-list" class="gp-pwa-steps"></ol>
        <p id="gp-pwa-guide-note" class="gp-pwa-modal-note"></p>

        <div class="gp-pwa-modal-foot">
          <button type="button" class="gp-pwa-btn-outline" data-gp-close="true">Got it</button>
        </div>
      </div>
    `;

    attachIconFallback(backdrop);
    blockUnderlyingGameInput(backdrop);

    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) {
        closeGuide();
        return;
      }
      const closeBtn = event.target.closest('[data-gp-close]');
      if (closeBtn) {
        closeGuide();
        return;
      }
      const tabBtn = event.target.closest('[data-gp-tab]');
      if (tabBtn) {
        renderGuideSteps(tabBtn.getAttribute('data-gp-tab'));
        return;
      }
      const nativeBtn = event.target.closest('[data-gp-native-install]');
      if (nativeBtn) {
        promptInstall();
      }
    });

    document.body.appendChild(backdrop);
    modalEl = backdrop;
    renderGuideSteps(detected);
    updateModalNativeButton();
    return modalEl;
  }

  function openGuide(platformOverride) {
    const modal = ensureModal();
    lastFocusedEl = document.activeElement;
    renderGuideSteps(platformOverride || activeGuideTab || detectPlatform());
    updateModalNativeButton();
    modal.hidden = false;
    const card = modal.querySelector('.gp-pwa-modal-card');
    if (card && typeof card.focus === 'function') {
      try {
        card.focus({ preventScroll: true });
      } catch {
        card.focus();
      }
    }
  }

  function closeGuide() {
    if (!modalEl || modalEl.hidden) return;
    modalEl.hidden = true;
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      try {
        lastFocusedEl.focus({ preventScroll: true });
      } catch {
        // Ignore if element detached
      }
    }
    lastFocusedEl = null;
  }

  window.addEventListener(
    'keydown',
    (event) => {
      if (!modalEl || modalEl.hidden) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeGuide();
      }
    },
    true
  );

  // =========================================================================
  // Core Install Action
  // =========================================================================
  async function promptInstall() {
    if (isStandalone()) {
      showToast(`${appName} is already installed ✓`);
      return { outcome: 'already-installed' };
    }

    if (deferredPrompt) {
      const promptEvent = deferredPrompt;
      deferredPrompt = null;
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice && choice.outcome === 'accepted') {
          installedNow = true;
          removeBanner();
          closeGuide();
        }
        syncInstallButtons();
        updateBannerState();
        updateModalNativeButton();
        return choice || { outcome: 'dismissed' };
      } catch {
        syncInstallButtons();
        updateBannerState();
        openGuide();
        return { outcome: 'guide' };
      }
    }

    openGuide();
    return { outcome: 'guide' };
  }

  // =========================================================================
  // Bind All [data-pwa-install] Buttons Across Page
  // =========================================================================
  function updateButtonLabel(btn, nextText) {
    const explicit = btn.querySelector('[data-pwa-install-label]');
    if (explicit) {
      explicit.textContent = nextText;
      return;
    }
    const spans = btn.querySelectorAll('span');
    if (spans.length > 0) {
      spans[spans.length - 1].textContent = nextText;
      return;
    }
    if (btn.children.length === 0) {
      btn.textContent = nextText;
    }
  }

  function captureOriginalLabel(btn) {
    if (btn.dataset.pwaOriginalLabel !== undefined) return;
    const explicit = btn.querySelector('[data-pwa-install-label]');
    if (explicit) {
      btn.dataset.pwaOriginalLabel = explicit.textContent || '';
      return;
    }
    const spans = btn.querySelectorAll('span');
    if (spans.length > 0) {
      btn.dataset.pwaOriginalLabel = spans[spans.length - 1].textContent || '';
      return;
    }
    if (btn.children.length === 0) {
      btn.dataset.pwaOriginalLabel = btn.textContent || '';
    }
  }

  function syncInstallButtons() {
    const installed = isStandalone();
    const ready = canNativePrompt();
    const buttons = document.querySelectorAll('[data-pwa-install]:not([data-gp-pwa-internal])');

    for (let i = 0; i < buttons.length; i += 1) {
      const btn = buttons[i];
      captureOriginalLabel(btn);

      if (installed) {
        btn.classList.add('is-pwa-installed');
        btn.setAttribute('data-pwa-state', 'installed');
        btn.setAttribute('title', `${appName} is already installed`);
        updateButtonLabel(btn, 'Installed ✓');
      } else {
        btn.classList.remove('is-pwa-installed');
        btn.setAttribute('data-pwa-state', ready ? 'ready' : 'guide');
        if (btn.dataset.pwaOriginalLabel) {
          updateButtonLabel(btn, btn.dataset.pwaOriginalLabel);
        }
      }
    }
  }

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    const trigger = target.closest('[data-pwa-install]');
    if (!trigger || trigger.hasAttribute('data-gp-pwa-internal')) return;
    event.preventDefault();
    promptInstall();
  });

  // =========================================================================
  // Standalone Game Floating Install Pill (!isHub && !inIframe && !isStandalone)
  // Top-anchored pre-game pill; automatically hidden as soon as gameplay starts
  // so it never overlaps touch controls, keypads, bottom bars, or HUDs.
  // =========================================================================
  let hiddenForGameplay = false;
  let gameplayObserver = null;
  let gameplayPollTimer = null;

  const PLAYING_STATUSES = new Set([
    'playing',
    'running',
    'active',
    'racing',
    'driving',
    'flight',
    'in-game',
  ]);

  function stopGameplayWatchers() {
    if (gameplayObserver) {
      gameplayObserver.disconnect();
      gameplayObserver = null;
    }
    if (gameplayPollTimer) {
      clearInterval(gameplayPollTimer);
      gameplayPollTimer = null;
    }
    document.removeEventListener('pointerdown', onGameplayStartInteraction, true);
    document.removeEventListener('click', onGameplayStartInteraction, true);
    window.removeEventListener('keydown', onGameplayStartKey, true);
  }

  function isElementHidden(el) {
    if (!el) return true;
    if (el.hidden) return true;
    if (el.classList.contains('hidden') || el.classList.contains('is-hidden')) return true;
    try {
      const cs = window.getComputedStyle(el);
      if (
        cs.display === 'none' ||
        cs.visibility === 'hidden' ||
        (cs.opacity === '0' && cs.pointerEvents === 'none')
      ) {
        return true;
      }
    } catch {
      // Ignore computed-style errors
    }
    return false;
  }

  function isGameActivelyPlaying() {
    if (isHub) return false;

    const startOverlays = document.querySelectorAll(
      '#overlay-ready, #overlay-start, #overlay-menu, #modal-start, [data-ga-run-ready]'
    );
    if (startOverlays.length > 0) {
      let anyVisible = false;
      for (let i = 0; i < startOverlays.length; i += 1) {
        if (!isElementHidden(startOverlays[i])) {
          anyVisible = true;
          break;
        }
      }
      return !anyVisible;
    }

    if (
      document.body &&
      (document.body.classList.contains('is-playing') ||
        document.body.classList.contains('tm-playing'))
    ) {
      return true;
    }

    try {
      const ga = window.__GA__;
      if (ga) {
        const statusVal = typeof ga.status === 'function' ? ga.status() : ga.status;
        const snap = typeof ga.getState === 'function' ? ga.getState() : null;
        const rawStatus =
          statusVal ||
          (snap && (snap.status || snap.state || snap.phase)) ||
          '';
        if (PLAYING_STATUSES.has(String(rawStatus).toLowerCase())) {
          return true;
        }
      }
    } catch {
      // Ignore transient GA inspection errors during boot
    }

    return false;
  }

  function hideBannerForGameplay() {
    hiddenForGameplay = true;
    removeBanner();
    stopGameplayWatchers();
  }

  function checkGameplayAndHide() {
    if (!bannerEl || hiddenForGameplay) return;
    if (isGameActivelyPlaying()) {
      hideBannerForGameplay();
    }
  }

  function isPlayTriggerTarget(target) {
    if (!target || typeof target.closest !== 'function') return false;
    if (target.closest('#gp-pwa-banner, #gp-pwa-modal')) return false;
    return Boolean(
      target.closest(
        '[data-ga-ui="start"], [data-ga-ui="resume"], #btn-start, #btn-start-stage, #btn-start-endless, #btn-play, #start-btn, .start-btn, button[id*="start"], button[id*="play"], canvas'
      )
    );
  }

  function onGameplayStartInteraction(event) {
    if (!bannerEl || hiddenForGameplay) return;
    if (isPlayTriggerTarget(event.target)) {
      hideBannerForGameplay();
      return;
    }
    if (event.target && typeof event.target.closest === 'function' && !event.target.closest('#gp-pwa-banner, #gp-pwa-modal')) {
      setTimeout(checkGameplayAndHide, 60);
    }
  }

  function onGameplayStartKey(event) {
    if (!bannerEl || hiddenForGameplay) return;
    if (event.key === 'Enter' || event.key === ' ' || event.code === 'Space') {
      setTimeout(checkGameplayAndHide, 60);
    }
  }

  function startGameplayWatchers() {
    stopGameplayWatchers();
    document.addEventListener('pointerdown', onGameplayStartInteraction, true);
    document.addEventListener('click', onGameplayStartInteraction, true);
    window.addEventListener('keydown', onGameplayStartKey, true);

    if (typeof MutationObserver === 'function' && document.body) {
      gameplayObserver = new MutationObserver(checkGameplayAndHide);
      gameplayObserver.observe(document.body, {
        attributes: true,
        subtree: true,
        attributeFilter: ['class', 'hidden', 'style'],
      });
    }

    gameplayPollTimer = setInterval(checkGameplayAndHide, 250);
  }

  function removeBanner() {
    if (bannerEl && bannerEl.parentNode) {
      bannerEl.parentNode.removeChild(bannerEl);
    }
    bannerEl = null;
  }

  function updateBannerState() {
    if (!bannerEl) return;
    const sub = bannerEl.querySelector('.gp-pwa-banner-sub');
    if (sub) {
      sub.textContent = canNativePrompt()
        ? 'One-tap offline app install ready'
        : 'Offline-ready standalone shortcut';
    }
  }

  function mountStandaloneGameBanner() {
    if (isHub || inIframe || isStandalone() || hiddenForGameplay) return;
    if (!forceInstallBanner && isDismissedInSession()) return;
    if (isGameActivelyPlaying()) {
      hiddenForGameplay = true;
      return;
    }
    if (bannerEl) return;

    ensureStyles();

    const showHubBack = !hasExistingHubLink();
    const compact = !forceInstallBanner;
    const banner = document.createElement('aside');
    banner.id = 'gp-pwa-banner';
    banner.className = compact ? 'gp-pwa-banner gp-pwa-banner--compact' : 'gp-pwa-banner';
    banner.setAttribute('data-pwa-banner', 'true');
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', `Install ${appName} on Home Screen`);

    if (compact) {
      banner.innerHTML = `
        ${showHubBack ? `<a href="${escapeHtml(hubUrl)}" class="gp-pwa-banner-hub" title="Back to GamesPark Hub">← Hub</a>` : ''}
        ${renderAppIconMarkup('')}
        <button type="button" class="gp-pwa-btn-primary" data-gp-banner-install="true" data-gp-pwa-internal="true" title="Install ${escapeHtml(appName)} onto your device Home Screen">
          ${DOWNLOAD_ICON_SVG}
          <span>Install</span>
        </button>
        <button type="button" class="gp-pwa-btn-dismiss" data-gp-banner-dismiss="true" aria-label="Dismiss install banner" title="Dismiss">&times;</button>
      `;
    } else {
      banner.innerHTML = `
        ${showHubBack ? `<a href="${escapeHtml(hubUrl)}" class="gp-pwa-banner-hub" title="Back to GamesPark Hub">← Hub</a>` : ''}
        <div class="gp-pwa-banner-info">
          ${renderAppIconMarkup('')}
          <div class="gp-pwa-banner-copy">
            <span class="gp-pwa-banner-title">Install ${escapeHtml(appName)}</span>
            <span class="gp-pwa-banner-sub">${canNativePrompt() ? 'One-tap offline app install ready' : 'Offline-ready standalone shortcut'}</span>
          </div>
        </div>
        <div class="gp-pwa-banner-actions">
          <button type="button" class="gp-pwa-btn-primary" data-gp-banner-install="true" data-gp-pwa-internal="true">
            ${DOWNLOAD_ICON_SVG}
            <span>Install</span>
          </button>
        </div>
        <button type="button" class="gp-pwa-btn-dismiss gp-pwa-banner-dismiss-mobile" data-gp-banner-dismiss="true" aria-label="Dismiss install banner" title="Dismiss">&times;</button>
      `;
    }

    attachIconFallback(banner);
    blockUnderlyingGameInput(banner);

    banner.addEventListener('click', (event) => {
      event.stopPropagation();
      const installBtn = event.target.closest('[data-gp-banner-install]');
      if (installBtn) {
        event.preventDefault();
        promptInstall();
        return;
      }
      const dismissBtn = event.target.closest('[data-gp-banner-dismiss]');
      if (dismissBtn) {
        event.preventDefault();
        markDismissedInSession();
        removeBanner();
        stopGameplayWatchers();
      }
    });

    document.body.appendChild(banner);
    bannerEl = banner;
    startGameplayWatchers();
  }

  // =========================================================================
  // Global Haptics / Vibration Controller (Hub + All 30 Games)
  // Persists under mhs_arcade_haptics_v1 ('on' | 'off'), gates navigator.vibrate
  // and window.AndroidHaptics.vibrate with 30ms dedupe throttle, syncs via
  // storage + postMessage, and injects a matching HUD toggle next to Mute.
  // =========================================================================
  const HAPTICS_KEY = 'mhs_arcade_haptics_v1';
  const HAPTICS_DEDUPE_MS = 30;
  const hapticsListeners = new Set();

  const HAPTICS_ON_SVG =
    '<svg class="gp-haptics-icon-on" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="7" y="4" width="10" height="16" rx="2"/>' +
    '<line x1="12" y1="17" x2="12.01" y2="17"/>' +
    '<path d="M4 8v8"/><path d="M2 10v4"/>' +
    '<path d="M20 8v8"/><path d="M22 10v4"/>' +
    '</svg>';

  const HAPTICS_OFF_SVG =
    '<svg class="gp-haptics-icon-off" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" hidden>' +
    '<rect x="7" y="4" width="10" height="16" rx="2"/>' +
    '<line x1="12" y1="17" x2="12.01" y2="17"/>' +
    '<line x1="3" y1="3" x2="21" y2="21"/>' +
    '</svg>';

  function readStoredHaptics() {
    try {
      return localStorage.getItem(HAPTICS_KEY) !== 'off';
    } catch {
      return true;
    }
  }

  let hapticsEnabled = readStoredHaptics();
  let lastVibrateTs = 0;
  let rawNavigatorVibrate = null;
  let rawAndroidVibrate = null;

  function isCancelPattern(pattern) {
    if (pattern === 0 || pattern === null || pattern === undefined) return true;
    if (Array.isArray(pattern)) {
      return pattern.length === 0 || pattern.every((n) => !Number(n));
    }
    return false;
  }

  function invokeGatedVibration(fn, pattern, bypassDedupe) {
    if (typeof fn !== 'function') return false;
    if (isCancelPattern(pattern)) {
      try {
        return fn(0);
      } catch {
        return false;
      }
    }
    if (!hapticsEnabled) return false;
    const now = Date.now();
    if (!bypassDedupe && now - lastVibrateTs < HAPTICS_DEDUPE_MS) {
      return true;
    }
    lastVibrateTs = now;
    try {
      return fn(pattern);
    } catch {
      return false;
    }
  }

  function cancelActiveVibration() {
    if (typeof rawAndroidVibrate === 'function') {
      try { rawAndroidVibrate(0); } catch {}
    }
    if (typeof rawNavigatorVibrate === 'function') {
      try { rawNavigatorVibrate(0); } catch {}
    }
  }

  function installNavigatorVibrateGate() {
    try {
      if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
      if (navigator.vibrate.__gpWrapped) return;
      const orig = navigator.vibrate.bind(navigator);
      rawNavigatorVibrate = orig;
      const gated = function gpGatedVibrate(pattern) {
        return invokeGatedVibration(orig, pattern, false);
      };
      gated.__gpWrapped = true;
      try {
        Object.defineProperty(navigator, 'vibrate', {
          value: gated,
          configurable: true,
          writable: true,
        });
      } catch {
        navigator.vibrate = gated;
      }
    } catch {
      // Ignore read-only navigator environments
    }
  }

  function wrapAndroidHapticsObject(obj) {
    if (!obj || (typeof obj !== 'object' && typeof obj !== 'function')) return obj;
    try {
      if (typeof obj.vibrate !== 'function' || obj.vibrate.__gpWrapped) return obj;
      const orig = obj.vibrate.bind(obj);
      rawAndroidVibrate = orig;
      const gated = function gpGatedAndroidVibrate(ms) {
        return invokeGatedVibration(orig, ms, false);
      };
      gated.__gpWrapped = true;
      try {
        Object.defineProperty(obj, 'vibrate', {
          value: gated,
          configurable: true,
          writable: true,
        });
      } catch {
        obj.vibrate = gated;
      }
    } catch {
      // Ignore locked native WebView bridge objects
    }
    return obj;
  }

  function installAndroidHapticsGate() {
    try {
      if (window.AndroidHaptics) {
        wrapAndroidHapticsObject(window.AndroidHaptics);
        return;
      }
      let storedBridge = undefined;
      Object.defineProperty(window, 'AndroidHaptics', {
        configurable: true,
        enumerable: true,
        get() {
          return storedBridge;
        },
        set(val) {
          storedBridge = wrapAndroidHapticsObject(val);
        },
      });
    } catch {
      // Ignore non-configurable global property environments
    }
  }

  installNavigatorVibrateGate();
  installAndroidHapticsGate();

  function broadcastHapticsState(enabled) {
    const targetOrigin =
      window.location && window.location.origin && window.location.origin !== 'null'
        ? window.location.origin
        : '*';
    const payload = { type: 'GAMESPARK_HAPTICS_CHANGE', enabled: Boolean(enabled) };
    try {
      if (inIframe && window.parent) {
        window.parent.postMessage(payload, targetOrigin);
      } else if (isHub) {
        const frame = document.getElementById('theatre-iframe');
        if (frame && frame.contentWindow) {
          frame.contentWindow.postMessage(payload, targetOrigin);
        }
      }
    } catch {
      // Ignore cross-origin frame messaging errors
    }
  }

  function syncHapticsButtons() {
    const buttons = document.querySelectorAll('[data-gp-haptics-toggle]');
    for (let i = 0; i < buttons.length; i += 1) {
      const btn = buttons[i];
      btn.setAttribute('aria-pressed', String(hapticsEnabled));
      btn.setAttribute('data-gp-haptics-state', hapticsEnabled ? 'on' : 'off');
      btn.classList.toggle('is-haptics-off', !hapticsEnabled);
      btn.classList.toggle('is-off', !hapticsEnabled);
      btn.setAttribute(
        'aria-label',
        hapticsEnabled ? 'Vibration: On (tap to turn off)' : 'Vibration: Off (tap to turn on)'
      );
      btn.setAttribute('title', hapticsEnabled ? 'Vibration: On' : 'Vibration: Off');

      const iconOn = btn.querySelector('.gp-haptics-icon-on');
      const iconOff = btn.querySelector('.gp-haptics-icon-off');
      if (iconOn) iconOn.toggleAttribute('hidden', !hapticsEnabled);
      if (iconOff) iconOff.toggleAttribute('hidden', hapticsEnabled);

      const label = btn.querySelector('[data-gp-haptics-label]');
      if (label) {
        label.textContent = hapticsEnabled ? 'Vibe' : 'Vibe Off';
      }
    }
  }

  function isHapticsEnabled() {
    return hapticsEnabled;
  }

  function setHapticsEnabled(nextBool, opts) {
    const options = opts && typeof opts === 'object' ? opts : {};
    const enabled = Boolean(nextBool);
    const changed = enabled !== hapticsEnabled;
    hapticsEnabled = enabled;

    if (options.persist !== false) {
      try {
        localStorage.setItem(HAPTICS_KEY, enabled ? 'on' : 'off');
      } catch {
        // Ignore storage restrictions
      }
    }

    if (!enabled) {
      cancelActiveVibration();
    } else if (options.feedback) {
      if (typeof rawAndroidVibrate === 'function') {
        invokeGatedVibration(rawAndroidVibrate, 12, true);
      } else if (typeof rawNavigatorVibrate === 'function') {
        invokeGatedVibration(rawNavigatorVibrate, 12, true);
      }
    }

    syncHapticsButtons();

    if (options.broadcast !== false) {
      broadcastHapticsState(enabled);
    }

    if (changed) {
      for (const cb of hapticsListeners) {
        try {
          cb(enabled);
        } catch {
          // Keep other subscribers running
        }
      }
    }
    return enabled;
  }

  function toggleHaptics() {
    return setHapticsEnabled(!hapticsEnabled, { feedback: true, persist: true, broadcast: true });
  }

  function vibrateHaptics(pattern) {
    if (isCancelPattern(pattern)) {
      cancelActiveVibration();
      return true;
    }
    if (!hapticsEnabled) return false;
    if (typeof rawAndroidVibrate === 'function') {
      return invokeGatedVibration(rawAndroidVibrate, pattern, false);
    }
    if (window.AndroidHaptics && typeof window.AndroidHaptics.vibrate === 'function') {
      wrapAndroidHapticsObject(window.AndroidHaptics);
      if (typeof rawAndroidVibrate === 'function') {
        return invokeGatedVibration(rawAndroidVibrate, pattern, false);
      }
    }
    if (typeof rawNavigatorVibrate === 'function') {
      return invokeGatedVibration(rawNavigatorVibrate, pattern, false);
    }
    return false;
  }

  function onHapticsChange(cb) {
    if (typeof cb !== 'function') return () => {};
    hapticsListeners.add(cb);
    return () => {
      hapticsListeners.delete(cb);
    };
  }

  function injectGameHapticsButton() {
    if (isHub) return;
    if (document.querySelector('[data-gp-haptics-toggle]')) {
      syncHapticsButtons();
      return;
    }
    const muteBtn = document.querySelector('#btn-mute, #btn-sound, button[id*="mute"]');
    if (!muteBtn || !muteBtn.parentNode) return;

    ensureStyles();

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btn-haptics';
    btn.setAttribute('data-gp-haptics-toggle', 'hud');

    const inherited = [];
    for (let i = 0; i < muteBtn.classList.length; i += 1) {
      const cls = muteBtn.classList[i];
      if (!/^(is-muted|muted|active|is-active|is-off|sound-off)$/i.test(cls)) {
        inherited.push(cls);
      }
    }
    inherited.push('gp-hud-haptics-btn');
    btn.className = inherited.join(' ');
    btn.innerHTML = HAPTICS_ON_SVG + HAPTICS_OFF_SVG;

    const stopOnly = (e) => e.stopPropagation();
    btn.addEventListener('pointerdown', stopOnly);
    btn.addEventListener('touchstart', stopOnly, { passive: true });

    muteBtn.parentNode.insertBefore(btn, muteBtn);
    syncHapticsButtons();
  }

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    const toggleBtn = target.closest('[data-gp-haptics-toggle]');
    if (!toggleBtn) return;
    event.preventDefault();
    event.stopPropagation();
    toggleHaptics();
  });

  window.addEventListener('storage', (event) => {
    if (event.key === HAPTICS_KEY) {
      setHapticsEnabled(event.newValue !== 'off', {
        persist: false,
        broadcast: false,
        feedback: false,
      });
    }
  });

  window.addEventListener('message', (event) => {
    if (
      event.origin &&
      event.origin !== 'null' &&
      window.location &&
      window.location.origin &&
      window.location.origin !== 'null' &&
      event.origin !== window.location.origin
    ) {
      return;
    }
    const msg = event.data;
    if (!msg || typeof msg !== 'object' || msg.type !== 'GAMESPARK_HAPTICS_CHANGE') return;
    setHapticsEnabled(Boolean(msg.enabled), {
      persist: true,
      broadcast: false,
      feedback: false,
    });
  });

  // =========================================================================
  // Global Graphics Quality, Anti-Lag Governor & Fast 2D FX Helpers
  // =========================================================================
  const QUALITY_KEY = 'mhs_arcade_quality_v1';
  const QUALITY_MODES = ['auto', 'ultra', 'high', 'medium', 'eco'];
  const QUALITY_ORDER = ['ultra', 'high', 'medium', 'eco'];
  const QUALITY_PROFILES = {
    ultra: {
      tier: 'ultra',
      label: 'Ultra',
      shortLabel: 'ULT',
      dprCap: 2.0,
      shadowBlurAllowed: false,
      planarMode: 'half-res',
      bloomMode: 'quarter-pass',
      rainMultiplier: 1.0,
      instanceScale: 1.0,
      particleScale: 1.0,
      windshieldDrops: true,
      volumetricCones: true,
      motionBlur: true,
      cinematicGrade: true,
      shadowMapSize: 1024,
    },
    high: {
      tier: 'high',
      label: 'High',
      shortLabel: 'HI',
      dprCap: 1.5,
      shadowBlurAllowed: false,
      planarMode: 'fake',
      bloomMode: 'sprites',
      rainMultiplier: 0.78,
      instanceScale: 0.78,
      particleScale: 0.85,
      windshieldDrops: true,
      volumetricCones: true,
      motionBlur: true,
      cinematicGrade: true,
      shadowMapSize: 512,
    },
    medium: {
      tier: 'medium',
      label: 'Medium',
      shortLabel: 'MED',
      dprCap: 1.2,
      shadowBlurAllowed: false,
      planarMode: 'fake',
      bloomMode: 'sprites',
      rainMultiplier: 0.5,
      instanceScale: 0.55,
      particleScale: 0.6,
      windshieldDrops: false,
      volumetricCones: true,
      motionBlur: true,
      cinematicGrade: true,
      shadowMapSize: 0,
    },
    eco: {
      tier: 'eco',
      label: 'Eco Anti-Lag',
      shortLabel: 'ECO',
      dprCap: 1.0,
      shadowBlurAllowed: false,
      planarMode: 'specular',
      bloomMode: 'minimal',
      rainMultiplier: 0.25,
      instanceScale: 0.35,
      particleScale: 0.35,
      windshieldDrops: false,
      volumetricCones: false,
      motionBlur: false,
      cinematicGrade: false,
      shadowMapSize: 0,
    },
  };

  const qualityListeners = new Set();
  const glowSpriteCache = new Map();
  let cachedHwTier = null;
  let autoStepDownOffset = 0;

  function normalizeQualityMode(val) {
    const v = typeof val === 'string' ? val.trim().toLowerCase() : '';
    return QUALITY_MODES.includes(v) ? v : 'auto';
  }

  function detectHardwareTier() {
    if (cachedHwTier) return cachedHwTier;
    try {
      const cores = Number(navigator.hardwareConcurrency) || 4;
      const mem = Number(navigator.deviceMemory) || 0;
      const touch =
        (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) ||
        (navigator.maxTouchPoints || 0) > 1;
      const smallScreen = Math.min(window.innerWidth || 1280, window.innerHeight || 720) < 600;
      const isMobile = touch && smallScreen;

      let rendererName = '';
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
        if (gl) {
          const dbg = gl.getExtension('WEBGL_debug_renderer_info');
          if (dbg) {
            rendererName = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '').toLowerCase();
          }
          const lose = gl.getExtension('WEBGL_lose_context');
          if (lose) lose.loseContext();
        }
      } catch {
        // Ignore probe failures
      }

      const isSoftwareGpu = /swiftshader|llvmpipe|software|basic render/i.test(rendererName);
      const isDiscreteDesktopGpu = /nvidia|geforce|rtx|gtx|radeon rx|apple m[1-9]/i.test(rendererName);

      if (isSoftwareGpu) {
        cachedHwTier = 'eco';
      } else if (isMobile) {
        if ((mem > 0 && mem <= 3) || cores <= 4) cachedHwTier = 'eco';
        else cachedHwTier = 'medium';
      } else if (isDiscreteDesktopGpu && cores >= 6 && (mem === 0 || mem >= 8)) {
        cachedHwTier = 'ultra';
      } else if (cores >= 4 && (mem === 0 || mem >= 4)) {
        cachedHwTier = 'high';
      } else {
        cachedHwTier = 'medium';
      }
    } catch {
      cachedHwTier = 'high';
    }
    return cachedHwTier;
  }

  function readStoredQualityMode() {
    try {
      return normalizeQualityMode(localStorage.getItem(QUALITY_KEY));
    } catch {
      return 'auto';
    }
  }

  let qualityMode = readStoredQualityMode();

  function getEffectiveQualityTier() {
    if (qualityMode !== 'auto') return qualityMode;
    const baseIdx = Math.max(0, QUALITY_ORDER.indexOf(detectHardwareTier()));
    const idx = Math.min(QUALITY_ORDER.length - 1, baseIdx + autoStepDownOffset);
    return QUALITY_ORDER[idx];
  }

  function getQualityProfile() {
    const tier = getEffectiveQualityTier();
    return Object.assign({ mode: qualityMode }, QUALITY_PROFILES[tier] || QUALITY_PROFILES.high);
  }

  function applyQualityDocumentAttrs() {
    try {
      const tier = getEffectiveQualityTier();
      document.documentElement.setAttribute('data-gp-quality', tier);
      document.documentElement.setAttribute('data-gp-quality-mode', qualityMode);
    } catch {
      // Ignore early DOM errors
    }
  }

  function broadcastQualityState(mode) {
    const targetOrigin =
      window.location && window.location.origin && window.location.origin !== 'null'
        ? window.location.origin
        : '*';
    const payload = { type: 'GAMESPARK_QUALITY_CHANGE', mode: normalizeQualityMode(mode) };
    try {
      if (inIframe && window.parent) {
        window.parent.postMessage(payload, targetOrigin);
      } else if (isHub) {
        const frame = document.getElementById('theatre-iframe');
        if (frame && frame.contentWindow) {
          frame.contentWindow.postMessage(payload, targetOrigin);
        }
      }
    } catch {
      // Ignore cross-origin frame messaging errors
    }
  }

  function syncQualityButtons() {
    const prof = getQualityProfile();
    const isAuto = prof.mode === 'auto';
    const shortText = isAuto ? `AUTO` : prof.shortLabel;
    const titleText = isAuto
      ? `Graphics: Auto (${prof.label}) — tap to cycle`
      : `Graphics: ${prof.label} — tap to cycle`;
    const buttons = document.querySelectorAll('[data-gp-quality-toggle]');
    for (let i = 0; i < buttons.length; i += 1) {
      const btn = buttons[i];
      btn.setAttribute('data-gp-quality-mode', prof.mode);
      btn.setAttribute('data-gp-quality-tier', prof.tier);
      btn.setAttribute('aria-label', titleText);
      btn.setAttribute('title', titleText);
      const lbl = btn.querySelector('[data-gp-quality-label]');
      if (lbl) {
        lbl.textContent = isAuto ? `GFX: ${prof.shortLabel}` : `GFX: ${prof.shortLabel}`;
      } else {
        btn.textContent = shortText;
      }
    }
  }

  function notifyQualityListeners() {
    const prof = getQualityProfile();
    for (const cb of qualityListeners) {
      try {
        cb(prof);
      } catch {
        // Keep other subscribers running
      }
    }
  }

  function setQualityMode(nextMode, opts) {
    const options = opts && typeof opts === 'object' ? opts : {};
    const normalized = normalizeQualityMode(nextMode);
    const prevTier = getEffectiveQualityTier();
    const changed = normalized !== qualityMode;
    qualityMode = normalized;
    if (normalized === 'auto') {
      autoStepDownOffset = 0;
    }

    if (options.persist !== false) {
      try {
        localStorage.setItem(QUALITY_KEY, normalized);
      } catch {
        // Ignore storage restrictions
      }
    }

    applyQualityDocumentAttrs();
    syncQualityButtons();

    if (options.broadcast !== false) {
      broadcastQualityState(normalized);
    }

    if (options.toast) {
      const p = getQualityProfile();
      showToast(
        normalized === 'auto'
          ? `Graphics: Auto (${p.label})`
          : `Graphics: ${p.label}`
      );
    }

    if (changed || prevTier !== getEffectiveQualityTier()) {
      notifyQualityListeners();
    }
    return getQualityProfile();
  }

  function cycleQualityMode() {
    const idx = QUALITY_MODES.indexOf(qualityMode);
    const next = QUALITY_MODES[(idx + 1) % QUALITY_MODES.length];
    return setQualityMode(next, { persist: true, broadcast: true, toast: true });
  }

  function stepDownAutoQuality(reason) {
    if (qualityMode !== 'auto') return false;
    const prev = getEffectiveQualityTier();
    const baseIdx = Math.max(0, QUALITY_ORDER.indexOf(detectHardwareTier()));
    if (baseIdx + autoStepDownOffset >= QUALITY_ORDER.length - 1) return false;
    autoStepDownOffset += 1;
    const next = getEffectiveQualityTier();
    if (next === prev) return false;
    applyQualityDocumentAttrs();
    syncQualityButtons();
    if (reason) {
      showToast(`Anti-Lag: Auto-tuned to ${QUALITY_PROFILES[next].label}`);
    }
    notifyQualityListeners();
    return true;
  }

  function onQualityChange(cb) {
    if (typeof cb !== 'function') return () => {};
    qualityListeners.add(cb);
    return () => {
      qualityListeners.delete(cb);
    };
  }

  function createFpsGovernor(opts) {
    const cfg = opts && typeof opts === 'object' ? opts : {};
    const thresholdFps = Number(cfg.thresholdFps) || 44;
    const windowMs = Number(cfg.windowMs) || 2200;
    let frames = 0;
    let elapsedMs = 0;
    let lowStreak = 0;
    let lastFps = 60;
    return {
      sample(dtSec) {
        if (!Number.isFinite(dtSec) || dtSec <= 0 || dtSec > 0.25) return lastFps;
        frames += 1;
        elapsedMs += dtSec * 1000;
        if (elapsedMs >= windowMs) {
          lastFps = (frames * 1000) / elapsedMs;
          frames = 0;
          elapsedMs = 0;
          if (lastFps < thresholdFps) {
            lowStreak += 1;
            if (lowStreak >= 1) {
              lowStreak = 0;
              const stepped = stepDownAutoQuality(cfg.silent ? '' : 'fps');
              if (stepped && typeof cfg.onStepDown === 'function') {
                try { cfg.onStepDown(getQualityProfile(), lastFps); } catch {}
              }
            }
          } else {
            lowStreak = 0;
          }
        }
        return lastFps;
      },
      getFps() {
        return Math.round(lastFps);
      },
    };
  }

  function getEffectiveDpr(maxDpr) {
    const raw = Math.min(window.devicePixelRatio || 1, Number(maxDpr) || 2);
    return Math.min(raw, getQualityProfile().dprCap);
  }

  function getGlowSprite(color, radius) {
    const r = Math.max(8, Math.min(128, Math.round((Number(radius) || 24) / 4) * 4));
    const key = `${String(color || '#ffffff')}|${r}`;
    const existing = glowSpriteCache.get(key);
    if (existing) return existing;
    if (glowSpriteCache.size >= 96) {
      const oldest = glowSpriteCache.keys().next().value;
      if (oldest !== undefined) glowSpriteCache.delete(oldest);
    }
    const size = r * 2;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    if (gctx) {
      const grad = gctx.createRadialGradient(r, r, 0, r, r, r);
      grad.addColorStop(0, String(color || '#ffffff'));
      grad.addColorStop(0.38, String(color || '#ffffff'));
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      gctx.fillStyle = grad;
      gctx.fillRect(0, 0, size, size);
    }
    glowSpriteCache.set(key, c);
    return c;
  }

  function drawGlow(ctx, x, y, radius, color, alpha) {
    const prof = getQualityProfile();
    if (prof.bloomMode === 'minimal' && (alpha === undefined || alpha < 0.35)) return;
    const r = Math.max(4, Number(radius) || 18);
    const sprite = getGlowSprite(color, Math.min(64, r));
    const prevAlpha = ctx.globalAlpha;
    const prevComp = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha === undefined ? 0.55 : alpha));
    ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);
    ctx.globalCompositeOperation = prevComp;
    ctx.globalAlpha = prevAlpha;
  }

  function drawContactShadow(ctx, x, y, rx, ry, alpha) {
    const prevAlpha = ctx.globalAlpha;
    ctx.save();
    ctx.globalAlpha = alpha === undefined ? 0.42 : alpha;
    ctx.fillStyle = '#050810';
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(2, rx), Math.max(1.5, ry), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = prevAlpha;
  }

  function drawVolumetricBeam(ctx, x1, y1, x2, y2, spreadEnd, color, alpha) {
    if (!getQualityProfile().volumetricCones) return;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const startW = Math.max(2, spreadEnd * 0.16);
    const prevComp = ctx.globalCompositeOperation;
    const prevAlpha = ctx.globalAlpha;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha === undefined ? 0.24 : alpha;
    const grad = ctx.createLinearGradient(x1, y1, x2, y2);
    grad.addColorStop(0, color || 'rgba(255,244,210,0.9)');
    grad.addColorStop(1, 'rgba(255,244,210,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x1 + nx * startW, y1 + ny * startW);
    ctx.lineTo(x2 + nx * spreadEnd, y2 + ny * spreadEnd);
    ctx.lineTo(x2 - nx * spreadEnd, y2 - ny * spreadEnd);
    ctx.lineTo(x1 - nx * startW, y1 - ny * startW);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = prevComp;
    ctx.globalAlpha = prevAlpha;
  }

  function drawBatchedRain(ctx, drops, color, lineWidth) {
    if (!drops || !drops.length) return;
    const count = Math.max(1, Math.floor(drops.length * getQualityProfile().rainMultiplier));
    ctx.save();
    ctx.strokeStyle = color || 'rgba(186,220,255,0.38)';
    ctx.lineWidth = lineWidth || 1.2;
    ctx.beginPath();
    for (let i = 0; i < count; i += 1) {
      const d = drops[i];
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + (d.vx || -3), d.y + (d.len || d.vy || 14));
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawCinematicGrade(ctx, w, h, preset) {
    if (!getQualityProfile().cinematicGrade) return;
    ctx.save();
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.34, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    if (preset === 'warm-rain') {
      grad.addColorStop(0, 'rgba(255,196,120,0.03)');
      grad.addColorStop(1, 'rgba(8,14,26,0.34)');
    } else if (preset === 'neon-night') {
      grad.addColorStop(0, 'rgba(56,189,248,0.03)');
      grad.addColorStop(1, 'rgba(6,8,20,0.36)');
    } else {
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(4,8,16,0.28)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  function injectGameQualityButton() {
    if (isHub) return;
    if (document.querySelector('[data-gp-quality-toggle]')) {
      syncQualityButtons();
      return;
    }
    const anchorBtn =
      document.querySelector('#btn-haptics') ||
      document.querySelector('#btn-mute, #btn-sound, button[id*="mute"]');
    if (!anchorBtn || !anchorBtn.parentNode) return;

    ensureStyles();

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btn-quality';
    btn.setAttribute('data-gp-quality-toggle', 'hud');

    const inherited = [];
    for (let i = 0; i < anchorBtn.classList.length; i += 1) {
      const cls = anchorBtn.classList[i];
      if (!/^(is-muted|muted|active|is-active|is-off|sound-off|is-haptics-off|gp-hud-haptics-btn)$/i.test(cls)) {
        inherited.push(cls);
      }
    }
    inherited.push('gp-hud-quality-btn');
    btn.className = inherited.join(' ');

    const stopOnly = (e) => e.stopPropagation();
    btn.addEventListener('pointerdown', stopOnly);
    btn.addEventListener('touchstart', stopOnly, { passive: true });

    anchorBtn.parentNode.insertBefore(btn, anchorBtn);
    syncQualityButtons();
  }

  applyQualityDocumentAttrs();

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    const qualityBtn = target.closest('[data-gp-quality-toggle]');
    if (!qualityBtn) return;
    event.preventDefault();
    event.stopPropagation();
    cycleQualityMode();
  });

  window.addEventListener('storage', (event) => {
    if (event.key === QUALITY_KEY) {
      setQualityMode(event.newValue || 'auto', {
        persist: false,
        broadcast: false,
        toast: false,
      });
    }
  });

  window.addEventListener('message', (event) => {
    if (
      event.origin &&
      event.origin !== 'null' &&
      window.location &&
      window.location.origin &&
      window.location.origin !== 'null' &&
      event.origin !== window.location.origin
    ) {
      return;
    }
    const msg = event.data;
    if (!msg || typeof msg !== 'object' || msg.type !== 'GAMESPARK_QUALITY_CHANGE') return;
    setQualityMode(msg.mode || 'auto', {
      persist: true,
      broadcast: false,
      toast: false,
    });
  });

  // =========================================================================
  // Boot Once DOM Is Ready
  // =========================================================================
  function onDomReady() {
    syncInstallButtons();
    injectGameHapticsButton();
    syncHapticsButtons();
    injectGameQualityButton();
    syncQualityButtons();
    mountStandaloneGameBanner();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', onDomReady, { once: true });
  } else {
    onDomReady();
  }

  // =========================================================================
  // Public Global API
  // =========================================================================
  window.GamesParkPWA = {
    promptInstall,
    openGuide,
    closeGuide,
    isStandalone,
    canNativePrompt,
  };

  window.GamesParkHaptics = {
    KEY: HAPTICS_KEY,
    isEnabled: isHapticsEnabled,
    setEnabled: setHapticsEnabled,
    toggle: toggleHaptics,
    vibrate: vibrateHaptics,
    onChange: onHapticsChange,
  };

  window.GamesParkGraphics = {
    KEY: QUALITY_KEY,
    MODES: QUALITY_MODES.slice(),
    getMode: () => qualityMode,
    getEffectiveTier: getEffectiveQualityTier,
    getProfile: getQualityProfile,
    detectHardwareTier,
    setMode: setQualityMode,
    cycle: cycleQualityMode,
    stepDownAuto: stepDownAutoQuality,
    onChange: onQualityChange,
    createFpsGovernor,
    getDpr: getEffectiveDpr,
    getGlowSprite,
    drawGlow,
    drawContactShadow,
    drawVolumetricBeam,
    drawBatchedRain,
    drawCinematicGrade,
    showNotice: showToast,
  };
})();
