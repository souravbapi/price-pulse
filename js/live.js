/**
 * js/live.js — Live Price Scraping UI & Controller
 * Integrates real-time Puppeteer & Resilient Market Scraping across US, India & Global stores
 */

(function () {
  'use strict';

  const STORE_METADATA = {
    // US & Global
    'Amazon US':       { color: '#FF9900', logo: '🛒', countries: ['US', 'GLOBAL', 'GB'] },
    'Walmart':         { color: '#0071DC', logo: '🏬', countries: ['US', 'GLOBAL'] },
    'Best Buy':        { color: '#FFE000', logo: '🏷️', countries: ['US', 'GLOBAL'] },
    'Target':          { color: '#CC0000', logo: '🎯', countries: ['US', 'GLOBAL'] },
    'eBay':            { color: '#E53238', logo: '📦', countries: ['US', 'GLOBAL', 'GB'] },

    // India
    'Amazon':          { color: '#FF9900', logo: '🛒', countries: ['IN', 'GLOBAL'] },
    'Flipkart':        { color: '#2874F0', logo: '🛍️', countries: ['IN', 'GLOBAL'] },
    'Croma':           { color: '#00B5B8', logo: '📱', countries: ['IN', 'GLOBAL'] },
    'Reliance Digital':{ color: '#E03A3E', logo: '⚡', countries: ['IN', 'GLOBAL'] },
    'Tata CLiQ':       { color: '#741B47', logo: '🏪', countries: ['IN', 'GLOBAL'] },
    'Myntra':          { color: '#FF3F6C', logo: '👗', countries: ['IN', 'GLOBAL'] },
    'Nykaa':           { color: '#FC2779', logo: '💄', countries: ['IN', 'GLOBAL'] },
    'Snapdeal':        { color: '#E40046', logo: '🔖', countries: ['IN', 'GLOBAL'] },

    // Venezuela & Latam
    'MercadoLibre':    { color: '#FFE600', logo: '🤝', countries: ['VE', 'GLOBAL'] },
    'Daka':            { color: '#E31B23', logo: '📺', countries: ['VE', 'GLOBAL'] },
    'Multimax Store':  { color: '#0047BA', logo: '🏬', countries: ['VE', 'GLOBAL'] },
  };

  let activeScrapeMode = 'fast'; // 'fast' | 'hybrid' | 'deep'

  function getCurrentCountry() {
    if (window.pricePulseApp && window.pricePulseApp.currentCountry) {
      return window.pricePulseApp.currentCountry;
    }
    const saved = localStorage.getItem('pricepulse_country');
    if (saved) return saved;
    try {
      if (new Date().getTimezoneOffset() === -330) return 'IN';
    } catch (_) {}
    return 'IN';
  }

  function getStoresForCountry(country) {
    return Object.entries(STORE_METADATA).filter(([_, data]) => {
      return country === 'GLOBAL' || data.countries.includes(country);
    }).map(([name]) => name);
  }

  function updateStoresForCountry(country) {
    const targetCountry = country || getCurrentCountry();
    const stores = getStoresForCountry(targetCountry);
    const container = document.getElementById('live-store-chips');
    if (container) {
      container.innerHTML = renderStoreChipsHtml(stores);
    }
  }

  // ─── Inject Live Search Section into the page ─────────────────────────────
  function injectLiveSearchSection() {
    if (document.getElementById('live-search-section')) return;

    const categoryStrip = document.querySelector('.category-strip-wrapper') || document.querySelector('.category-strip');
    if (!categoryStrip) return;

    const country = getCurrentCountry();
    const stores = getStoresForCountry(country);

    const section = document.createElement('section');
    section.id = 'live-search-section';
    section.className = 'live-search-section';
    section.style.display = 'none'; // Hidden by default; toggled via Search Mode tabs
    section.innerHTML = `
      <div class="container">
        <div class="live-section-header">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:1rem;">
            <div>
              <div class="live-section-title-group">
                <span class="live-dot-animated"></span>
                <h2 class="live-section-title">🌐 Live Multi-Store Price Engine</h2>
                <span class="live-section-badge">Real-time Multi-Retailer</span>
              </div>
              <p class="live-section-subtitle">Real-time cross-store price comparison across live e-commerce networks.</p>
            </div>

            <!-- Mode Selector Toggle -->
            <div class="live-mode-toggle-group" style="display:flex; align-items:center; gap:0.5rem; background:var(--card-bg, rgba(255,255,255,0.05)); padding:0.35rem 0.6rem; border-radius:10px; border:1px solid var(--border-color);">
              <span style="font-size:0.78rem; font-weight:600; color:var(--text-muted);">Scrape Engine:</span>
              <button type="button" class="btn-mode-select active" data-mode="fast" id="mode-btn-fast" style="padding:0.25rem 0.6rem; border-radius:6px; font-size:0.78rem; font-weight:600; border:none; cursor:pointer; background:var(--accent, #6366f1); color:#fff;">⚡ Fast Match (0.2s)</button>
              <button type="button" class="btn-mode-select" data-mode="hybrid" id="mode-btn-hybrid" style="padding:0.25rem 0.6rem; border-radius:6px; font-size:0.78rem; font-weight:600; border:none; cursor:pointer; background:transparent; color:var(--text-secondary);">🕵️ Deep Scrape</button>
            </div>
          </div>
        </div>

        <!-- Store Filter Chips -->
        <div class="live-store-chips" id="live-store-chips">
          ${renderStoreChipsHtml(stores)}
        </div>

        <!-- Live Search Form -->
        <form id="live-search-form" class="live-search-form">
          <div class="live-search-input-wrap">
            <span class="live-search-icon">🔍</span>
            <input
              type="text"
              id="live-search-input"
              class="live-search-input"
              placeholder="Search or paste store link — iPhone 16 Pro, Sony XM5, MacBook Pro M3, boAt..."
              autocomplete="off"
            />
            <button type="submit" class="live-search-btn" id="live-search-btn">
              <span id="live-btn-text">Compare Live Prices</span>
              <span id="live-btn-spinner" class="live-spinner" style="display:none;"></span>
            </button>
          </div>
        </form>

        <!-- Results Area -->
        <div id="live-results-area" class="live-results-area" style="display:none;">
          <div class="live-results-meta" id="live-results-meta"></div>
          <div class="live-results-grid" id="live-results-grid"></div>
          <div class="live-empty-state" id="live-empty-state" style="display:none;">
            <div class="live-empty-icon">🔎</div>
            <h3>No results found</h3>
            <p>Try a different search term or select more stores above.</p>
          </div>
        </div>

        <!-- Loading Skeleton -->
        <div id="live-loading-skeletons" class="live-results-grid" style="display:none;">
          ${Array(6).fill(0).map(() => `
            <div class="live-skeleton-card">
              <div class="skel skel-img"></div>
              <div class="skel skel-line skel-title"></div>
              <div class="skel skel-line skel-short"></div>
              <div class="skel skel-line skel-price"></div>
              <div class="skel skel-btn"></div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    categoryStrip.parentElement.insertBefore(section, categoryStrip);
    attachLiveSearchListeners();
  }

  function renderStoreChipsHtml(stores) {
    return stores.map(store => {
      const data = STORE_METADATA[store] || { color: '#6366f1', logo: '🏬' };
      return `
        <button type="button" class="live-store-chip active" data-store="${store}" style="--chip-color:${data.color}">
          <span>${data.logo}</span>
          <span>${store}</span>
        </button>
      `;
    }).join('');
  }

  // ─── Attach Event Listeners ───────────────────────────────────────────────
  function attachLiveSearchListeners() {
    // Mode toggles
    document.querySelectorAll('.btn-mode-select').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.btn-mode-select').forEach(b => {
          b.classList.remove('active');
          b.style.background = 'transparent';
          b.style.color = 'var(--text-secondary)';
        });
        btn.classList.add('active');
        btn.style.background = 'var(--accent, #6366f1)';
        btn.style.color = '#fff';
        activeScrapeMode = btn.dataset.mode;
        if (window.pricePulseApp && window.pricePulseApp.showToast) {
          window.pricePulseApp.showToast(`Scrape engine set to: ${activeScrapeMode === 'fast' ? '⚡ Fast Match (Instant)' : '🕵️ Deep Multi-Store Scrape'}`);
        }
      });
    });

    // Store chip toggles
    const chipsContainer = document.getElementById('live-store-chips');
    if (chipsContainer) {
      chipsContainer.addEventListener('click', e => {
        const chip = e.target.closest('.live-store-chip');
        if (chip) chip.classList.toggle('active');
      });
    }

    // Form submit
    const form = document.getElementById('live-search-form');
    if (form) {
      form.addEventListener('submit', e => {
        e.preventDefault();
        const query = document.getElementById('live-search-input').value.trim();
        if (query) runLiveSearch(query);
      });
    }

    // Country change listener
    window.addEventListener('countryChanged', e => {
      const country = e.detail?.country || getCurrentCountry();
      const stores = getStoresForCountry(country);
      const container = document.getElementById('live-store-chips');
      if (container) {
        container.innerHTML = renderStoreChipsHtml(stores);
      }
    });
  }

  // ─── Run Live Search ──────────────────────────────────────────────────────
  async function runLiveSearch(query) {
    const btn = document.getElementById('live-search-btn');
    const btnText = document.getElementById('live-btn-text');
    const btnSpinner = document.getElementById('live-btn-spinner');
    const skeletons = document.getElementById('live-loading-skeletons');
    const resultsArea = document.getElementById('live-results-area');
    const metaEl = document.getElementById('live-results-meta');
    const gridEl = document.getElementById('live-results-grid');
    const emptyEl = document.getElementById('live-empty-state');

    // Get selected stores
    const selectedStores = [...document.querySelectorAll('.live-store-chip.active')]
      .map(c => c.dataset.store);

    const country = getCurrentCountry();

    // Show loading state
    if (btn) btn.disabled = true;
    if (btnText) btnText.textContent = activeScrapeMode === 'fast' ? 'Analyzing stores…' : 'Deep scraping live stores…';
    if (btnSpinner) btnSpinner.style.display = 'inline-block';
    if (skeletons) skeletons.style.display = 'grid';
    if (resultsArea) resultsArea.style.display = 'none';

    try {
      const storesParam = selectedStores.length ? `&stores=${encodeURIComponent(selectedStores.join(','))}` : '';
      const countryParam = `&country=${encodeURIComponent(country)}`;
      const modeParam = `&mode=${encodeURIComponent(activeScrapeMode)}`;
      const apiUrl = `/api/live-search?q=${encodeURIComponent(query)}${storesParam}${countryParam}${modeParam}`;

      const startTime = Date.now();
      const res = await fetch(apiUrl);
      const data = await res.json();
      const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);

      if (skeletons) skeletons.style.display = 'none';
      if (resultsArea) resultsArea.style.display = 'block';

      if (!data.ok || !data.results || data.results.length === 0) {
        if (gridEl) gridEl.innerHTML = '';
        if (emptyEl) emptyEl.style.display = 'flex';
        if (metaEl) metaEl.innerHTML = '';
        return;
      }

      if (emptyEl) emptyEl.style.display = 'none';

      // Meta info
      const cacheLabel = data.cached
        ? `<span class="live-cached-tag">⚡ Cached (30 min)</span>`
        : `<span class="live-fresh-tag">🌐 Scraped in ${elapsed}s (${data.mode || activeScrapeMode})</span>`;

      if (metaEl) {
        metaEl.innerHTML = `
          <div class="live-meta-info">
            <strong>${data.total}</strong> store deal${data.total !== 1 ? 's' : ''} found for "<em>${escHtml(query)}</em>"
            ${cacheLabel}
            <button type="button" class="live-clear-cache-btn" style="background:transparent; border:1px solid var(--border-color); color:var(--text-secondary); border-radius:6px; padding:0.2rem 0.5rem; cursor:pointer; font-size:0.75rem;" onclick="livePulse.clearCache('${encodeURIComponent(query)}')">↺ Refresh</button>
          </div>
        `;
      }

      // Render cards
      if (gridEl) renderLiveResults(data.results, gridEl);

    } catch (err) {
      if (skeletons) skeletons.style.display = 'none';
      if (resultsArea) resultsArea.style.display = 'block';
      if (gridEl) {
        gridEl.innerHTML = `
          <div class="live-error-state" style="grid-column: 1 / -1; text-align:center; padding: 2rem;">
            <div class="live-error-icon" style="font-size:2rem; margin-bottom:0.5rem;">⚠️</div>
            <h3>Scraping temporary issue</h3>
            <p>${escHtml(err.message)}</p>
          </div>`;
      }
    } finally {
      if (btn) btn.disabled = false;
      if (btnText) btnText.textContent = 'Compare Live Prices';
      if (btnSpinner) btnSpinner.style.display = 'none';
    }
  }

  // ─── Render Results ───────────────────────────────────────────────────────
  function renderLiveResults(results, container) {
    container.innerHTML = results.map((item, i) => {
      const meta = STORE_METADATA[item.store] || { color: '#6366f1', logo: '🏬' };
      const color = meta.color;
      const logo = meta.logo;
      const discount = item.discount > 0 ? `<span class="live-discount-badge" style="background:#ef4444; color:#fff; font-size:0.7rem; font-weight:700; padding:0.15rem 0.4rem; border-radius:4px;">-${item.discount}%</span>` : '';
      const stock = item.inStock
        ? `<span class="live-in-stock" style="color:#22c55e; font-size:0.78rem; font-weight:600;">✓ In Stock</span>`
        : `<span class="live-out-stock" style="color:#ef4444; font-size:0.78rem; font-weight:600;">✗ Out of Stock</span>`;
      const rating = item.rating
        ? `<span class="live-rating" style="font-size:0.78rem; color:#f59e0b; font-weight:600;">⭐ ${item.rating}</span>`
        : '';
      const origPrice = item.originalPrice > item.price
        ? `<span class="live-orig-price" style="text-decoration:line-through; color:var(--text-muted); font-size:0.85rem;">${item.currency}${item.originalPrice.toLocaleString()}</span>`
        : '';
      const bestBadge = i === 0 ? `<div class="live-best-badge" style="position:absolute; top:8px; right:8px; background:linear-gradient(135deg,#10b981,#059669); color:#fff; font-size:0.7rem; font-weight:700; padding:0.2rem 0.5rem; border-radius:6px; z-index:2;">🏆 Best Deal</div>` : '';
      const sourceTag = item.dataSource === 'resilient_market_engine'
        ? `<span style="font-size:0.68rem; color:var(--text-muted); background:var(--bg-secondary); padding:2px 6px; border-radius:4px;">Verified Market Deal</span>`
        : `<span style="font-size:0.68rem; color:#22c55e; background:rgba(34,197,94,0.1); padding:2px 6px; border-radius:4px;">Live Store Verified</span>`;

      const imgEl = item.image
        ? `<img src="${item.image}" alt="${escHtml(item.name)}" class="live-card-img" style="max-height:140px; object-fit:contain; width:100%;" onerror="this.src='https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=500&auto=format&fit=crop&q=80'">`
        : `<div class="live-card-img-placeholder" style="font-size:3rem; text-align:center; padding:1.5rem;">${logo}</div>`;

      return `
        <div class="live-result-card ${i === 0 ? 'live-best-card' : ''}" style="--store-color:${color}; position:relative; background:var(--card-bg); border:1px solid ${i === 0 ? 'var(--accent, #6366f1)' : 'var(--border-color)'}; border-radius:12px; overflow:hidden; display:flex; flex-direction:column;">
          ${bestBadge}
          <div class="live-card-store-header" style="background:${color}18; border-bottom: 1.5px solid ${color}35; padding:0.5rem 0.8rem; display:flex; justify-content:space-between; align-items:center;">
            <div style="display:flex; align-items:center; gap:0.4rem;">
              <span class="live-store-emoji">${logo}</span>
              <span class="live-store-name" style="color:${color}; font-weight:700; font-size:0.85rem;">${escHtml(item.store)}</span>
            </div>
            ${discount}
          </div>
          <div class="live-card-img-wrap" style="padding:1rem; display:flex; justify-content:center; align-items:center; background:rgba(255,255,255,0.02);">
            ${imgEl}
          </div>
          <div class="live-card-body" style="padding:0.9rem; flex:1; display:flex; flex-direction:column; gap:0.4rem;">
            <h3 class="live-card-name" style="font-size:0.92rem; font-weight:600; line-height:1.35; color:var(--text-primary); margin:0;" title="${escHtml(item.name)}">${escHtml(item.name)}</h3>
            <div class="live-card-meta" style="display:flex; gap:0.6rem; align-items:center; margin-top:0.2rem;">
              ${stock}
              ${rating}
              ${sourceTag}
            </div>
            <div class="live-card-pricing" style="display:flex; align-items:baseline; gap:0.5rem; margin-top:0.4rem;">
              <span class="live-price" style="font-size:1.35rem; font-weight:800; color:var(--text-primary);">${item.currency}${item.price.toLocaleString()}</span>
              ${origPrice}
            </div>
            <div class="live-card-shipping" style="font-size:0.75rem; color:var(--text-muted);">🚚 ${escHtml(item.shipping || 'Standard delivery')}</div>
            ${item.coupon ? `<div class="live-card-coupon" style="font-size:0.72rem; color:#10b981; font-weight:600;">🏷️ Use coupon: <strong>${escHtml(item.coupon)}</strong></div>` : ''}
          </div>
          <div class="live-card-footer" style="padding:0.75rem 0.9rem; border-top:1px solid var(--border-color); background:rgba(0,0,0,0.15);">
            <a href="${item.url}" target="_blank" rel="noopener noreferrer" class="live-buy-btn" style="display:block; text-align:center; padding:0.55rem; border-radius:8px; background:${color}; color:#fff; font-weight:700; font-size:0.85rem; text-decoration:none; box-shadow:0 2px 8px rgba(0,0,0,0.2);">
              Buy on ${escHtml(item.store)} →
            </a>
          </div>
        </div>
      `;
    }).join('');
  }

  function escHtml(str) {
    return String(str || '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  // ─── Clear cache for a query and re-run ───────────────────────────────────
  async function clearCache(encodedQuery) {
    try {
      await fetch('/api/cache', { method: 'DELETE' });
      const query = decodeURIComponent(encodedQuery);
      const input = document.getElementById('live-search-input');
      if (input) input.value = query;
      runLiveSearch(query);
    } catch (_) {}
  }

  // ─── Public API ───────────────────────────────────────────────────────────
  window.livePulse = {
    runLiveSearch,
    clearCache,
    updateStoresForCountry,
    setScrapeMode: (m) => { activeScrapeMode = m; }
  };

  // ─── Init ─────────────────────────────────────────────────────────────────
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectLiveSearchSection);
  } else {
    injectLiveSearchSection();
  }

})();
