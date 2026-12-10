// PricePulse Application Logic & Custom Controls

class PricePulseApp {
  constructor() {
    this.allProducts = [...PRODUCTS];
    this.products = [...PRODUCTS];
    this.activeCategory = 'all';
    this.searchQuery = '';
    
    // Country detection & store localization
    this.currentCountry = this.detectUserCountry();
    const countryConfig = (typeof COUNTRIES !== 'undefined' && COUNTRIES[this.currentCountry]) ? COUNTRIES[this.currentCountry] : { currency: 'INR' };
    this.selectedStores = this.getStoresForCountry(this.currentCountry).map(s => s.name);
    const manualCurrency = localStorage.getItem('pricepulse_currency_manual') === 'true';
    this.currentCurrency = (manualCurrency ? localStorage.getItem('pricepulse_currency') : null) || countryConfig.currency || 'INR';
    this.currentLang = this.detectUserLanguage();

    this.sortBy = 'lowest-price';
    this.minRating = 0;
    this.inStockOnly = false;
    this.minDiscount = 0;
    this.comparisonList = [];
    this.highlightDiffs = false;
    try {
      this.recentSearches = JSON.parse(localStorage.getItem('pricepulse_recent_searches') || '[]');
    } catch {
      this.recentSearches = [];
    }
    if (!Array.isArray(this.recentSearches) || this.recentSearches.length === 0) {
      this.recentSearches = ['iPhone 16 Pro', 'MacBook Pro M3', 'Sony WH-1000XM5'];
    }
    this.currentModalProduct = null;
    this.priceChartInstance = null;
    this.theme = localStorage.getItem('pricepulse_theme') || 'dark';
    this.newLaunchOnly = false;
    this.currentPage = 1;
    this.pageSize = 24;
    this.viewMode = localStorage.getItem('pricepulse_view') || 'grid';
    this.currentFilteredProducts = [];
    this.selectedBrands = [];
    this.allBrands = [];

    // Search state
    this.searchDebounceTimer = null;
    this.isSearching = false;
    this.currentSearchController = null;

    // In-memory cache for 0ms instant filter & search response
    this.searchCache = new Map();

    // Set slider bounds
    this.maxBasePrice = this.products.length ? Math.max(...this.products.map(p => p.highestPrice || p.lowestPrice)) + 100 : 3500;
    this.currentMaxPrice = this.maxBasePrice;

    this.init();
  }

  escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  escapeAttr(str) {
    return String(str || '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  init() {
    // 1. Initialize Theme & View Mode
    document.documentElement.setAttribute('data-theme', this.theme);
    this.applyViewMode();
    
    // 2. Populate Static SVG Icons
    this.populateStaticIcons();

    // 3. Setup Custom Country, Currency & Language Dropdowns
    this.setupCountryDropdown();
    this.setupCurrencyDropdown();
    this.setupLanguageDropdown();
    this.applyCountryUI(this.currentCountry);
    this.applyCurrencyUI(this.currentCurrency);
    this.applyLanguageUI(this.currentLang);

    // Non-blocking background Geo-IP verification if visitor hasn't manually selected yet
    if (localStorage.getItem('pricepulse_country_manual') !== 'true') {
      this.detectCountryViaGeoIP();
    }

    // 4. Render Dynamic Elements
    this.renderCategories();
    this.renderStoreFilterList();
    this.renderBrandFilterList();
    this.updatePriceSliderBounds();
    this.renderProducts();

    // 5. Setup Listeners & Back-to-Top
    this.initEventListeners();
    this.setupSearchAutocomplete();
    this.setupSideBySideControls();
    this.initBackToTop();
    this.updateAlertsBadge();

    // 6. Check for URL share params (e.g. ?compare=prod-1,prod-2)
    this.checkUrlParams();
  }

  // Populate inline SVGs throughout the UI
  populateStaticIcons() {
    const setInner = (id, svg) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = svg;
    };

    setInner('brand-logo-icon', ICONS.bolt);
    setInner('footer-logo-icon', ICONS.bolt);
    setInner('nav-search-icon', ICONS.search);
    setInner('search-clear', ICONS.close);
    setInner('country-chevron', ICONS.chevronDown);
    setInner('curr-chevron', ICONS.chevronDown);
    setInner('lang-chevron', ICONS.chevronDown);
    setInner('nav-scale-icon', ICONS.scale);
    setInner('drawer-scale-icon', ICONS.scale);
    setInner('hero-link-icon', ICONS.link);
    setInner('hero-scan-icon', ICONS.radar);
    setInner('filter-header-icon', ICONS.filter);
    setInner('icon-box', ICONS.truck);
    setInner('modal-bell-icon', ICONS.bell);
    setInner('alert-submit-icon', ICONS.bell);
    setInner('icon-stat-low', ICONS.check);
    setInner('icon-stat-avg', ICONS.chart);

    // View mode icons & back to top & toolbar newly launched
    setInner('icon-view-grid', ICONS.grid);
    setInner('icon-view-list', ICONS.list);
    setInner('icon-back-to-top', ICONS.arrowUp);
    setInner('toolbar-rocket-icon', ICONS.rocket);

    // Rating stars
    ['icon-star-48', 'icon-star-46', 'icon-star-40'].forEach(id => {
      setInner(id, ICONS.star);
    });

    // Modal close icons
    ['btn-close-product-modal', 'btn-close-side-modal', 'btn-close-alert-modal', 'btn-close-alerts-modal'].forEach(id => {
      setInner(id, ICONS.close);
    });

    setInner('nav-bell-icon', ICONS.bell);

    // Country checkmarks
    setInner('check-country-us', ICONS.check);
    setInner('check-country-in', ICONS.check);
    setInner('check-country-gb', ICONS.check);
    setInner('check-country-ve', ICONS.check);
    setInner('check-country-global', ICONS.check);

    // Currency checkmarks
    setInner('check-usd', ICONS.check);
    setInner('check-inr', ICONS.check);
    setInner('check-eur', ICONS.check);
    setInner('check-gbp', ICONS.check);
    setInner('check-ves', ICONS.check);

    // Language checkmarks
    setInner('check-lang-en', ICONS.check);
    setInner('check-lang-es', ICONS.check);

    this.updateThemeIcon();
  }

  // Detect visitor's country automatically via Saved Manual Override > Timezone Offset > Timezone > Locales
  detectUserCountry() {
    // 1. If user explicitly manually locked a country preference, respect it
    const isManual = localStorage.getItem('pricepulse_country_manual') === 'true';
    const saved = localStorage.getItem('pricepulse_country');
    if (isManual && saved && typeof COUNTRIES !== 'undefined' && COUNTRIES[saved]) {
      return saved;
    }

    // 2. Instant Zero-Latency Timezone Offset Detection
    try {
      const offset = new Date().getTimezoneOffset(); // minutes relative to UTC
      // India (IST, UTC+5:30 -> offset -330)
      if (offset === -330) {
        return 'IN';
      }
      // Venezuela (VET, UTC-4 -> offset 240)
      if (offset === 240) {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
        if (tz.includes('Caracas') || tz.includes('Venezuela')) return 'VE';
      }
      // United Kingdom (GMT / BST -> offset 0 or -60)
      if (offset === 0 || offset === -60) {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
        if (tz.includes('London') || tz.includes('Belfast') || tz.includes('Dublin')) return 'GB';
      }
    } catch (e) {
      console.warn('Offset detection error:', e);
    }

    // 3. IANA Timezone resolution
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta' || tz.includes('India') || tz.includes('Kolkata') || tz.includes('Calcutta')) {
        return 'IN';
      }
      if (tz === 'America/Caracas') {
        return 'VE';
      }
      if (tz.startsWith('Europe/London') || tz.startsWith('Europe/Belfast')) {
        return 'GB';
      }
      if (tz.startsWith('America/') || tz.startsWith('US/') || tz.startsWith('Canada/') || tz === 'Pacific/Honolulu') {
        return 'US';
      }
    } catch (e) {
      console.warn('Timezone detection error:', e);
    }

    // 4. Browser locales check
    try {
      const langs = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || navigator.userLanguage || ''];
      for (const raw of langs) {
        const l = (raw || '').toUpperCase();
        if (l.endsWith('-IN') || l.endsWith('_IN') || l.startsWith('HI-') || l === 'HI') return 'IN';
        if (l.endsWith('-VE') || l.endsWith('_VE')) return 'VE';
        if (l.endsWith('-GB') || l.endsWith('_GB')) return 'GB';
        if (l.endsWith('-US') || l.endsWith('_US')) return 'US';
      }
    } catch (e) {}

    // Default to 'IN' if on Indian offset/host, else 'US'
    return (new Date().getTimezoneOffset() === -330) ? 'IN' : 'US';
  }

  // Non-blocking asynchronous Geo-IP / backend lookup enhancement
  async detectCountryViaGeoIP() {
    // If user has manually locked their country, do not overwrite
    if (localStorage.getItem('pricepulse_country_manual') === 'true') {
      return;
    }

    // 1. First probe local backend /api/geo
    try {
      const res = await fetch('/api/geo');
      if (res.ok) {
        const data = await res.json();
        if (data && data.ok && data.country && typeof COUNTRIES !== 'undefined' && COUNTRIES[data.country]) {
          if (data.country !== this.currentCountry) {
            this.setCountry(data.country, true, false);
          }
          this.applyCountryUI(this.currentCountry);
          return;
        }
      }
    } catch (e) {}

    // 2. External GeoIP fallback
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2000);
      const res = await fetch('https://get.geojs.io/v1/ip/country.json', { signal: controller.signal });
      clearTimeout(timeout);
      if (res.ok) {
        const data = await res.json();
        const detected = (data.country || '').toUpperCase();
        if (typeof COUNTRIES !== 'undefined' && COUNTRIES[detected] && detected !== this.currentCountry) {
          this.setCountry(detected, true, false);
          this.applyCountryUI(this.currentCountry);
        }
      }
    } catch (e) {}
  }

  // Get store definitions for a specific country
  getStoresForCountry(countryCode) {
    if (!countryCode || countryCode === 'GLOBAL' || typeof STORES === 'undefined') {
      return [...STORES];
    }
    return STORES.filter(s => s.countries && s.countries.includes(countryCode));
  }

  // Setup Custom Country Dropdown
  setupCountryDropdown() {
    const dropdown = document.getElementById('country-dropdown');
    const toggleBtn = document.getElementById('country-dropdown-toggle');
    const menu = document.getElementById('country-dropdown-menu');

    if (!dropdown || !toggleBtn || !menu) return;

    // Toggle dropdown
    toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('currency-dropdown')?.classList.remove('open');
      document.getElementById('language-dropdown')?.classList.remove('open');
      dropdown.classList.toggle('open');
      toggleBtn.classList.toggle('active', dropdown.classList.contains('open'));
    });

    // Close when clicking outside
    document.addEventListener('click', (e) => {
      if (!dropdown.contains(e.target)) {
        dropdown.classList.remove('open');
        toggleBtn.classList.remove('active');
      }
    });

    // Country item selection
    menu.querySelectorAll('.dropdown-item').forEach(item => {
      item.addEventListener('click', () => {
        const selectedCode = item.dataset.country;
        if (selectedCode === 'AUTO') {
          // Revert to fully automatic detection
          localStorage.removeItem('pricepulse_country_manual');
          localStorage.removeItem('pricepulse_currency_manual');
          const autoCode = this.detectUserCountry();
          this.setCountry(autoCode, true, true);
          this.showToast(`Auto-detection enabled: synced to ${COUNTRIES[autoCode]?.name || autoCode}`);
        } else {
          // Explicit manual selection
          localStorage.setItem('pricepulse_country_manual', 'true');
          this.setCountry(selectedCode, true, true);
        }
        dropdown.classList.remove('open');
        toggleBtn.classList.remove('active');
      });
    });
  }

  applyCountryUI(countryCode) {
    const country = (typeof COUNTRIES !== 'undefined' && COUNTRIES[countryCode]) ? COUNTRIES[countryCode] : COUNTRIES.IN;
    const flagEl = document.getElementById('country-display-flag');
    if (flagEl) flagEl.textContent = country.flag;
    const nameEl = document.getElementById('country-display-name');
    if (nameEl) nameEl.textContent = country.shortName || country.name;

    const bannerCountry = document.getElementById('auto-banner-country-name');
    if (bannerCountry) bannerCountry.textContent = country.name;

    const isManual = localStorage.getItem('pricepulse_country_manual') === 'true';
    const autoBadge = document.getElementById('country-auto-badge');
    const toggleBtn = document.getElementById('country-dropdown-toggle');
    const autoTag = document.querySelector('.dropdown-auto-tag');

    if (autoBadge) {
      if (isManual) {
        autoBadge.textContent = 'Manual';
        autoBadge.classList.add('manual');
      } else {
        autoBadge.textContent = 'Auto';
        autoBadge.classList.remove('manual');
      }
    }

    if (toggleBtn) {
      toggleBtn.title = isManual 
        ? `Origin Country: ${country.name} (Manual)` 
        : `Origin Country: Auto-detected (${country.name})`;
    }

    if (autoTag) {
      autoTag.style.display = isManual ? 'none' : 'inline-flex';
    }

    document.querySelectorAll('#country-dropdown-menu .dropdown-item').forEach(item => {
      if (item.dataset.country === 'AUTO') {
        item.classList.toggle('active', !isManual);
      } else {
        item.classList.toggle('active', isManual && item.dataset.country === countryCode);
      }
    });

    // Dynamically update the hero retailers strip with country stores
    const strip = document.querySelector('.supported-retailers-strip');
    if (strip && typeof this.getStoresForCountry === 'function') {
      const stores = this.getStoresForCountry(countryCode).slice(0, 6);
      const label = this.currentLang === 'es' ? 'Comparación en vivo:' : 'Live comparison:';
      strip.innerHTML = `
        <span class="retailers-label">${label}</span>
        ${stores.map((s, idx) => `
          <span class="retailer-name">${s.name}</span>
        `).join('')}
      `;
    }

    // Update live search store chips if present
    if (window.livePulse && typeof window.livePulse.updateStoresForCountry === 'function') {
      window.livePulse.updateStoresForCountry(countryCode);
    }
    try {
      window.dispatchEvent(new CustomEvent('countryChanged', { detail: { country: countryCode } }));
    } catch (_) {}
  }

  setCountry(countryCode, syncCurrency = true, showToast = true) {
    if (typeof COUNTRIES === 'undefined' || !COUNTRIES[countryCode]) return;
    this.currentCountry = countryCode;
    localStorage.setItem('pricepulse_country', countryCode);
    const country = COUNTRIES[countryCode];

    // Update UI elements
    this.applyCountryUI(countryCode);

    // Sync default currency unless user manually locked a custom currency
    const manualCurrency = localStorage.getItem('pricepulse_currency_manual') === 'true';
    if (!manualCurrency && syncCurrency && country.currency && CURRENCIES[country.currency]) {
      this.setCurrency(country.currency, false);
    }

    // Filter store list for selected country
    const countryStores = this.getStoresForCountry(countryCode);
    this.selectedStores = countryStores.map(s => s.name);

    // Auto-sync language if user hasn't explicitly locked a custom language
    const savedLang = localStorage.getItem('pricepulse_lang');
    if (!savedLang) {
      if (countryCode === 'VE' && this.currentLang !== 'es') {
        this.setLanguage('es', false, false);
      } else if (countryCode !== 'VE' && this.currentLang !== 'en') {
        this.setLanguage('en', false, false);
      }
    }

    // Reset selected brands when switching country
    this.selectedBrands = [];
    const brandCountBadge = document.getElementById('brand-selected-count');
    if (brandCountBadge) brandCountBadge.textContent = 'All';
    const brandSearchInput = document.getElementById('brand-search-input');
    if (brandSearchInput) brandSearchInput.value = '';

    // Clear search cache on country change so previous country products are evicted
    if (this.searchCache) {
      this.searchCache.clear();
    }

    // Re-render store filters list
    this.renderStoreFilterList();

    // Re-render brand filters list for the newly selected country
    this.renderBrandFilterList();

    // Reset pagination & re-render catalog
    this.currentPage = 1;
    this.renderProducts();

    if (this.currentModalProduct) {
      this.refreshModalPriceView();
    }

    if (showToast) {
      const topStores = countryStores.slice(0, 4).map(s => s.name).join(', ') + (countryStores.length > 4 ? '...' : '');
      const t = (typeof I18N !== 'undefined' && I18N[this.currentLang]) ? I18N[this.currentLang] : I18N.en;
      const msg = t.regionSwitchedToast.replace('{flag}', country.flag).replace('{name}', country.name) + ` (${topStores})`;
      this.showToast(msg);
    }

    try {
      window.dispatchEvent(new CustomEvent('countryChanged', { detail: { country: countryCode } }));
    } catch (_) {}
  }

  // Setup Custom Currency Dropdown
  setupCurrencyDropdown() {
    const dropdown = document.getElementById('currency-dropdown');
    const toggleBtn = document.getElementById('currency-dropdown-toggle');
    const menu = document.getElementById('currency-dropdown-menu');

    if (!dropdown || !toggleBtn || !menu) return;

    // Toggle dropdown
    toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('country-dropdown')?.classList.remove('open');
      document.getElementById('language-dropdown')?.classList.remove('open');
      dropdown.classList.toggle('open');
      toggleBtn.classList.toggle('active', dropdown.classList.contains('open'));
    });

    // Close when clicking outside
    document.addEventListener('click', (e) => {
      if (!dropdown.contains(e.target)) {
        dropdown.classList.remove('open');
        toggleBtn.classList.remove('active');
      }
    });

    // Currency item selection
    menu.querySelectorAll('.dropdown-item').forEach(item => {
      item.addEventListener('click', () => {
        const selectedCode = item.dataset.currency;
        localStorage.setItem('pricepulse_currency_manual', 'true');
        this.setCurrency(selectedCode, true);
        dropdown.classList.remove('open');
        toggleBtn.classList.remove('active');
      });
    });
  }

  applyCurrencyUI(currencyCode) {
    if (typeof CURRENCIES === 'undefined' || !CURRENCIES[currencyCode]) return;
    const curr = CURRENCIES[currencyCode];
    const flagEl = document.getElementById('curr-display-flag');
    if (flagEl) flagEl.textContent = curr.flag;
    const codeEl = document.getElementById('curr-display-code');
    if (codeEl) codeEl.textContent = curr.code;
    const symEl = document.getElementById('curr-display-sym');
    if (symEl) symEl.textContent = `(${curr.symbol})`;

    document.querySelectorAll('#currency-dropdown-menu .dropdown-item').forEach(item => {
      item.classList.toggle('active', item.dataset.currency === currencyCode);
    });
  }

  setCurrency(currencyCode, showToast = true) {
    if (!CURRENCIES[currencyCode]) return;
    this.currentCurrency = currencyCode;
    localStorage.setItem('pricepulse_currency', currencyCode);
    const curr = CURRENCIES[currencyCode];

    // Update UI elements
    this.applyCurrencyUI(currencyCode);

    // Update UI prices
    this.updatePriceSliderBounds();
    this.renderProducts();
    if (this.currentModalProduct) {
      this.refreshModalPriceView();
    }
    if (showToast) {
      this.showToast(`Switched currency to ${curr.name} (${curr.symbol})`);
    }
  }

  // Detect visitor's language automatically: Saved preference > Venezuela/Spanish Region > Browser Locale
  detectUserLanguage() {
    const saved = localStorage.getItem('pricepulse_lang');
    if (saved && (saved === 'en' || saved === 'es')) return saved;

    // If country is Venezuela, default to Spanish
    if (this.currentCountry === 'VE') return 'es';

    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      // Spanish-speaking timezones
      if (tz === 'America/Caracas' || tz === 'America/Bogota' || tz === 'America/Mexico_City' ||
          tz === 'America/Santiago' || tz === 'America/Buenos_Aires' || tz === 'America/Lima' ||
          tz === 'Europe/Madrid' || tz === 'America/Guatemala' || tz === 'America/Panama' ||
          tz === 'America/Guayaquil' || tz === 'America/Montevideo') {
        return 'es';
      }
    } catch (e) {}

    try {
      const lang = (navigator.language || navigator.userLanguage || '').toLowerCase();
      if (lang.startsWith('es')) return 'es';
    } catch (e) {}

    return 'en';
  }

  // Setup Custom Language Dropdown
  setupLanguageDropdown() {
    const dropdown = document.getElementById('language-dropdown');
    const toggleBtn = document.getElementById('language-dropdown-toggle');
    const menu = document.getElementById('language-dropdown-menu');

    if (!dropdown || !toggleBtn || !menu) return;

    toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('country-dropdown')?.classList.remove('open');
      document.getElementById('currency-dropdown')?.classList.remove('open');
      dropdown.classList.toggle('open');
      toggleBtn.classList.toggle('active', dropdown.classList.contains('open'));
    });

    document.addEventListener('click', (e) => {
      if (!dropdown.contains(e.target)) {
        dropdown.classList.remove('open');
        toggleBtn.classList.remove('active');
      }
    });

    menu.querySelectorAll('.dropdown-item').forEach(item => {
      item.addEventListener('click', () => {
        const langCode = item.dataset.lang;
        this.setLanguage(langCode, true, true);
        dropdown.classList.remove('open');
        toggleBtn.classList.remove('active');
      });
    });
  }

  applyLanguageUI(langCode) {
    const lang = (typeof LANGUAGES !== 'undefined' && LANGUAGES[langCode]) ? LANGUAGES[langCode] : { flag: '🇺🇸', code: 'EN' };
    const flagEl = document.getElementById('lang-display-flag');
    if (flagEl) flagEl.textContent = lang.flag;
    const codeEl = document.getElementById('lang-display-code');
    if (codeEl) codeEl.textContent = langCode.toUpperCase();

    document.querySelectorAll('#language-dropdown-menu .dropdown-item').forEach(item => {
      item.classList.toggle('active', item.dataset.lang === langCode);
    });

    const t = (typeof I18N !== 'undefined' && I18N[langCode]) ? I18N[langCode] : (typeof I18N !== 'undefined' ? I18N.en : null);
    if (!t) return;

    // Search placeholder
    const globalSearch = document.getElementById('global-search-input');
    if (globalSearch) globalSearch.placeholder = t.navSearchPlaceholder;

    // Pitch deck button
    const deckLauncher = document.querySelector('.btn-deck-launcher span');
    if (deckLauncher) deckLauncher.textContent = t.pitchDeckBtn;

    // Hero ticker
    const ticker = document.querySelector('.live-ticker-badge span:last-child');
    if (ticker) ticker.textContent = t.tickerText;

    // Hero title
    const heroTitle = document.querySelector('.hero-title');
    if (heroTitle) {
      heroTitle.innerHTML = `${t.heroTitlePrefix}<br><span class="hero-gradient-text">${t.heroTitleGradient}</span>`;
    }

    // Hero subtitle
    const heroSub = document.querySelector('.hero-subtitle');
    if (heroSub) heroSub.textContent = t.heroSubtitle;

    // Search mode tabs
    const tabCatalog = document.querySelector('#tab-mode-catalog .tab-mode-label') || document.querySelector('#tab-mode-catalog span:nth-child(2)');
    if (tabCatalog) tabCatalog.textContent = t.tabCuratedDeals || 'Instant Deals';
    const tabLive = document.querySelector('#tab-mode-live .tab-mode-label') || document.querySelector('#tab-mode-live span:nth-child(2)');
    if (tabLive) tabLive.textContent = t.tabLiveScraper || 'Live Multi-Store Scraper';

    // URL input
    const urlInput = document.getElementById('url-input');
    if (urlInput) urlInput.placeholder = t.heroInputPlaceholder;

    // Hero scan button
    const btnHeroScan = document.querySelector('#btn-hero-scan span:last-child');
    if (btnHeroScan) btnHeroScan.textContent = t.btnHeroScan;

    // Live retailers label
    const retLabel = document.querySelector('.retailers-label');
    if (retLabel) retLabel.textContent = t.liveComparisonLabel;

    // Sidebar Filters Header
    const filterTitle = document.querySelector('.filters-title span:last-child');
    if (filterTitle) filterTitle.textContent = t.filtersTitle;
    const resetBtn = document.getElementById('btn-reset-filters');
    if (resetBtn) resetBtn.textContent = t.resetFilters;

    // Filter group labels
    const maxPriceLabel = document.querySelector('.filter-group:nth-of-type(1) .filter-label span:first-child');
    if (maxPriceLabel) maxPriceLabel.textContent = t.maxPriceLabel;

    const storeFilterLabel = document.querySelector('#store-filter-list')?.previousElementSibling?.querySelector('span');
    if (storeFilterLabel) storeFilterLabel.textContent = t.onlineStoresLabel;

    const brandFilterLabel = document.querySelector('#brand-filter-list')?.parentElement?.querySelector('.filter-label span:first-child');
    if (brandFilterLabel) brandFilterLabel.textContent = t.brandsLabel;

    const brandSearchInput = document.getElementById('brand-search-input');
    if (brandSearchInput) brandSearchInput.placeholder = t.searchBrandsPlaceholder;

    const newlyLaunchLabel = document.querySelector('#filter-new-launch')?.parentElement?.parentElement?.parentElement?.querySelector('.filter-label span:first-child');
    if (newlyLaunchLabel) newlyLaunchLabel.textContent = t.newlyLaunchLabel;
    const newlyLaunchText = document.querySelector('#filter-new-launch')?.nextElementSibling;
    if (newlyLaunchText) newlyLaunchText.textContent = t.newlyLaunchCheckbox;

    const availLabel = document.querySelector('#filter-in-stock')?.parentElement?.parentElement?.parentElement?.querySelector('.filter-label span:first-child');
    if (availLabel) availLabel.textContent = t.availabilityLabel;
    const inStockText = document.querySelector('#filter-in-stock')?.nextElementSibling;
    if (inStockText) inStockText.textContent = t.inStockOnly;

    const discLabel = document.querySelector('#filter-discount')?.previousElementSibling?.querySelector('span');
    if (discLabel) discLabel.textContent = t.minDiscountLabel;

    const ratingLabel = document.querySelector('.rating-pills')?.previousElementSibling?.querySelector('span');
    if (ratingLabel) ratingLabel.textContent = t.customerRatingLabel;

    const allRatingPill = document.querySelector('input[name="rating-filter"][value="0"]')?.nextElementSibling;
    if (allRatingPill) allRatingPill.textContent = t.allRatings;

    // Toolbar sort label & options
    const sortLabel = document.querySelector('.sort-wrapper label');
    if (sortLabel) sortLabel.textContent = t.sortByLabel;

    const sortSelect = document.getElementById('sort-by-select');
    if (sortSelect) {
      const optMap = {
        'lowest-price': t.sortLowestPrice,
        'biggest-discount': t.sortBiggestSavings,
        'highest-rated': t.sortHighestRated,
        'highest-price': t.sortHighestPrice,
        'name-asc': t.sortNameAsc
      };
      Array.from(sortSelect.options).forEach(opt => {
        if (optMap[opt.value]) opt.textContent = optMap[opt.value];
      });
    }

    const tbNewLaunch = document.querySelector('#btn-toolbar-new-launch span:last-child');
    if (tbNewLaunch) tbNewLaunch.textContent = t.newlyLaunchLabel;

    // Mobile Apply Filters
    const mobileApply = document.querySelector('#btn-apply-mobile-filters span');
    if (mobileApply) mobileApply.textContent = t.applyFiltersMobile;

    // Tray Drawer
    const trayLabel = document.querySelector('.drawer-inner strong');
    if (trayLabel) trayLabel.textContent = t.sideBySideTray;
    const trayClear = document.getElementById('btn-drawer-clear');
    if (trayClear) trayClear.textContent = t.clearAllBtn;
    const trayCompare = document.querySelector('#btn-drawer-compare span:last-child');
    if (trayCompare) trayCompare.textContent = t.compareTrayBtn;
  }

  setLanguage(langCode, userExplicit = true, showToast = true) {
    if (typeof LANGUAGES === 'undefined' || !LANGUAGES[langCode]) return;
    this.currentLang = langCode;
    if (userExplicit) {
      localStorage.setItem('pricepulse_lang', langCode);
    }
    this.applyLanguageUI(langCode);
    this.renderCategories();
    this.renderProducts();
    if (this.currentModalProduct) {
      this.refreshModalPriceView();
    }
    if (showToast) {
      const t = (typeof I18N !== 'undefined' && I18N[langCode]) ? I18N[langCode] : I18N.en;
      this.showToast(t.langSwitchedToast);
    }
  }

  // Currency Formatter
  formatPrice(usdAmount) {
    const curr = CURRENCIES[this.currentCurrency] || CURRENCIES.USD;
    const converted = Math.round(usdAmount * curr.rate);
    return `${curr.symbol}${converted.toLocaleString()}`;
  }

  initEventListeners() {
    // Theme toggle
    const themeBtn = document.getElementById('theme-toggle-btn');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => this.toggleTheme());
    }

    // Global Search Input & Synchronization
    const searchInput = document.getElementById('global-search-input');
    const searchClear = document.getElementById('search-clear');
    const headerSearchEl = document.querySelector('.header-search');
    const heroSectionEl  = document.querySelector('.hero');
    const urlInput = document.getElementById('url-input');
    const navSearchIcon = document.getElementById('nav-search-icon');

    const executeImmediateSearch = () => {
      clearTimeout(this.searchDebounceTimer);
      const queryVal = (searchInput && searchInput.value ? searchInput.value : (urlInput && urlInput.value ? urlInput.value : '')).trim();
      this.searchQuery = queryVal.toLowerCase().replace(/\|/g, ' ').replace(/\s+/g, ' ').trim();
      this.currentPage = 1;
      if (searchClear) {
        searchClear.style.display = this.searchQuery ? 'flex' : 'none';
      }
      this.fetchAndRenderProducts();
      const productsSection = document.querySelector('.main-layout') || document.getElementById('products-grid');
      if (productsSection) {
        productsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const val = e.target.value;
        this.searchQuery = val.trim().toLowerCase().replace(/\|/g, ' ').replace(/\s+/g, ' ').trim();
        if (searchClear) {
          searchClear.style.display = this.searchQuery ? 'flex' : 'none';
        }
        if (urlInput && urlInput.value !== val) {
          urlInput.value = val;
        }
        this.debouncedSearch();
      });

      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          executeImmediateSearch();
          searchInput.blur();
        }
      });

      // Keyboard shortcut ⌘K or Ctrl+K to focus search
      document.addEventListener('keydown', (e) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          if (headerSearchEl) headerSearchEl.classList.add('is-visible');
          searchInput.focus();
        }
      });

      searchInput.addEventListener('blur', () => {
        if (headerSearchEl && heroSectionEl) {
          const heroRect = heroSectionEl.getBoundingClientRect();
          if (heroRect.bottom > 120 && !searchInput.value.trim()) {
            headerSearchEl.classList.remove('is-visible');
          }
        }
      });
    }

    if (navSearchIcon) {
      navSearchIcon.style.cursor = 'pointer';
      navSearchIcon.addEventListener('click', () => {
        if (searchInput && searchInput.value.trim()) {
          executeImmediateSearch();
        } else if (searchInput) {
          searchInput.focus();
        }
      });
    }

    // Scroll listener: Show navbar search only after scrolling past the Hero
    if (headerSearchEl && heroSectionEl) {
      const updateNavSearchVisibility = () => {
        const heroRect = heroSectionEl.getBoundingClientRect();
        if (heroRect.bottom <= 120) {
          headerSearchEl.classList.add('is-visible');
        } else {
          const isFocused = document.activeElement && document.activeElement.id === 'global-search-input';
          if (!isFocused && (!searchInput || !searchInput.value.trim())) {
            headerSearchEl.classList.remove('is-visible');
          }
        }
      };

      window.addEventListener('scroll', updateNavSearchVisibility, { passive: true });
      updateNavSearchVisibility();
    }

    if (searchClear) {
      searchClear.addEventListener('click', () => {
        if (searchInput) searchInput.value = '';
        if (urlInput) urlInput.value = '';
        this.searchQuery = '';
        searchClear.style.display = 'none';
        this.debouncedSearch();
      });
    }

    // Hero Search ("Scan Stores" button & input)
    const urlForm = document.getElementById('url-checker-form');
    if (urlInput) {
      urlInput.addEventListener('input', (e) => {
        const val = e.target.value;
        if (searchInput && searchInput.value !== val) {
          searchInput.value = val;
        }
        this.searchQuery = val.trim().toLowerCase().replace(/\|/g, ' ').replace(/\s+/g, ' ').trim();
        if (searchClear) {
          searchClear.style.display = this.searchQuery ? 'flex' : 'none';
        }
        this.debouncedSearch();
      });
    }

    if (urlForm) {
      urlForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (urlInput && urlInput.value.trim()) {
          this.handleHeroSearch(urlInput.value.trim());
        }
      });
    }

    // Sort Dropdown
    const sortSelect = document.getElementById('sort-by-select');
    if (sortSelect) {
      sortSelect.addEventListener('change', (e) => {
        this.sortBy = e.target.value;
        this.currentPage = 1;
        this.renderProducts();
      });
    }

    // View Mode Switcher
    const btnGrid = document.getElementById('btn-view-grid');
    const btnList = document.getElementById('btn-view-list');
    if (btnGrid) {
      btnGrid.addEventListener('click', () => this.setViewMode('grid'));
    }
    if (btnList) {
      btnList.addEventListener('click', () => this.setViewMode('list'));
    }

    // Price Slider
    const priceSlider = document.getElementById('price-slider');
    if (priceSlider) {
      priceSlider.addEventListener('input', (e) => {
        const rate = CURRENCIES[this.currentCurrency].rate;
        this.currentMaxPrice = Math.round(Number(e.target.value) / rate);
        document.getElementById('price-max-display').textContent = this.formatPrice(this.currentMaxPrice);
        this.currentPage = 1;
        this.renderProducts();
      });
    }

    // In-Stock Only
    const inStockCheck = document.getElementById('filter-in-stock');
    if (inStockCheck) {
      inStockCheck.addEventListener('change', (e) => {
        this.inStockOnly = e.target.checked;
        this.currentPage = 1;
        this.renderProducts();
      });
    }

    // Newly Launch Filter Checkbox (Sidebar)
    const newLaunchCheck = document.getElementById('filter-new-launch');
    if (newLaunchCheck) {
      newLaunchCheck.addEventListener('change', (e) => {
        this.currentPage = 1;
        this.toggleNewLaunchOnly(e.target.checked);
      });
    }

    // Newly Launch Toolbar Quick Filter Button
    const newLaunchToolbarBtn = document.getElementById('btn-toolbar-new-launch');
    if (newLaunchToolbarBtn) {
      newLaunchToolbarBtn.addEventListener('click', () => {
        this.currentPage = 1;
        this.toggleNewLaunchOnly(!this.newLaunchOnly);
      });
    }

    // Min Discount
    const discountSelect = document.getElementById('filter-discount');
    if (discountSelect) {
      discountSelect.addEventListener('change', (e) => {
        this.minDiscount = Number(e.target.value);
        this.currentPage = 1;
        this.renderProducts();
      });
    }

    // Search Mode Switcher Tabs
    const tabCatalog = document.getElementById('tab-mode-catalog');
    const tabLive = document.getElementById('tab-mode-live');
    if (tabCatalog) {
      tabCatalog.addEventListener('click', () => this.setSearchMode('catalog'));
    }
    if (tabLive) {
      tabLive.addEventListener('click', () => this.setSearchMode('live'));
    }

    // Alerts Center Launcher
    const btnOpenAlerts = document.getElementById('btn-open-alerts');
    if (btnOpenAlerts) {
      btnOpenAlerts.addEventListener('click', () => this.openAlertsCenterModal());
    }

    // Share & Export Comparison buttons
    const btnShareComp = document.getElementById('btn-share-comparison');
    if (btnShareComp) {
      btnShareComp.addEventListener('click', () => this.copyComparisonShareLink());
    }
    const btnExportCsv = document.getElementById('btn-export-comparison-csv');
    if (btnExportCsv) {
      btnExportCsv.addEventListener('click', () => this.exportComparisonCsv());
    }
    const btnPrintComp = document.getElementById('btn-print-comparison');
    if (btnPrintComp) {
      btnPrintComp.addEventListener('click', () => this.printComparison());
    }

    // Reset Filters
    const resetBtn = document.getElementById('btn-reset-filters');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => this.resetFilters());
    }

    // Mobile Filter Drawer Toggle & Actions
    const btnMobileFilterTrigger = document.getElementById('btn-mobile-filters-trigger');
    const btnCloseFilterDrawer = document.getElementById('btn-close-filter-drawer');
    const btnApplyMobileFilters = document.getElementById('btn-apply-mobile-filters');
    const filterBackdrop = document.getElementById('filters-drawer-backdrop');

    if (btnMobileFilterTrigger) {
      btnMobileFilterTrigger.addEventListener('click', () => this.openMobileFiltersDrawer());
    }
    if (btnCloseFilterDrawer) {
      btnCloseFilterDrawer.addEventListener('click', () => this.closeMobileFiltersDrawer());
    }
    if (btnApplyMobileFilters) {
      btnApplyMobileFilters.addEventListener('click', () => {
        this.closeMobileFiltersDrawer();
        const mainLayout = document.querySelector('.main-layout');
        if (mainLayout) {
          window.scrollTo({ top: mainLayout.offsetTop - 70, behavior: 'smooth' });
        }
      });
    }
    if (filterBackdrop) {
      filterBackdrop.addEventListener('click', () => this.closeMobileFiltersDrawer());
    }

    // Side-by-side comparison buttons
    const compareLaunchBtn = document.getElementById('btn-open-comparison');
    if (compareLaunchBtn) {
      compareLaunchBtn.addEventListener('click', () => this.openSideBySideModal());
    }

    const drawerCompareBtn = document.getElementById('btn-drawer-compare');
    if (drawerCompareBtn) {
      drawerCompareBtn.addEventListener('click', () => this.openSideBySideModal());
    }

    const drawerClearBtn = document.getElementById('btn-drawer-clear');
    if (drawerClearBtn) {
      drawerClearBtn.addEventListener('click', () => {
        this.comparisonList = [];
        this.updateComparisonUI();
        this.renderProducts();
        this.showToast('Comparison list cleared');
      });
    }

    // Modal Close Triggers
    document.querySelectorAll('.modal-close-trigger').forEach(btn => {
      btn.addEventListener('click', () => this.closeAllModals());
    });

    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) this.closeAllModals();
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.closeAllModals();
    });

    // Alert Form Submit
    const alertForm = document.getElementById('price-alert-form');
    if (alertForm) {
      alertForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = document.getElementById('alert-email').value;
        const targetPrice = document.getElementById('alert-target-price').value;
        this.savePriceAlert(email, targetPrice);
      });
    }

    window.addEventListener('resize', () => {
      if (this.priceChartInstance && this.currentModalProduct) {
        this.priceChartInstance.render();
      }
    });
  }

  toggleTheme() {
    this.theme = this.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', this.theme);
    localStorage.setItem('pricepulse_theme', this.theme);
    this.updateThemeIcon();
    if (this.priceChartInstance && this.currentModalProduct) {
      const curr = CURRENCIES[this.currentCurrency];
      this.priceChartInstance.setData(
        this.currentModalProduct.priceHistory,
        curr.symbol,
        curr.rate,
        this.theme === 'dark'
      );
    }
  }

  updateThemeIcon() {
    const iconContainer = document.getElementById('nav-theme-icon');
    if (iconContainer) {
      iconContainer.innerHTML = this.theme === 'dark' ? ICONS.sun : ICONS.moon;
    }
  }

  updatePriceSliderBounds() {
    const rate = CURRENCIES[this.currentCurrency].rate;
    const convertedMax = Math.round(this.maxBasePrice * rate);
    const slider = document.getElementById('price-slider');
    if (slider) {
      slider.max = convertedMax;
      slider.value = Math.round(this.currentMaxPrice * rate);
      document.getElementById('price-min-display').textContent = this.formatPrice(0);
      document.getElementById('price-max-display').textContent = this.formatPrice(this.currentMaxPrice);
    }
  }

  resetFilters() {
    this.activeCategory = 'all';
    this.searchQuery = '';
    this.newLaunchOnly = false;
    this.currentPage = 1;
    this.selectedStores = this.getStoresForCountry(this.currentCountry).map(s => s.name);
    this.selectedBrands = [];
    this.minRating = 0;
    this.inStockOnly = false;
    this.minDiscount = 0;
    this.currentMaxPrice = this.maxBasePrice;

    const searchInput = document.getElementById('global-search-input');
    if (searchInput) searchInput.value = '';
    const searchClear = document.getElementById('search-clear');
    if (searchClear) searchClear.style.display = 'none';

    this.updateNewLaunchUIState();

    const inStockCheck = document.getElementById('filter-in-stock');
    if (inStockCheck) inStockCheck.checked = false;

    const discountSelect = document.getElementById('filter-discount');
    if (discountSelect) discountSelect.value = '0';

    const sortSelect = document.getElementById('sort-by-select');
    if (sortSelect) sortSelect.value = 'lowest-price';
    this.sortBy = 'lowest-price';

    document.querySelectorAll('.store-checkbox').forEach(cb => {
      cb.checked = true;
    });

    document.querySelectorAll('.brand-checkbox').forEach(cb => {
      cb.checked = false;
    });
    const brandCountBadge = document.getElementById('brand-selected-count');
    if (brandCountBadge) brandCountBadge.textContent = 'All';
    const brandSearchInput = document.getElementById('brand-search-input');
    if (brandSearchInput) brandSearchInput.value = '';

    document.querySelectorAll('.category-chip').forEach(chip => {
      chip.classList.toggle('active', chip.dataset.category === 'all');
    });

    const ratingAll = document.querySelector('input[name="rating-filter"][value="0"]');
    if (ratingAll) ratingAll.checked = true;

    this.updatePriceSliderBounds();
    this.renderProducts();
    this.showToast('Filters have been reset');
  }

  setCategory(catId) {
    this.activeCategory = catId;
    this.currentPage = 1;
    document.querySelectorAll('.category-chip').forEach(chip => {
      chip.classList.toggle('active', chip.dataset.category === catId);
    });
    this.renderProducts();
    window.scrollTo({ top: document.querySelector('.main-layout').offsetTop - 80, behavior: 'smooth' });
  }

  renderCategories() {
    const container = document.getElementById('category-chips');
    if (!container) return;

    const iconMap = {
      all: ICONS.grid,
      'new-launch': ICONS.rocket,
      smartphones: ICONS.smartphone,
      laptops: ICONS.laptop,
      audio: ICONS.headphones,
      gaming: ICONS.gamepad,
      wearables: ICONS.watch,
      cameras: ICONS.camera,
      smarthome: ICONS.home,
      personalcare: ICONS.heart,
      fashion: ICONS.shirt,
      fragrances: ICONS.sparkles || ICONS.bolt,
      groceries: ICONS.cart
    };

    container.innerHTML = CATEGORIES.map(cat => {
      const isNewLaunchChip = cat.id === 'new-launch';
      const isActive = isNewLaunchChip ? this.newLaunchOnly : (cat.id === this.activeCategory);
      let catDisplayName = (this.currentLang === 'es' && cat.name_es) ? cat.name_es : cat.name;
      if (cat.id === 'new-launch') {
        catDisplayName = this.currentLang === 'es' ? 'Nuevos Lanzamientos' : 'Newly Launched';
      } else {
        catDisplayName = catDisplayName.replace(/^[\p{Emoji}\u200d\s]+/u, '').trim();
      }
      const iconSvg = iconMap[cat.id] || ICONS.grid;
      return `
        <button type="button" class="category-chip ${isNewLaunchChip ? 'chip-new-launch' : ''} ${isActive ? 'active' : ''}" data-category="${cat.id}">
          <span class="chip-icon">${iconSvg}</span>
          <span class="chip-label">${catDisplayName}</span>
        </button>
      `;
    }).join('');

    container.querySelectorAll('.category-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const cat = chip.dataset.category;
        this.currentPage = 1;
        if (cat === 'new-launch') {
          this.toggleNewLaunchOnly(!this.newLaunchOnly);
          return;
        }
        container.querySelectorAll('.category-chip').forEach(c => {
          if (c.dataset.category !== 'new-launch') c.classList.remove('active');
        });
        chip.classList.add('active');
        this.activeCategory = cat;
        this.renderProducts();
      });
    });
  }

  renderStoreFilterList() {
    const container = document.getElementById('store-filter-list');
    if (!container) return;

    const availableStores = this.getStoresForCountry(this.currentCountry);

    container.innerHTML = availableStores.map(store => `
      <label class="filter-checkbox-item">
        <div class="checkbox-left">
          <input type="checkbox" class="store-checkbox" value="${store.name}" ${this.selectedStores.includes(store.name) ? 'checked' : ''}>
          <span class="store-color-dot" style="background-color: ${store.color}"></span>
          <span>${store.name}</span>
        </div>
      </label>
    `).join('');

    container.querySelectorAll('.store-checkbox').forEach(cb => {
      cb.addEventListener('change', () => {
        const checked = Array.from(container.querySelectorAll('.store-checkbox:checked')).map(c => c.value);
        this.selectedStores = checked;
        this.currentPage = 1;
        this.renderProducts();
      });
    });

    document.querySelectorAll('input[name="rating-filter"]').forEach(radio => {
      radio.addEventListener('change', (e) => {
        this.minRating = Number(e.target.value);
        this.currentPage = 1;
        this.renderProducts();
      });
    });
  }

  async renderBrandFilterList() {
    const container = document.getElementById('brand-filter-list');
    const brandCountBadge = document.getElementById('brand-selected-count');
    const brandSearchInput = document.getElementById('brand-search-input');
    if (!container) return;

    const countryStores = this.getStoresForCountry(this.currentCountry).map(s => s.name);

    try {
      const res = await fetch(`/api/brands?country=${encodeURIComponent(this.currentCountry)}`);
      if (res.ok) {
        const data = await res.json();
        this.allBrands = data.brands || [];
      } else {
        throw new Error('API brands returned ' + res.status);
      }
    } catch (e) {
      console.warn('Could not fetch brands from API, deriving locally for ' + this.currentCountry, e);
      const brandCounts = {};
      const source = (this.allProducts && this.allProducts.length > 0) ? this.allProducts : this.products;
      source.forEach(p => {
        const hasStore = (p.stores || []).some(s => countryStores.includes(s.store));
        if (hasStore && p.brand) {
          brandCounts[p.brand] = (brandCounts[p.brand] || 0) + 1;
        }
      });
      this.allBrands = Object.entries(brandCounts)
        .map(([brand, count]) => ({ brand, count }))
        .sort((a, b) => b.count - a.count || a.brand.localeCompare(b.brand));
    }

    const renderItems = (filterText = '') => {
      const search = filterText.toLowerCase().trim();
      const filtered = (this.allBrands || []).filter(b => b.brand.toLowerCase().includes(search));

      if (filtered.length === 0) {
        container.innerHTML = '<div style="padding: 12px; font-size: 12px; color: var(--text-muted); text-align: center;">No matching brands</div>';
        return;
      }

      container.innerHTML = filtered.map(b => {
        const isChecked = this.selectedBrands.includes(b.brand);
        return `
          <label class="brand-filter-item">
            <div class="brand-item-left">
              <input type="checkbox" class="brand-checkbox" value="${b.brand}" ${isChecked ? 'checked' : ''}>
              <span class="brand-item-name">${b.brand}</span>
            </div>
            <span class="brand-item-count">${b.count}</span>
          </label>
        `;
      }).join('');

      container.querySelectorAll('.brand-checkbox').forEach(cb => {
        cb.addEventListener('change', () => {
          const val = cb.value;
          if (cb.checked) {
            if (!this.selectedBrands.includes(val)) this.selectedBrands.push(val);
          } else {
            this.selectedBrands = this.selectedBrands.filter(b => b !== val);
          }
          if (brandCountBadge) {
            brandCountBadge.textContent = this.selectedBrands.length > 0 ? this.selectedBrands.length : 'All';
          }
          this.currentPage = 1;
          this.renderProducts();
        });
      });
    };

    const initialQuery = brandSearchInput ? brandSearchInput.value : '';
    renderItems(initialQuery);

    if (brandSearchInput && !brandSearchInput.dataset.listenerBound) {
      brandSearchInput.dataset.listenerBound = 'true';
      brandSearchInput.addEventListener('input', (e) => {
        renderItems(e.target.value);
      });
    }
  }

  getFilteredProducts() {
    const source = (this.allProducts && this.allProducts.length > 0) ? this.allProducts : this.products;
    return source.filter(product => {
      if (this.newLaunchOnly && !product.isNewLaunch) {
        return false;
      }

      if (this.activeCategory !== 'all' && product.category !== this.activeCategory) {
        return false;
      }

      if (this.selectedBrands && this.selectedBrands.length > 0) {
        if (!this.selectedBrands.some(b => b.toLowerCase() === (product.brand || '').toLowerCase())) {
          return false;
        }
      }

      if (this.searchQuery) {
        const rawQuery = this.searchQuery.toLowerCase().replace(/\|/g, ' ').replace(/\s+/g, ' ').trim();
        const normQuery = rawQuery
          .replace(/\b(air|ear)\s*(birds?|buds?|dopes?|dots?)\b/gi, 'earbuds')
          .replace(/\b(airbirds?|earbirds?|airbuds?|airdopes?|airdots?)\b/gi, 'earbuds')
          .replace(/\b(air|ear)\s*pods?\b/gi, 'airpods')
          .replace(/(1\s*\+)([a-z0-9])/gi, '$1 $2')
          .replace(/\b(tremer|trimer|tremmer|trimerr)\b/gi, 'trimmer')
          .replace(/\b(phillips|philps|filips|philipps)\b/gi, 'philips')
          .replace(/\b(jaket|jackt|jackett|jacet)\b/gi, 'jacket');
        const userTerms = normQuery.split(/\s+/).filter(t => t.length > 0);
        const specsStr = Object.values(product.specs || {}).join(' ');
        const haystack = `${product.name} ${product.brand} ${product.category} ${product.description || ''} ${specsStr}`.toLowerCase();
        const normHaystack = haystack.replace(/1liter|1-liter|1litre|1-litre/g, '1 litre 1liter 1l');

        const matchConcept = (term) => {
          const t = term.toLowerCase().replace(/^\|+|\|+$/g, '').trim();
          if (!t) return true; // empty after pipe-strip → skip
          if (t === '1+' || t === '1plus' || t === 'oneplus' || t === '1+phone' || t === '1+mobile') {
            return haystack.includes('oneplus') || haystack.includes('1+');
          }
          if (t.startsWith('1+') || t.startsWith('1plus')) {
            const rest = t.replace(/^(1\+|1plus)/, '').trim();
            return (haystack.includes('oneplus') || haystack.includes('1+')) &&
                   (!rest || haystack.includes(rest) || haystack.replace(/[\s\-_]+/g, '').includes(rest.replace(/[\s\-_]+/g, '')));
          }
          // Handle "moto" and "motorola" aliases
          if (t === 'moto' || t === 'motorola') {
            return haystack.includes('motorola') || haystack.includes('moto');
          }
          if (t.startsWith('moto')) {
            const rest = t.replace(/^moto/, '').trim();
            return (haystack.includes('motorola') || haystack.includes('moto')) &&
                   (!rest || haystack.includes(rest) || haystack.replace(/[\s\-_]+/g, '').includes(rest.replace(/[\s\-_]+/g, '')));
          }
          // Handle "oppo" aliases
          if (t === 'oppo' || t === 'oppophone' || t === 'oppomobile') {
            return haystack.includes('oppo');
          }
          if (t.startsWith('oppo')) {
            const rest = t.replace(/^oppo/, '').trim();
            return haystack.includes('oppo') &&
                   (!rest || haystack.includes(rest) || haystack.replace(/[\s\-_]+/g, '').includes(rest.replace(/[\s\-_]+/g, '')));
          }
          // Handle "vivo" aliases
          if (t === 'vivo' || t === 'vivophone' || t === 'vivomobile') {
            return haystack.includes('vivo');
          }
          if (t.startsWith('vivo')) {
            const rest = t.replace(/^vivo/, '').trim();
            return haystack.includes('vivo') &&
                   (!rest || haystack.includes(rest) || haystack.replace(/[\s\-_]+/g, '').includes(rest.replace(/[\s\-_]+/g, '')));
          }
          // Handle phone / mobile / smartphone aliases
          if (t === 'mobile' || t === 'mobiles' || t === 'phone' || t === 'phones' || t === 'smartphone' || t === 'smartphones') {
            return haystack.includes('phone') || haystack.includes('mobile') || haystack.includes('smartphone');
          }
          // Handle "skinn" and "titan" perfume aliases
          if (t === 'skinn' || t === 'titanskinn' || t === 'skin') {
            return (haystack.includes('skinn') && !haystack.includes('skinny')) || 
                   ((haystack.includes('fragrance') || haystack.includes('perfume')) && /(^|[\s\-_])titan([\s\-_]|$)/i.test(haystack));
          }
          // Handle "roadstar" and "roadster" apparel aliases
          if (t === 'roadstar' || t === 'roadster') {
            return haystack.includes('roadster') || haystack.includes('roadstar');
          }
          if (t.startsWith('roadstar') || t.startsWith('roadster')) {
            const rest = t.replace(/^(roadstar|roadster)/, '').trim();
            return (haystack.includes('roadster') || haystack.includes('roadstar')) &&
                   (!rest || haystack.includes(rest) || haystack.replace(/[\s\-_]+/g, '').includes(rest.replace(/[\s\-_]+/g, '')));
          }
          // Handle "bellavita" and "bella vita" fragrance aliases
          if (t === 'bellavita' || t === 'bella' || t === 'vita') {
            return haystack.includes('bellavita') || haystack.includes('bella vita') || (haystack.includes('bella') && haystack.includes('vita'));
          }
          if (t.startsWith('bellavita')) {
            const rest = t.replace(/^bellavita/, '').trim();
            return (haystack.includes('bellavita') || haystack.includes('bella vita')) &&
                   (!rest || haystack.includes(rest) || haystack.replace(/[\s\-_]+/g, '').includes(rest.replace(/[\s\-_]+/g, '')));
          }
          // Handle footwear / shoe / sneaker / boot aliases
          if (t === 'shoe' || t === 'shoes' || t === 'sneaker' || t === 'sneakers' || t === 'footwear' || t === 'boot' || t === 'boots') {
            return haystack.includes('shoe') || haystack.includes('shoes') || haystack.includes('sneaker') || haystack.includes('sneakers') || haystack.includes('footwear') || haystack.includes('boot') || haystack.includes('boots');
          }
          // Handle jacket / windcheater / puffer / coat / outerwear / bomber aliases
          if (t === 'jacket' || t === 'jackets' || t === 'windcheater' || t === 'windcheaters' || t === 'puffer' || t === 'puffers' || t === 'coat' || t === 'coats' || t === 'parka' || t === 'bomber' || t === 'outerwear') {
            return (
              haystack.includes('jacket') ||
              haystack.includes('jackets') ||
              haystack.includes('windcheater') ||
              haystack.includes('puffer') ||
              haystack.includes('coat') ||
              haystack.includes('parka') ||
              haystack.includes('bomber') ||
              haystack.includes('outerwear')
            );
          }
          // Handle trimmer / groomer / shaver aliases and common misspellings (e.g. "tremer", "trimer", "tremmer")
          if (/^(tremer|trimer|tremmer|trimerr|trimmer|groomer|gromer|shaver)s?$/i.test(t)) {
            return (
              haystack.includes('trimmer') ||
              haystack.includes('groomer') ||
              haystack.includes('shaver') ||
              haystack.includes('grooming') ||
              haystack.includes('shaving') ||
              haystack.includes('oneblade')
            );
          }
          // Handle Philips brand misspellings (e.g. "phillips", "philps", "filips")
          if (/^(philips|phillips|philps|filips|philipps)$/i.test(t)) {
            return haystack.includes('philips') || haystack.includes('phillips');
          }
          // Handle earbud / earphone / airbuds / airbirds / tws / airpods / airdopes aliases
          const isEarbudTerm = (
            t.startsWith('earbud') || t.startsWith('earphone') ||
            t.startsWith('airbud') || t.startsWith('airbird') ||
            t.startsWith('earbird') || t.startsWith('airdope') ||
            t.startsWith('airdot') || t.startsWith('airpod') ||
            t.startsWith('earpod') || t === 'buds' || t === 'tws' ||
            t === 'birds' || t === 'bird'
          );
          if (isEarbudTerm) {
            return (
              haystack.includes('earbud') ||
              haystack.includes('buds') ||
              haystack.includes('earphone') ||
              haystack.includes('tws') ||
              haystack.includes('airpod') ||
              haystack.includes('airdopes') ||
              haystack.includes('air bird')
            );
          }

          // Washing machine / washer appliance concepts
          if (t === 'washing' || t === 'washer' || t === 'washers' || t === 'washingmachine' || t === 'washingmachines' || t === 'laundry') {
            return haystack.includes('washing machine') || haystack.includes('washer') || haystack.includes('washing') || haystack.includes('laundry');
          }

          // Handle compact alphanumeric forms: "ce2" <-> "ce 2", "s22" <-> "s 22", "xm5" <-> "xm 5"
          const compactHaystack = haystack.replace(/[\s\-_]+/g, '');
          const compactT = t.replace(/[\s\-_]+/g, '');
          if (/\d/.test(compactT) && /[a-z]/i.test(compactT)) {
            if (compactT.length >= 2 && compactHaystack.includes(compactT)) {
              return true;
            }
          }
          const spacedT = t.replace(/([a-z]+)(\d+)/g, '$1 $2');
          if (spacedT !== t && haystack.includes(spacedT)) {
            return true;
          }
          const compactedT = t.replace(/([a-z]+)\s+(\d+)/g, '$1$2');
          if (compactedT !== t && haystack.includes(compactedT)) {
            return true;
          }

          if (t.length === 1) {
            const singleLetterRegex = new RegExp(`(^|[\\s\\-_])${t}(\\d+|[\\s\\-_]|$)`, 'i');
            return singleLetterRegex.test(haystack) || singleLetterRegex.test(normHaystack);
          }

          const stem = t.endsWith('es') ? t.slice(0, -2) : (t.endsWith('s') && !t.endsWith('ss') ? t.slice(0, -1) : t);
          const alt = t.replace(/1liter|1litre/g, '1 litre');
          if (haystack.includes(t) || normHaystack.includes(t) || haystack.includes(stem) || normHaystack.includes(stem) || normHaystack.includes(alt)) {
            return true;
          }

          // Levenshtein / fuzzy typo tolerance for words >= 4 letters
          if (t.length >= 4) {
            const words = normHaystack.split(/[\s,\.\(\)\/\-_:]+/).filter(w => w.length >= 3);
            const maxDist = t.length <= 5 ? 1 : 2;
            const lev = (a, b) => {
              if (a === b) return 0;
              if (!a.length) return b.length;
              if (!b.length) return a.length;
              const d = [];
              for (let i = 0; i <= a.length; i++) d[i] = [i];
              for (let j = 0; j <= b.length; j++) d[0][j] = j;
              for (let i = 1; i <= a.length; i++) {
                for (let j = 1; j <= b.length; j++) {
                  const cost = a[i - 1] === b[j - 1] ? 0 : 1;
                  d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
                }
              }
              return d[a.length][b.length];
            };
            if (words.some(w => Math.abs(w.length - t.length) <= maxDist && lev(t, w) <= maxDist)) {
              return true;
            }
          }
          return false;
        };

        const matches = normHaystack.includes(rawQuery) || normHaystack.includes(normQuery) ||
          userTerms.every(term => matchConcept(term));

        if (!matches) {
          return false;
        }
      }

      const storesMatching = product.stores.filter(s => this.selectedStores.includes(s.store));
      if (storesMatching.length === 0) return false;

      if (this.inStockOnly) {
        const hasInStock = storesMatching.some(s => s.inStock);
        if (!hasInStock) return false;
      }

      if (product.lowestPrice > this.currentMaxPrice) return false;
      if (product.rating < this.minRating) return false;
      if (product.maxSavingsPercent < this.minDiscount) return false;

      return true;
    }).sort((a, b) => {
      switch (this.sortBy) {
        case 'lowest-price':
          return a.lowestPrice - b.lowestPrice;
        case 'highest-price':
          return b.lowestPrice - a.lowestPrice;
        case 'biggest-discount':
          return b.maxSavingsPercent - a.maxSavingsPercent;
        case 'highest-rated':
          return b.rating - a.rating;
        case 'name-asc':
          return a.name.localeCompare(b.name);
        default:
          return 0;
      }
    });
  }

  // ── Skeleton loader ─────────────────────────────────────────────────────────
  renderSkeletons(count = 6) {
    const container = document.getElementById('products-grid');
    if (!container) return;
    container.innerHTML = Array.from({ length: count }).map(() => `
      <div class="product-card skeleton-card" aria-hidden="true">
        <div class="skeleton skeleton-img"></div>
        <div class="card-body">
          <div class="skeleton skeleton-line" style="width:40%; height:12px; margin-bottom:10px;"></div>
          <div class="skeleton skeleton-line" style="width:90%; height:18px; margin-bottom:8px;"></div>
          <div class="skeleton skeleton-line" style="width:70%; height:18px; margin-bottom:16px;"></div>
          <div class="skeleton skeleton-line" style="width:55%; height:28px; margin-bottom:12px;"></div>
          <div class="skeleton skeleton-line" style="width:100%; height:12px; margin-bottom:6px;"></div>
          <div class="skeleton skeleton-line" style="width:100%; height:12px; margin-bottom:6px;"></div>
          <div class="skeleton skeleton-line" style="width:80%; height:12px;"></div>
        </div>
      </div>
    `).join('');
  }

  // ── Debounce wrapper – fires fetchProducts after 280ms of inactivity ─────────
  debouncedSearch() {
    this.currentPage = 1;
    clearTimeout(this.searchDebounceTimer);
    this.searchDebounceTimer = setTimeout(() => {
      this.fetchAndRenderProducts();
    }, 280);
  }

  // ── Build query string from current filter state ──────────────────────────
  buildApiParams() {
    const params = new URLSearchParams();
    if (this.searchQuery)          params.set('q',           this.searchQuery);
    if (this.activeCategory !== 'all') params.set('category', this.activeCategory);
    params.set('sort',        this.sortBy);
    params.set('minRating',   this.minRating);
    params.set('minDiscount', this.minDiscount);
    params.set('inStockOnly', this.inStockOnly);
    if (this.newLaunchOnly)        params.set('newLaunchOnly', 'true');
    if (this.currentMaxPrice < this.maxBasePrice) {
      params.set('maxPrice', this.currentMaxPrice);
    }
    if (this.selectedStores && this.selectedStores.length > 0) {
      params.set('stores', this.selectedStores.join(','));
    }
    if (this.selectedBrands && this.selectedBrands.length > 0) {
      params.set('brand', this.selectedBrands.join(','));
    }
    if (this.currentCountry) {
      params.set('country', this.currentCountry);
    }
    return params.toString();
  }

  // ── Main async render – calls the API ────────────────────────────────────
  async fetchAndRenderProducts() {
    const qs = this.buildApiParams();

    // 0ms Cache Hit: Serve instantly without network roundtrip
    if (this.searchCache && this.searchCache.has(qs)) {
      const cached = this.searchCache.get(qs);
      this.products = cached.results || [];
      this.renderProductsList(cached.results, cached.total);
      return;
    }

    // Cancel any in-flight request
    if (this.currentSearchController) {
      this.currentSearchController.abort();
    }
    this.currentSearchController = new AbortController();

    this.renderSkeletons();

    try {
      const res = await fetch(`/api/search?${qs}`, {
        signal: this.currentSearchController.signal
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      this.products = data.results || [];
      if (!this.searchQuery && this.activeCategory === 'all' && data.results && data.results.length > (this.allProducts ? this.allProducts.length : 0)) {
        this.allProducts = [...data.results];
      }
      if (this.searchCache) {
        this.searchCache.set(qs, data);
      }
      this.renderProductsList(data.results, data.total);
    } catch (err) {
      if (err.name === 'AbortError') return; // request was superseded
      console.warn('[PricePulse] API error – falling back to local filter', err);
      // Fallback: If catalog products are empty, fetch data/products.json
      if (!this.allProducts || this.allProducts.length === 0) {
        try {
          const fb = await fetch('/data/products.json');
          if (fb.ok) {
            const raw = await fb.json();
            this.allProducts = raw.map(p => this.enrichProductClient(p));
          }
        } catch {}
      }
      const local = this.getFilteredProducts();
      this.products = local;
      this.renderProductsList(local, local.length);
    }
  }

  enrichProductClient(p) {
    if (p.lowestPrice !== undefined && p.bestStore !== undefined) return p;
    const prices = (p.stores || []).map(s => s.price);
    const origPrices = (p.stores || []).map(s => s.originalPrice);
    const lowestPrice = prices.length ? Math.min(...prices) : 0;
    const highestPrice = prices.length ? Math.max(...prices) : 0;
    const maxOriginalPrice = origPrices.length ? Math.max(...origPrices) : lowestPrice;
    const bestStore = (p.stores || []).find(s => s.price === lowestPrice) || (p.stores && p.stores[0]) || null;
    const maxSavings = maxOriginalPrice - lowestPrice;
    const maxSavingsPercent = maxOriginalPrice > 0 ? Math.round((maxSavings / maxOriginalPrice) * 100) : 0;
    return {
      ...p,
      lowestPrice,
      highestPrice,
      maxOriginalPrice,
      bestStore,
      maxSavings,
      maxSavingsPercent,
      isNewLaunch: Boolean(p.isNewLaunch)
    };
  }

  // ── Alias so non-search triggers (currency, sort, etc.) also use the API ──
  renderProducts() {
    this.fetchAndRenderProducts();
  }

  renderProductsList(filtered, total) {
    const container = document.getElementById('products-grid');
    const countDisplay = document.getElementById('results-count');
    const paginationContainer = document.getElementById('pagination-container');
    if (!container) return;

    this.currentFilteredProducts = filtered;
    this.renderActiveFilterChips();

    if (countDisplay) {
      countDisplay.textContent = total;
      const statsContainer = countDisplay.closest('.results-stats');
      if (statsContainer) {
        let activeTag = statsContainer.querySelector('.new-launch-active-tag');
        if (this.newLaunchOnly) {
          if (!activeTag) {
            statsContainer.insertAdjacentHTML('beforeend', `
              <span class="new-launch-active-tag">
                <span>🚀 Newly Launch</span>
                <button type="button" class="btn-remove-tag" onclick="window.pricePulseApp.toggleNewLaunchOnly(false)" title="Remove Newly Launch filter">✕</button>
              </span>
            `);
          }
        } else if (activeTag) {
          activeTag.remove();
        }
      }
    }

    if (filtered.length === 0) {
      if (paginationContainer) paginationContainer.innerHTML = '';
      const q = this.searchQuery ? this.searchQuery.trim() : '';
      const isNewLaunch = this.newLaunchOnly;
      container.innerHTML = `
        <div class="no-results">
          <div class="no-results-icon" style="display:flex; justify-content:center;">
            <span style="width:48px; height:48px; display:inline-block;">${ICONS.search}</span>
          </div>
          <h3 style="font-size:20px; margin-bottom:8px;">${isNewLaunch ? (q ? `No newly launched products match "${this.escapeHtml(q)}"` : 'No newly launched products found') : (q ? `No products match "${this.escapeHtml(q)}"` : 'No products match your criteria')}</h3>
          <p style="color:var(--text-muted); margin-bottom:16px;">${isNewLaunch ? 'Try toggling off the Newly Launch filter or searching in the entire catalog.' : 'Try adjusting filters, expanding your price range, or searching another term.'}</p>
          <div style="display:flex; flex-wrap:wrap; gap:10px; justify-content:center; align-items:center;">
            ${isNewLaunch ? `
              <button class="btn-primary" onclick="window.pricePulseApp.toggleNewLaunchOnly(false)">
                <span>Show All Products</span>
              </button>
            ` : `
              <button class="btn-primary" onclick="window.pricePulseApp.resetFilters()">
                <span style="display:flex;">${ICONS.refresh}</span>
                <span>Reset All Filters</span>
              </button>
            `}
            ${q ? `
              <button class="btn-primary" style="background:linear-gradient(135deg,#6366f1,#8b5cf6); border:none; box-shadow:0 4px 14px rgba(99,102,241,0.35);" onclick="window.pricePulseApp.triggerLiveSearch('${q.replace(/'/g, "\\'")}')">
                <span>⚡ Compare Live Prices for "${q}"</span>
              </button>
            ` : ''}
          </div>
        </div>
      `;
      return;
    }

    // ── Pagination Calculation ──────────────────────────────
    const totalItems = filtered.length;
    const isAll = this.pageSize === 'all';
    const effectivePageSize = isAll ? totalItems : (Number(this.pageSize) || 24);
    const totalPages = isAll ? 1 : Math.max(1, Math.ceil(totalItems / effectivePageSize));
    const startIdx = isAll ? 0 : (this.currentPage - 1) * effectivePageSize;
    const endIdx = isAll ? totalItems : Math.min(startIdx + effectivePageSize, totalItems);
    const pagedProducts = filtered.slice(startIdx, endIdx);

    container.innerHTML = pagedProducts.map((product, pIdx) => {
      const isComparing = this.comparisonList.includes(product.id);
      const isAboveFold = pIdx < 4;
      const imgAttrs = isAboveFold
        ? 'loading="eager" decoding="async" fetchpriority="high"'
        : 'loading="lazy" decoding="async" fetchpriority="low"';

      const matchingStores = product.stores.filter(s => this.selectedStores.includes(s.store));
      const displayStores = matchingStores.length > 0 ? matchingStores : product.stores;
      const sortedStores = [...displayStores].sort((a, b) => a.price - b.price);
      const effectiveLowestPrice = Math.min(...displayStores.map(s => s.price));
      const effectiveBestStore = displayStores.find(s => s.price === effectiveLowestPrice) || displayStores[0] || product.bestStore;
      const pillsToDisplay = sortedStores.slice(0, 3);

      const storeMiniPillsHtml = pillsToDisplay.map(st => {
        const isLowest = st.price === effectiveLowestPrice;
        const storeUrl = this.getStoreUrl(st, product);
        return `
          <a href="${storeUrl}" target="_blank" rel="noopener noreferrer" 
             class="store-mini-pill ${isLowest ? 'is-lowest' : ''}" 
             title="${st.store}: ${this.formatPrice(st.price)}" 
             onclick="event.stopPropagation()">
            <span class="store-color-dot" style="background-color: ${this.getStoreColor(st.store)}"></span>
            <span class="store-pill-name">${st.store}</span>
            <span class="store-pill-price">${this.formatPrice(st.price)}</span>
          </a>
        `;
      }).join('');

      const t = (typeof I18N !== 'undefined' && I18N[this.currentLang]) ? I18N[this.currentLang] : I18N.en;

      // Pick single most relevant badge to eliminate visual clutter on the photo
      let badgeHtml = '';
      if (product.isAllTimeLow || (product.priceHistory && effectiveLowestPrice <= Math.min(...product.priceHistory.map(h => h.price)))) {
        badgeHtml = `<span class="card-badge-pill badge-atl">${t.allTimeLowBadge}</span>`;
      } else if (product.isNewLaunch) {
        badgeHtml = `<span class="card-badge-pill badge-new">${t.newBadge}</span>`;
      } else if (product.badge) {
        badgeHtml = `<span class="card-badge-pill badge-custom">${product.badge}</span>`;
      }

      const savingsBadgeHtml = product.maxSavingsPercent > 0 
        ? `<span class="card-savings-pill">${t.saveBadge} ${product.maxSavingsPercent}%</span>` 
        : '';

      const dealScoreVal = product.dealScore || (7.0 + Math.min(2.8, ((product.maxSavingsPercent || 15) / 100) * 3.5)).toFixed(1);

      return `
        <div class="product-card" data-product-id="${product.id}">
          <div class="card-media" onclick="window.pricePulseApp.openProductModal('${product.id}')">
            <img src="${product.image}" alt="${product.name}" width="320" height="200" ${imgAttrs} onerror="this.src='https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&auto=format&fit=crop&q=80';">
            ${badgeHtml ? `<div class="card-badges-left">${badgeHtml}</div>` : ''}
            ${savingsBadgeHtml}
          </div>

          <div class="card-body">
            <div class="card-meta">
              <span class="card-category">${product.brand ? product.brand + ' · ' : ''}${product.category}</span>
              <div class="card-meta-metrics">
                <span class="card-deal-score" title="${t.dealScoreTitle}">
                  <span class="deal-score-icon">⚡</span>
                  <span class="deal-score-val">${dealScoreVal}</span>
                </span>
                <span class="card-rating">★ ${product.rating.toFixed(1)}</span>
              </div>
            </div>

            <h3 class="card-title" onclick="window.pricePulseApp.openProductModal('${product.id}')" title="${product.name}">
              ${product.name}
            </h3>

            <div class="card-price-row">
              <div class="price-main">
                <span class="lowest-price-tag">${this.formatPrice(effectiveLowestPrice)}</span>
                ${product.maxOriginalPrice > effectiveLowestPrice ? `<span class="original-price-tag">${this.formatPrice(product.maxOriginalPrice)}</span>` : ''}
              </div>
              <div class="best-store-label">
                <span>${t.bestOn}</span>
                <a href="${this.getStoreUrl(effectiveBestStore, product)}" target="_blank" rel="noopener noreferrer" class="best-store-name" title="Open ${effectiveBestStore.store}" onclick="event.stopPropagation()">${effectiveBestStore.store} ↗</a>
              </div>
            </div>

            <div class="store-mini-bar">
              ${storeMiniPillsHtml}
            </div>

            <div class="card-actions">
              <button class="btn-card-compare" onclick="window.pricePulseApp.openProductModal('${product.id}')">
                <span style="display:flex; width:15px; height:15px;">${ICONS.scale}</span>
                <span>${t.compareStoresBtn} (${displayStores.length})</span>
              </button>
              <button class="btn-card-side ${isComparing ? 'active' : ''}" 
                      title="${isComparing ? 'Remove from comparison' : 'Add to side-by-side comparison'}"
                      onclick="window.pricePulseApp.toggleComparison('${product.id}')">
                <span style="display:flex; width:15px; height:15px;">${isComparing ? ICONS.check : ICONS.plus}</span>
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    // Render modern pagination bar
    this.renderPagination(totalItems, totalPages, startIdx, endIdx);
  }

  // ── Modern Pagination Renderer ───────────────────────────
  renderPagination(totalItems, totalPages, startIdx, endIdx) {
    const container = document.getElementById('pagination-container');
    if (!container) return;

    if (totalItems <= 12 && this.pageSize === 24) {
      container.style.display = 'none';
      return;
    }
    container.style.display = 'flex';

    let pagesHtml = '';
    if (totalPages <= 7) {
      for (let p = 1; p <= totalPages; p++) {
        pagesHtml += `<button type="button" class="pagination-btn ${p === this.currentPage ? 'active' : ''}" onclick="window.pricePulseApp.goToPage(${p})">${p}</button>`;
      }
    } else {
      pagesHtml += `<button type="button" class="pagination-btn ${1 === this.currentPage ? 'active' : ''}" onclick="window.pricePulseApp.goToPage(1)">1</button>`;

      if (this.currentPage > 3) {
        pagesHtml += `<span class="pagination-ellipsis">…</span>`;
      }

      const startPage = Math.max(2, this.currentPage - 1);
      const endPage = Math.min(totalPages - 1, this.currentPage + 1);

      for (let p = startPage; p <= endPage; p++) {
        pagesHtml += `<button type="button" class="pagination-btn ${p === this.currentPage ? 'active' : ''}" onclick="window.pricePulseApp.goToPage(${p})">${p}</button>`;
      }

      if (this.currentPage < totalPages - 2) {
        pagesHtml += `<span class="pagination-ellipsis">…</span>`;
      }

      pagesHtml += `<button type="button" class="pagination-btn ${totalPages === this.currentPage ? 'active' : ''}" onclick="window.pricePulseApp.goToPage(${totalPages})">${totalPages}</button>`;
    }

    const prevDisabled = this.currentPage <= 1 ? 'disabled' : '';
    const nextDisabled = this.currentPage >= totalPages ? 'disabled' : '';

    container.innerHTML = `
      <div class="pagination-info">
        Showing <strong>${totalItems > 0 ? startIdx + 1 : 0}–${endIdx}</strong> of <strong>${totalItems}</strong> products
      </div>

      <div class="pagination-page-size">
        <label for="pagination-size-select">Per page:</label>
        <select id="pagination-size-select" class="pagination-size-select" onchange="window.pricePulseApp.setPageSize(this.value)">
          <option value="12" ${this.pageSize === 12 ? 'selected' : ''}>12</option>
          <option value="24" ${this.pageSize === 24 ? 'selected' : ''}>24</option>
          <option value="48" ${this.pageSize === 48 ? 'selected' : ''}>48</option>
          <option value="all" ${this.pageSize === 'all' ? 'selected' : ''}>All</option>
        </select>
      </div>

      <div class="pagination-nav">
        <button type="button" class="pagination-btn" ${prevDisabled} onclick="window.pricePulseApp.goToPage(${this.currentPage - 1})" title="Previous Page" aria-label="Previous Page">
          <span style="display:inline-flex; width:14px; height:14px;">${ICONS.chevronLeft}</span>
          <span>Prev</span>
        </button>
        ${pagesHtml}
        <button type="button" class="pagination-btn" ${nextDisabled} onclick="window.pricePulseApp.goToPage(${this.currentPage + 1})" title="Next Page" aria-label="Next Page">
          <span>Next</span>
          <span style="display:inline-flex; width:14px; height:14px;">${ICONS.chevronRight}</span>
        </button>
      </div>
    `;
  }

  goToPage(page) {
    this.currentPage = page;
    this.renderProductsList(this.currentFilteredProducts, this.currentFilteredProducts.length);
    const mainLayout = document.querySelector('.main-layout');
    if (mainLayout) {
      window.scrollTo({ top: mainLayout.offsetTop - 80, behavior: 'smooth' });
    }
  }

  setPageSize(newSize) {
    this.pageSize = newSize === 'all' ? 'all' : Number(newSize);
    this.currentPage = 1;
    this.renderProductsList(this.currentFilteredProducts, this.currentFilteredProducts.length);
  }

  // ── Active Filter Chips Bar ──────────────────────────────
  renderActiveFilterChips() {
    const bar = document.getElementById('active-filter-chips');
    if (!bar) return;

    const chips = [];

    if (this.searchQuery) {
      chips.push({
        type: 'search',
        label: `Keyword: "${this.searchQuery}"`,
        clear: () => {
          this.searchQuery = '';
          const searchInput = document.getElementById('global-search-input');
          const urlInput = document.getElementById('url-input');
          const searchClear = document.getElementById('search-clear');
          if (searchInput) searchInput.value = '';
          if (urlInput) urlInput.value = '';
          if (searchClear) searchClear.style.display = 'none';
          this.currentPage = 1;
          this.renderProducts();
        }
      });
    }

    if (this.activeCategory !== 'all') {
      const cat = CATEGORIES.find(c => c.id === this.activeCategory);
      chips.push({
        type: 'category',
        label: `Category: ${cat ? cat.name : this.activeCategory}`,
        clear: () => {
          this.setCategory('all');
        }
      });
    }

    if (this.newLaunchOnly) {
      chips.push({
        type: 'newLaunch',
        label: '🚀 Newly Launch',
        clear: () => {
          this.toggleNewLaunchOnly(false);
        }
      });
    }

    if (this.minRating > 0) {
      chips.push({
        type: 'rating',
        label: `Rating: ${this.minRating}+ ⭐`,
        clear: () => {
          this.minRating = 0;
          const ratingAll = document.querySelector('input[name="rating-filter"][value="0"]');
          if (ratingAll) ratingAll.checked = true;
          this.currentPage = 1;
          this.renderProducts();
        }
      });
    }

    if (this.inStockOnly) {
      chips.push({
        type: 'inStock',
        label: 'In Stock Only',
        clear: () => {
          this.inStockOnly = false;
          const inStockCheck = document.getElementById('filter-in-stock');
          if (inStockCheck) inStockCheck.checked = false;
          this.currentPage = 1;
          this.renderProducts();
        }
      });
    }

    if (this.minDiscount > 0) {
      chips.push({
        type: 'discount',
        label: `Min ${this.minDiscount}% Off`,
        clear: () => {
          this.minDiscount = 0;
          const discountSelect = document.getElementById('filter-discount');
          if (discountSelect) discountSelect.value = '0';
          this.currentPage = 1;
          this.renderProducts();
        }
      });
    }

    if (this.currentMaxPrice < this.maxBasePrice) {
      chips.push({
        type: 'price',
        label: `Max Price: ${this.formatPrice(this.currentMaxPrice)}`,
        clear: () => {
          this.currentMaxPrice = this.maxBasePrice;
          this.updatePriceSliderBounds();
          this.currentPage = 1;
          this.renderProducts();
        }
      });
    }

    const countryStores = this.getStoresForCountry(this.currentCountry);
    if (this.selectedStores.length < countryStores.length) {
      chips.push({
        type: 'stores',
        label: `Stores: ${this.selectedStores.length}/${countryStores.length}`,
        clear: () => {
          this.selectedStores = countryStores.map(s => s.name);
          document.querySelectorAll('.store-checkbox').forEach(cb => { cb.checked = true; });
          this.currentPage = 1;
          this.renderProducts();
        }
      });
    }

    if (this.selectedBrands && this.selectedBrands.length > 0) {
      chips.push({
        type: 'brands',
        label: `Brands (${this.selectedBrands.length}): ${this.selectedBrands.join(', ')}`,
        clear: () => {
          this.selectedBrands = [];
          document.querySelectorAll('.brand-checkbox').forEach(cb => { cb.checked = false; });
          const brandCountBadge = document.getElementById('brand-selected-count');
          if (brandCountBadge) brandCountBadge.textContent = 'All';
          this.currentPage = 1;
          this.renderProducts();
        }
      });
    }

    if (chips.length === 0) {
      bar.style.display = 'none';
      bar.innerHTML = '';
      this.updateMobileFilterBadge(0);
      return;
    }

    bar.style.display = 'flex';
    bar.innerHTML = `
      <span class="active-filter-label">Active Filters:</span>
      ${chips.map((chip, idx) => `
        <span class="filter-chip-item">
          <span>${chip.label}</span>
          <button type="button" class="filter-chip-remove" onclick="window.pricePulseApp.clearFilterByIndex(${idx})" title="Remove filter">✕</button>
        </span>
      `).join('')}
      <button type="button" class="btn-clear-all-chips" onclick="window.pricePulseApp.resetFilters()">Clear All</button>
    `;

    this._activeFilterActions = chips.map(c => c.clear);
    this.updateMobileFilterBadge(chips.length);
  }

  clearFilterByIndex(index) {
    if (this._activeFilterActions && this._activeFilterActions[index]) {
      this._activeFilterActions[index]();
    }
  }

  // ── View Mode Switcher (Grid vs List) ────────────────────
  setViewMode(mode) {
    this.viewMode = mode;
    localStorage.setItem('pricepulse_view', mode);
    this.applyViewMode();
  }

  applyViewMode() {
    const grid = document.getElementById('products-grid');
    const btnGrid = document.getElementById('btn-view-grid');
    const btnList = document.getElementById('btn-view-list');
    if (grid) {
      grid.classList.toggle('is-list-view', this.viewMode === 'list');
    }
    if (btnGrid && btnList) {
      btnGrid.classList.toggle('active', this.viewMode === 'grid');
      btnList.classList.toggle('active', this.viewMode === 'list');
    }
  }

  // ── Back to Top Button ───────────────────────────────────
  initBackToTop() {
    const btn = document.getElementById('back-to-top-btn');
    if (!btn) return;

    window.addEventListener('scroll', () => {
      if (window.scrollY > 450) {
        btn.classList.add('is-visible');
      } else {
        btn.classList.remove('is-visible');
      }
    }, { passive: true });

    btn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  getStoreColor(storeName) {
    const storeObj = STORES.find(s => s.name.toLowerCase() === storeName.toLowerCase());
    return storeObj ? storeObj.color : '#6366f1';
  }

  async handleHeroSearch(query) {
    const trimmed = (query || '').trim();
    if (!trimmed) return;

    // ── 1. Animate the button into a loading state ──────────────────────────
    const submitBtn = document.querySelector('#url-checker-form button[type="submit"]');
    const btnLabel  = submitBtn ? submitBtn.querySelector('span:last-child') : null;
    const origLabel = btnLabel ? btnLabel.textContent : 'Scan Stores';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.style.opacity = '0.75';
      submitBtn.style.cursor  = 'wait';
    }
    if (btnLabel) btnLabel.textContent = this.searchMode === 'live' ? 'Scraping stores…' : 'Scanning…';

    // ── Live Scraper Mode Branch ──────────────────────────────────────────
    if (this.searchMode === 'live') {
      const liveInput = document.getElementById('live-search-input');
      if (liveInput) liveInput.value = trimmed;
      const liveSection = document.getElementById('live-search-section');
      if (liveSection) {
        liveSection.style.display = 'block';
        liveSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      if (window.livePulse && typeof window.livePulse.runLiveSearch === 'function') {
        try {
          await window.livePulse.runLiveSearch(trimmed);
        } catch (e) {
          console.error(e);
        }
      }
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.style.opacity = '';
        submitBtn.style.cursor = '';
      }
      if (btnLabel) btnLabel.textContent = 'Scrape Live Stores';
      return;
    }

    // ── 2. Mirror query into searchQuery, navbar & live search input ───────
    this.searchQuery = trimmed.toLowerCase().replace(/\|/g, ' ').replace(/\s+/g, ' ').trim();
    this.currentPage = 1;
    this.activeCategory = 'all';
    document.querySelectorAll('.category-chip').forEach(chip => {
      chip.classList.toggle('active', chip.dataset.category === 'all');
    });

    const navSearch = document.getElementById('global-search-input');
    const searchClear = document.getElementById('search-clear');
    if (navSearch) {
      navSearch.value = trimmed;
      if (searchClear) searchClear.style.display = this.searchQuery ? 'flex' : 'none';
    }
    const urlInput = document.getElementById('url-input');
    if (urlInput) {
      urlInput.value = trimmed;
    }
    const liveInput = document.getElementById('live-search-input');
    if (liveInput) {
      liveInput.value = trimmed;
    }
    const isUrl = /^https?:\/\//i.test(trimmed) || /\b(amazon|flipkart|croma|myntra|tatacliq|reliancedigital)\./i.test(trimmed);
    if (isUrl) {
      this.showToast('🔗 Analyzing store product link to identify product & compare deals...');
    }

    // ── 3. Scroll smoothly to the products section ──────────────────────────
    const productsSection = document.querySelector('.main-layout') ||
                            document.getElementById('products-grid');
    if (productsSection) {
      productsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // ── 4. Show skeleton immediately, then fire API call ───────────────────
    this.renderSkeletons();

    try {
      const qs  = this.buildApiParams();
      const res = await fetch(`/api/search?${qs}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      this.products = data.results || [];
      this.renderProductsList(data.results, data.total);

      const found = data.total;
      if (isUrl && found > 0) {
        this.showToast(`✨ Identified product from link! Found ${found} deal match${found !== 1 ? 'es' : ''}.`);
      } else {
        this.showToast(
          found > 0
            ? `Found ${found} result${found !== 1 ? 's' : ''} for "${trimmed}"`
            : `No results for "${trimmed}" — try a different term`
        );
      }
    } catch (err) {
      console.warn('[PricePulse] Hero search API error – using local fallback', err);
      if (!this.allProducts || this.allProducts.length === 0) {
        try {
          const fb = await fetch('/data/products.json');
          if (fb.ok) {
            const raw = await fb.json();
            this.allProducts = raw.map(p => this.enrichProductClient(p));
          }
        } catch {}
      }
      const local = this.getFilteredProducts();
      this.products = local;
      this.renderProductsList(local, local.length);
      this.showToast(local.length > 0 ? `Found ${local.length} results for "${trimmed}"` : `No results for "${trimmed}"`);
    } finally {
      // ── 5. Restore button ──────────────────────────────────────────────────
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.style.opacity = '';
        submitBtn.style.cursor  = '';
      }
      if (btnLabel) btnLabel.textContent = origLabel;
    }
  }

  triggerLiveSearch(query) {
    const liveSection = document.getElementById('live-search-section');
    const liveInput   = document.getElementById('live-search-input');
    const liveForm    = document.getElementById('live-search-form');
    if (liveSection) {
      liveSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    if (liveInput) {
      liveInput.value = query;
    }
    if (liveForm) {
      setTimeout(() => {
        liveForm.dispatchEvent(new Event('submit', { cancelable: true }));
      }, 300);
    }
  }

  getStoreUrl(storeObj, product) {
    if (!storeObj) return '#';
    let url = storeObj.url;
    if (url && storeObj.store === 'Amazon') {
      if (this.currentCountry === 'US' || this.currentCountry === 'VE') {
        url = url.replace('amazon.in', 'amazon.com').replace('amazon.co.uk', 'amazon.com');
      } else if (this.currentCountry === 'IN') {
        url = url.replace('amazon.com', 'amazon.in').replace('amazon.co.uk', 'amazon.in');
      } else if (this.currentCountry === 'GB') {
        url = url.replace('amazon.com', 'amazon.co.uk').replace('amazon.in', 'amazon.co.uk');
      }
      return url;
    }
    if (url) return url;
    const prodQuery = encodeURIComponent(product?.name || '');
    if (storeObj.store === 'MercadoLibre') {
      return `https://listado.mercadolibre.com.ve/${prodQuery}`;
    }
    if (storeObj.store === 'Daka') {
      return `https://tiendasdaka.com/buscar?controller=search&s=${prodQuery}`;
    }
    if (storeObj.store === 'Multimax Store') {
      return `https://multimaxstore.com/search?q=${prodQuery}`;
    }
    if (storeObj.store === 'Traki') {
      return `https://traki.com/search?q=${prodQuery}`;
    }
    if (storeObj.store === 'Farmatodo') {
      return `https://www.farmatodo.com.ve/buscar?producto=${prodQuery}`;
    }
    return `https://www.google.com/search?q=${encodeURIComponent((storeObj.store || 'store') + ' ' + (product?.name || ''))}`;
  }

  openProductModal(productId) {
    const product = this.products.find(p => p.id === productId);
    if (!product) return;

    this.currentModalProduct = product;
    const modal = document.getElementById('product-detail-modal');

    const matchingStores = product.stores.filter(s => this.selectedStores.includes(s.store));
    const displayStores = matchingStores.length > 0 ? matchingStores : product.stores;
    const effectiveLowestPrice = Math.min(...displayStores.map(s => s.price));
    const countryName = (typeof COUNTRIES !== 'undefined' && COUNTRIES[this.currentCountry]) ? COUNTRIES[this.currentCountry].name : 'your region';

    const t = (typeof I18N !== 'undefined' && I18N[this.currentLang]) ? I18N[this.currentLang] : I18N.en;

    document.getElementById('modal-product-title').textContent = product.name;
    document.getElementById('modal-product-img').src = product.image;
    document.getElementById('modal-product-desc').textContent = product.description;
    document.getElementById('modal-best-price-display').textContent = this.formatPrice(effectiveLowestPrice);
    document.getElementById('modal-savings-summary').textContent = 
      t.modalSavingsText
        .replace('{savings}', this.formatPrice(product.maxSavings))
        .replace('{discount}', product.maxSavingsPercent)
        .replace('{count}', displayStores.length)
        .replace('{country}', countryName);

    this.renderModalStoreTable(product);
    this.renderModalSpecs(product);

    const alertBtn = document.getElementById('btn-open-alert-modal');
    if (alertBtn) {
      alertBtn.onclick = () => this.openPriceAlertModal(product);
    }

    modal.classList.add('active');

    setTimeout(() => {
      const canvas = document.getElementById('price-history-canvas');
      if (canvas) {
        if (!this.priceChartInstance) {
          this.priceChartInstance = new PriceHistoryChart(canvas);
        }
        const curr = CURRENCIES[this.currentCurrency];
        this.priceChartInstance.setData(
          product.priceHistory,
          curr.symbol,
          curr.rate,
          this.theme === 'dark'
        );
      }
    }, 100);
  }

  refreshModalPriceView() {
    if (!this.currentModalProduct) return;
    const matchingStores = this.currentModalProduct.stores.filter(s => this.selectedStores.includes(s.store));
    const displayStores = matchingStores.length > 0 ? matchingStores : this.currentModalProduct.stores;
    const effectiveLowestPrice = Math.min(...displayStores.map(s => s.price));
    const countryName = (typeof COUNTRIES !== 'undefined' && COUNTRIES[this.currentCountry]) ? COUNTRIES[this.currentCountry].name : 'your region';
    const t = (typeof I18N !== 'undefined' && I18N[this.currentLang]) ? I18N[this.currentLang] : I18N.en;

    document.getElementById('modal-best-price-display').textContent = this.formatPrice(effectiveLowestPrice);
    document.getElementById('modal-savings-summary').textContent = 
      t.modalSavingsText
        .replace('{savings}', this.formatPrice(this.currentModalProduct.maxSavings))
        .replace('{discount}', this.currentModalProduct.maxSavingsPercent)
        .replace('{count}', displayStores.length)
        .replace('{country}', countryName);

    this.renderModalStoreTable(this.currentModalProduct);
    if (this.priceChartInstance) {
      const curr = CURRENCIES[this.currentCurrency];
      this.priceChartInstance.setData(
        this.currentModalProduct.priceHistory,
        curr.symbol,
        curr.rate,
        this.theme === 'dark'
      );
    }
  }

  renderModalStoreTable(product) {
    const tbody = document.getElementById('modal-store-table-body');
    if (!tbody) return;

    const matchingStores = product.stores.filter(s => this.selectedStores.includes(s.store));
    const displayStores = matchingStores.length > 0 ? matchingStores : product.stores;
    const sortedStores = [...displayStores].sort((a, b) => a.price - b.price);
    const effectiveLowestPrice = Math.min(...displayStores.map(s => s.price));
    const t = (typeof I18N !== 'undefined' && I18N[this.currentLang]) ? I18N[this.currentLang] : I18N.en;

    const modalThs = document.querySelectorAll('.store-comparison-table th');
    if (modalThs.length >= 6) {
      modalThs[0].textContent = t.thStore;
      modalThs[1].textContent = t.thStockStatus;
      modalThs[2].textContent = t.thShipping;
      modalThs[3].textContent = t.thCoupon;
      modalThs[4].textContent = t.thPrice;
      modalThs[5].textContent = t.thAction;
    }

    tbody.innerHTML = sortedStores.map(store => {
      const isWinner = store.price === effectiveLowestPrice;
      const storeUrl = this.getStoreUrl(store, product);
      return `
        <tr class="store-row ${isWinner ? 'is-winner' : ''}">
          <td>
            <div class="store-cell-name">
              <span class="store-color-dot" style="background-color: ${this.getStoreColor(store.store)}"></span>
              <strong>${store.store}</strong>
              ${isWinner ? `<span class="badge-lowest">${this.currentLang === 'es' ? 'Mejor Precio' : 'Lowest Price'}</span>` : ''}
            </div>
          </td>
          <td>
            ${store.inStock 
              ? `<span style="color:var(--accent-success); font-weight:600; display:inline-flex; align-items:center; gap:4px;"><span style="width:14px; height:14px; display:inline-flex;">${ICONS.check}</span> ${t.inStock}</span>` 
              : `<span class="badge-out-of-stock">${t.outOfStock}</span>`}
          </td>
          <td>
            <div>${store.shipping}</div>
            <small style="color:var(--text-subtle)">${store.returnDays} ${this.currentLang === 'es' ? 'días de garantía/devolución' : '-day returns'}</small>
          </td>
          <td>
            ${store.coupon 
              ? `<span class="coupon-tag" title="Click to copy coupon" onclick="window.pricePulseApp.copyCoupon('${store.coupon}')"><span style="width:13px; height:13px; display:inline-flex;">${ICONS.tag}</span> ${store.coupon}</span>` 
              : '<span style="color:var(--text-subtle)">—</span>'}
          </td>
          <td>
            <strong style="font-size:16px; color:${isWinner ? 'var(--accent-success)' : 'var(--text-main)'}">
              ${this.formatPrice(store.price)}
            </strong>
          </td>
          <td>
            <a href="${storeUrl}" target="_blank" rel="noopener noreferrer" class="btn-visit-store ${isWinner ? 'winner' : ''}">
              <span>${t.goToStore}</span>
              <span style="width:14px; height:14px; display:inline-flex;">${ICONS.external}</span>
            </a>
          </td>
        </tr>
      `;
    }).join('');
  }

  renderModalSpecs(product) {
    const specsContainer = document.getElementById('modal-specs-grid');
    if (!specsContainer) return;

    specsContainer.innerHTML = Object.entries(product.specs).map(([key, val]) => `
      <div class="spec-item">
        <span class="spec-key">${key}</span>
        <span class="spec-val">${val}</span>
      </div>
    `).join('');
  }

  copyCoupon(couponText) {
    navigator.clipboard.writeText(couponText);
    this.showToast(`Coupon code "${couponText}" copied to clipboard!`);
  }

  toggleComparison(productId) {
    const idx = this.comparisonList.indexOf(productId);
    if (idx > -1) {
      this.comparisonList.splice(idx, 1);
      this.showToast('Removed from comparison tray');
    } else {
      if (this.comparisonList.length >= 4) {
        this.showToast('You can compare a maximum of 4 products at a time');
        return;
      }
      this.comparisonList.push(productId);
      this.showToast('Added to comparison tray');
    }

    this.updateComparisonUI();
    this.renderProducts();

    const sideModal = document.getElementById('side-by-side-modal');
    if (sideModal && sideModal.classList.contains('active')) {
      this.openSideBySideModal();
    }
  }

  removeProductFromComparison(productId) {
    const idx = this.comparisonList.indexOf(productId);
    if (idx > -1) {
      this.comparisonList.splice(idx, 1);
      this.showToast('Removed from comparison');
      this.updateComparisonUI();
      this.renderProducts();
      this.openSideBySideModal();
    }
  }

  loadComparisonPair(productIds) {
    this.comparisonList = [...productIds].slice(0, 4);
    this.updateComparisonUI();
    this.renderProducts();
    this.openSideBySideModal();
    this.showToast(`Loaded ${this.comparisonList.length} products to compare`);
  }

  updateComparisonUI() {
    const count = this.comparisonList.length;
    const badge = document.getElementById('compare-badge-count');
    if (badge) {
      badge.textContent = count;
      badge.style.display = count > 0 ? 'flex' : 'none';
    }

    const countChip = document.getElementById('compare-count-chip');
    if (countChip) {
      countChip.textContent = `Comparing ${count} of 4`;
    }

    const drawer = document.getElementById('comparison-drawer');
    const drawerItems = document.getElementById('drawer-items-list');

    if (count > 0) {
      drawer.classList.add('active');
      const selectedProducts = this.comparisonList.map(id => {
        return (this.products && this.products.find(p => p.id === id)) ||
               (this.allProducts && this.allProducts.find(p => p.id === id)) || null;
      }).filter(Boolean);

      drawerItems.innerHTML = selectedProducts.map(p => `
        <div class="drawer-item-thumb" title="${p.name}">
          <img src="${p.image}" alt="${p.name}" onerror="this.src='https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&auto=format&fit=crop&q=80';">
          <button class="btn-remove-thumb" onclick="window.pricePulseApp.toggleComparison('${p.id}')">
            <span style="width:12px; height:12px; display:inline-flex;">${ICONS.close}</span>
          </button>
        </div>
      `).join('');
    } else {
      drawer.classList.remove('active');
    }
  }

  setupSideBySideControls() {
    const diffToggle = document.getElementById('toggle-highlight-diffs');
    if (diffToggle) {
      diffToggle.addEventListener('change', (e) => {
        this.highlightDiffs = e.target.checked;
        const modal = document.getElementById('side-by-side-modal');
        if (modal && modal.classList.contains('active')) {
          this.openSideBySideModal();
        }
      });
    }

    const btnAddModal = document.getElementById('btn-modal-add-product');
    if (btnAddModal) {
      btnAddModal.addEventListener('click', () => this.toggleComparePicker());
    }

    const btnClearModal = document.getElementById('btn-modal-clear-compare');
    if (btnClearModal) {
      btnClearModal.addEventListener('click', () => {
        this.comparisonList = [];
        this.updateComparisonUI();
        this.renderProducts();
        this.openSideBySideModal();
        this.showToast('Comparison list cleared');
      });
    }

    const btnClosePicker = document.getElementById('btn-close-picker');
    if (btnClosePicker) {
      btnClosePicker.addEventListener('click', () => this.toggleComparePicker(false));
    }

    const pickerSearch = document.getElementById('compare-picker-search');
    if (pickerSearch) {
      pickerSearch.addEventListener('input', (e) => {
        this.renderComparePickerResults(e.target.value.trim());
      });
    }
  }

  toggleComparePicker(forceOpen) {
    const picker = document.getElementById('compare-add-picker');
    if (!picker) return;
    const shouldOpen = forceOpen !== undefined ? forceOpen : picker.style.display === 'none';
    picker.style.display = shouldOpen ? 'block' : 'none';
    if (shouldOpen) {
      const searchInput = document.getElementById('compare-picker-search');
      if (searchInput) {
        searchInput.value = '';
        searchInput.focus();
      }
      this.renderComparePickerResults('');
    }
  }

  renderComparePickerResults(query = '') {
    const resultsContainer = document.getElementById('compare-picker-results');
    if (!resultsContainer) return;

    const source = (this.allProducts && this.allProducts.length > 0) ? this.allProducts : this.products;
    const available = source.filter(p => !this.comparisonList.includes(p.id));
    const qLower = query.toLowerCase();
    const filtered = qLower
      ? available.filter(p => p.name.toLowerCase().includes(qLower) || (p.brand && p.brand.toLowerCase().includes(qLower)))
      : available;

    const displayItems = filtered.slice(0, 12);
    if (displayItems.length === 0) {
      resultsContainer.innerHTML = `
        <div style="grid-column: 1 / -1; padding: 20px; text-align: center; color: var(--text-muted); font-size: 13px;">
          No matching products found to add
        </div>
      `;
      return;
    }

    resultsContainer.innerHTML = displayItems.map(p => `
      <div class="picker-prod-card" onclick="window.pricePulseApp.addProductFromPicker('${p.id}')">
        <img class="picker-prod-thumb" src="${p.image}" alt="${p.name}" onerror="this.src='https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&auto=format&fit=crop&q=80';">
        <div class="picker-prod-details">
          <div class="picker-prod-name" title="${p.name}">${p.name}</div>
          <div class="picker-prod-price">${this.formatPrice(p.lowestPrice)}</div>
        </div>
        <button type="button" class="btn-picker-add">+ Add</button>
      </div>
    `).join('');
  }

  addProductFromPicker(productId) {
    if (this.comparisonList.length >= 4) {
      this.showToast('You can compare a maximum of 4 products at a time');
      this.toggleComparePicker(false);
      return;
    }
    this.comparisonList.push(productId);
    this.showToast('Product added to comparison');
    this.updateComparisonUI();
    this.renderProducts();
    if (this.comparisonList.length >= 4) {
      this.toggleComparePicker(false);
    } else {
      this.renderComparePickerResults(document.getElementById('compare-picker-search')?.value || '');
    }
    this.openSideBySideModal();
  }

  openSideBySideModal() {
    const modal = document.getElementById('side-by-side-modal');
    const container = document.getElementById('side-compare-container');
    if (!modal || !container) return;

    const countChip = document.getElementById('compare-count-chip');
    if (countChip) {
      countChip.textContent = `Comparing ${this.comparisonList.length} of 4`;
    }

    const diffToggle = document.getElementById('toggle-highlight-diffs');
    if (diffToggle) {
      diffToggle.checked = Boolean(this.highlightDiffs);
    }

    if (this.comparisonList.length === 0) {
      container.innerHTML = `
        <div class="compare-empty-state">
          <span class="compare-empty-icon">⚖️</span>
          <h3 class="compare-empty-title">Your Comparison Tray is Empty</h3>
          <p class="compare-empty-desc">Select up to 4 products from the catalog or launch one of these curated side-by-side deal comparisons below:</p>
          <div style="font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.05em; margin-bottom:12px; color:var(--text-muted);">Popular Head-to-Head Comparisons</div>
          <div class="compare-popular-picks">
            <button type="button" class="suggestion-chip" onclick="window.pricePulseApp.loadComparisonPair(['prod-1', 'prod-oneplus-12'])">📱 iPhone 16 Pro vs OnePlus 12</button>
            <button type="button" class="suggestion-chip" onclick="window.pricePulseApp.loadComparisonPair(['prod-apple-airpods-pro-2', 'prod-oneplus-buds-pro-3'])">🎧 AirPods Pro 2 vs OnePlus Buds Pro 3</button>
            <button type="button" class="suggestion-chip" onclick="window.pricePulseApp.loadComparisonPair(['prod-nike-pegasus-41', 'prod-nike-revolution-7'])">👟 Nike Pegasus 41 vs Revolution 7</button>
            <button type="button" class="suggestion-chip" onclick="window.pricePulseApp.loadComparisonPair(['prod-ev-ola-s1x', 'prod-ev-ather-rizta'])">⚡ Ola S1 X vs Ather Rizta</button>
          </div>
        </div>
      `;
      modal.classList.add('active');
      return;
    }

    const catalogPool = (this.allProducts && this.allProducts.length > 0) ? this.allProducts : this.products;
    const compareProducts = this.comparisonList.map(id => {
      return (this.products && this.products.find(p => p.id === id)) ||
             (catalogPool && catalogPool.find(p => p.id === id)) || null;
    }).filter(Boolean);

    const minPrice = Math.min(...compareProducts.map(p => p.lowestPrice));
    const maxRating = Math.max(...compareProducts.map(p => p.rating || 0));
    const maxSavings = Math.max(...compareProducts.map(p => p.maxSavingsPercent || 0));

    const allSpecKeys = new Set();
    compareProducts.forEach(p => {
      if (p.specs) {
        Object.keys(p.specs).forEach(k => allSpecKeys.add(k));
      }
    });

    const canAddMore = compareProducts.length < 4;

    let tableHtml = `
      <div class="side-compare-table-wrapper">
        <table class="side-compare-table">
          <thead>
            <tr>
              <th>Feature / Product</th>
              ${compareProducts.map(p => {
                const matchingStores = p.stores.filter(s => this.selectedStores.includes(s.store));
                const displayStores = matchingStores.length > 0 ? matchingStores : p.stores;
                const effectiveLowest = Math.min(...displayStores.map(s => s.price));
                const effectiveBest = displayStores.find(s => s.price === effectiveLowest) || displayStores[0] || p.bestStore;

                const isPriceWinner = compareProducts.length > 1 && effectiveLowest === minPrice;
                const isRatingWinner = compareProducts.length > 1 && (p.rating || 0) === maxRating;
                const isSavingsWinner = compareProducts.length > 1 && (p.maxSavingsPercent || 0) === maxSavings && maxSavings > 0;
                const bestStoreUrl = this.getStoreUrl(effectiveBest, p);
                const bestStoreName = effectiveBest?.store || 'Store';

                return `
                  <th>
                    <div class="side-compare-card">
                      <button type="button" class="btn-remove-column" onclick="window.pricePulseApp.removeProductFromComparison('${p.id}')" title="Remove from comparison">✕</button>
                      <img class="side-compare-thumb" src="${p.image}" alt="${p.name}" onerror="this.src='https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&auto=format&fit=crop&q=80';">
                      <h4 class="side-compare-name" title="${p.name}">${p.name}</h4>
                      <div class="side-compare-price">${this.formatPrice(effectiveLowest)}</div>
                      <div class="winner-badges">
                        ${isPriceWinner ? '<span class="winner-badge price">🏆 Lowest Price</span>' : ''}
                        ${isRatingWinner ? '<span class="winner-badge rating">⭐ Top Rated</span>' : ''}
                        ${isSavingsWinner ? '<span class="winner-badge savings">💰 Best Savings</span>' : ''}
                      </div>
                      <a href="${bestStoreUrl}" target="_blank" rel="noopener noreferrer" class="btn-col-buy" title="View offer on ${bestStoreName}">
                        <span>Buy at ${bestStoreName}</span>
                        <span style="font-size:11px;">→</span>
                      </a>
                    </div>
                  </th>
                `;
              }).join('')}
              ${canAddMore ? `
                <th style="min-width: 180px;">
                  <div class="side-compare-add-slot" onclick="window.pricePulseApp.toggleComparePicker(true)">
                    <span class="add-slot-icon">➕</span>
                    <span class="add-slot-text">Add Product</span>
                    <span style="font-size:11px; opacity:0.75; margin-top:2px;">(${4 - compareProducts.length} more)</span>
                  </div>
                </th>
              ` : ''}
            </tr>
          </thead>
          <tbody>
            <!-- Row: Best Store -->
            ${(() => {
              const values = compareProducts.map(p => {
                const matchingStores = p.stores.filter(s => this.selectedStores.includes(s.store));
                const displayStores = matchingStores.length > 0 ? matchingStores : p.stores;
                const effectiveLowest = Math.min(...displayStores.map(s => s.price));
                const effectiveBest = displayStores.find(s => s.price === effectiveLowest) || displayStores[0] || p.bestStore;
                return effectiveBest?.store || '—';
              });
              const isDiff = new Set(values).size > 1;
              const diffCls = (this.highlightDiffs && isDiff) ? 'row-diff' : '';
              return `
                <tr class="${diffCls}">
                  <td>
                    <strong>Lowest Price Store</strong>
                    ${(isDiff && this.highlightDiffs) ? '<span class="diff-tag">Diff</span>' : ''}
                  </td>
                  ${compareProducts.map(p => `
                    <td><strong style="color:var(--accent-primary);">${p.bestStore?.store || '—'}</strong></td>
                  `).join('')}
                  ${canAddMore ? '<td>—</td>' : ''}
                </tr>
              `;
            })()}

            <!-- Row: Max Savings -->
            ${(() => {
              const values = compareProducts.map(p => p.maxSavingsPercent || 0);
              const isDiff = new Set(values).size > 1;
              const diffCls = (this.highlightDiffs && isDiff) ? 'row-diff' : '';
              return `
                <tr class="${diffCls}">
                  <td>
                    <strong>Max Savings</strong>
                    ${(isDiff && this.highlightDiffs) ? '<span class="diff-tag">Diff</span>' : ''}
                  </td>
                  ${compareProducts.map(p => `
                    <td>Save ${this.formatPrice(p.maxSavings)} (${p.maxSavingsPercent}%)</td>
                  `).join('')}
                  ${canAddMore ? '<td>—</td>' : ''}
                </tr>
              `;
            })()}

            <!-- Row: Rating -->
            ${(() => {
              const values = compareProducts.map(p => p.rating || 0);
              const isDiff = new Set(values).size > 1;
              const diffCls = (this.highlightDiffs && isDiff) ? 'row-diff' : '';
              return `
                <tr class="${diffCls}">
                  <td>
                    <strong>Rating</strong>
                    ${(isDiff && this.highlightDiffs) ? '<span class="diff-tag">Diff</span>' : ''}
                  </td>
                  ${compareProducts.map(p => `
                    <td>
                      <span style="display:inline-flex; align-items:center; gap:4px;">
                        <span style="color:var(--accent-warning); width:14px; height:14px; display:inline-flex;">${ICONS.star}</span>
                        ${p.rating} / 5.0 (${p.reviewsCount ? p.reviewsCount.toLocaleString() : '0'})
                      </span>
                    </td>
                  `).join('')}
                  ${canAddMore ? '<td>—</td>' : ''}
                </tr>
              `;
            })()}

            <!-- Row: Stores Compared -->
            <tr>
              <td><strong>Stores &amp; Offers</strong></td>
              ${compareProducts.map(p => `
                <td>
                  <div style="display:flex; flex-direction:column; gap:4px; font-size:12px;">
                    ${(p.stores || []).map(s => `
                      <a href="${s.url}" target="_blank" rel="noopener noreferrer" style="color:var(--text-main); text-decoration:none; display:flex; justify-content:space-between; align-items:center; padding:4px 8px; border-radius:4px; background:var(--bg-surface-hover);" title="Visit ${s.store}">
                        <span><strong>${s.store}</strong>: ${this.formatPrice(s.price)} ${s.inStock ? '' : '<span style="color:var(--accent-danger)">(OOS)</span>'}</span>
                        <span style="display:inline-flex; width:12px; height:12px; opacity:0.6; margin-left:4px;">${ICONS.external}</span>
                      </a>
                    `).join('')}
                  </div>
                </td>
              `).join('')}
              ${canAddMore ? '<td>—</td>' : ''}
            </tr>

            <!-- Rows: Technical Specifications -->
            ${Array.from(allSpecKeys).map(specKey => {
              const values = compareProducts.map(p => (p.specs && p.specs[specKey]) || '—');
              const isDiff = new Set(values).size > 1;
              const diffCls = (this.highlightDiffs && isDiff) ? 'row-diff' : '';

              return `
                <tr class="${diffCls}">
                  <td>
                    <strong>${specKey}</strong>
                    ${(isDiff && this.highlightDiffs) ? '<span class="diff-tag">Diff</span>' : ''}
                  </td>
                  ${compareProducts.map(p => `
                    <td>${(p.specs && p.specs[specKey]) ? p.specs[specKey] : '—'}</td>
                  `).join('')}
                  ${canAddMore ? '<td>—</td>' : ''}
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;

    container.innerHTML = tableHtml;
    modal.classList.add('active');
  }

  // ─── Search Suggestions & Autocomplete Engine ───────────────────────────────
  setupSearchAutocomplete() {
    const navInput = document.getElementById('global-search-input');
    const navDropdown = document.getElementById('nav-search-suggestions');
    const heroInput = document.getElementById('url-input');
    const heroDropdown = document.getElementById('hero-search-suggestions');
    const heroClear = document.getElementById('hero-search-clear');
    const navClear = document.getElementById('search-clear');

    let debounceTimer = null;

    const bindInput = (inputEl, dropdownEl, clearBtn) => {
      if (!inputEl || !dropdownEl) return;

      const triggerFetch = (query) => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          this.fetchAndRenderSuggestions(query, dropdownEl, inputEl);
        }, 120);
      };

      inputEl.addEventListener('focus', () => {
        triggerFetch(inputEl.value.trim());
      });

      inputEl.addEventListener('input', (e) => {
        const val = e.target.value;
        if (clearBtn) clearBtn.style.display = val ? 'flex' : 'none';
        triggerFetch(val.trim());
      });

      inputEl.addEventListener('keydown', (e) => {
        if (dropdownEl.style.display === 'none') return;

        const items = Array.from(dropdownEl.querySelectorAll('.suggestion-item-action, .suggestion-prod-item'));
        const currentFocused = dropdownEl.querySelector('.suggestion-prod-item.focused, .suggestion-item-action.focused');
        let idx = items.indexOf(currentFocused);

        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (currentFocused) currentFocused.classList.remove('focused');
          idx = (idx + 1) % items.length;
          if (items[idx]) {
            items[idx].classList.add('focused');
            items[idx].scrollIntoView({ block: 'nearest' });
          }
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (currentFocused) currentFocused.classList.remove('focused');
          idx = (idx - 1 + items.length) % items.length;
          if (items[idx]) {
            items[idx].classList.add('focused');
            items[idx].scrollIntoView({ block: 'nearest' });
          }
        } else if (e.key === 'Enter') {
          if (currentFocused) {
            e.preventDefault();
            currentFocused.click();
            dropdownEl.style.display = 'none';
          } else {
            dropdownEl.style.display = 'none';
            this.saveRecentSearch(inputEl.value.trim());
          }
        } else if (e.key === 'Escape') {
          dropdownEl.style.display = 'none';
        }
      });

      if (clearBtn) {
        clearBtn.addEventListener('click', () => {
          inputEl.value = '';
          clearBtn.style.display = 'none';
          this.searchQuery = '';
          this.debouncedSearch();
          dropdownEl.style.display = 'none';
        });
      }
    };

    bindInput(navInput, navDropdown, navClear);
    bindInput(heroInput, heroDropdown, heroClear);

    // Close suggestions dropdowns on click outside
    document.addEventListener('click', (e) => {
      if (navDropdown && !navDropdown.contains(e.target) && navInput && !navInput.contains(e.target)) {
        navDropdown.style.display = 'none';
      }
      if (heroDropdown && !heroDropdown.contains(e.target) && heroInput && !heroInput.contains(e.target)) {
        heroDropdown.style.display = 'none';
      }
    });
  }

  async fetchAndRenderSuggestions(query, dropdownEl, inputEl) {
    if (!dropdownEl) return;
    try {
      const res = await fetch(`/api/suggestions?q=${encodeURIComponent(query || '')}`);
      if (!res.ok) throw new Error('Failed to load suggestions');
      const data = await res.json();
      this.renderSuggestionsDropdown(data, dropdownEl, inputEl);
    } catch (err) {
      // Fallback local suggestions
      const fallback = this.getLocalSuggestions(query);
      this.renderSuggestionsDropdown(fallback, dropdownEl, inputEl);
    }
  }

  getLocalSuggestions(query) {
    const qLower = (query || '').toLowerCase();
    const trending = [
      'iPhone 16 Pro', 'MacBook Pro M3', 'Sony WH-1000XM5',
      'OnePlus Buds Pro 3', 'Nike Pegasus 41', 'PlayStation 5'
    ];
    const source = (this.allProducts && this.allProducts.length > 0) ? this.allProducts : this.products;
    const products = qLower
      ? source.filter(p => p.name.toLowerCase().includes(qLower) || (p.brand && p.brand.toLowerCase().includes(qLower))).slice(0, 6)
      : [];

    return {
      query,
      trending: qLower ? trending.filter(t => t.toLowerCase().includes(qLower)) : trending,
      brands: [],
      categories: [],
      products: products.map(p => ({
        id: p.id,
        name: p.name,
        brand: p.brand,
        lowestPrice: p.lowestPrice,
        bestStore: p.bestStore,
        image: p.image
      }))
    };
  }

  renderSuggestionsDropdown(data, dropdownEl, inputEl) {
    const hasQuery = Boolean(data.query && data.query.trim());
    const recents = (this.recentSearches || []).slice(0, 6);
    const trending = (data.trending || []).slice(0, 6);
    const products = (data.products || []).slice(0, 5);
    const brands = (data.brands || []).slice(0, 4);
    const categories = (data.categories || []).slice(0, 3);

    let html = '';

    // Section 1: Recent Searches (Always on top: all recents when query is empty, or matching recents when typing)
    const queryClean = (data.query || '').trim().toLowerCase();
    const matchingRecents = hasQuery
      ? (this.recentSearches || []).filter(r => r.toLowerCase().includes(queryClean)).slice(0, 6)
      : (this.recentSearches || []).slice(0, 8);

    if (matchingRecents.length > 0) {
      html += `
        <div class="suggestions-section suggestions-section-recents">
          <div class="suggestions-header">
            <span class="suggestions-title">🕒 Recent Searches</span>
            <button type="button" class="btn-clear-recents" onclick="window.pricePulseApp.clearRecentSearches(event)">Clear all</button>
          </div>
          <div class="suggestion-chips">
            ${matchingRecents.map(r => `
              <span class="suggestion-chip suggestion-item-action" onclick="window.pricePulseApp.applySearchSuggestion('${this.escapeAttr(r)}', true)">
                <span>${this.escapeHtml(r)}</span>
                <span class="suggestion-chip-remove" onclick="window.pricePulseApp.removeRecentSearch('${this.escapeAttr(r)}', event)" title="Remove">✕</span>
              </span>
            `).join('')}
          </div>
        </div>
      `;
    }

    // Section 2: Trending / Popular Searches
    if (trending.length > 0 && (!hasQuery || products.length === 0)) {
      html += `
        <div class="suggestions-section">
          <div class="suggestions-header">
            <span class="suggestions-title">🔥 Trending Searches</span>
          </div>
          <div class="suggestion-chips">
            ${trending.map(t => `
              <span class="suggestion-chip suggestion-item-action" onclick="window.pricePulseApp.applySearchSuggestion('${this.escapeAttr(t)}', true)">
                <span>⚡ ${this.escapeHtml(t)}</span>
              </span>
            `).join('')}
          </div>
        </div>
      `;
    }

    // Section 3: Matching Brands & Categories
    if (brands.length > 0 || categories.length > 0) {
      html += `
        <div class="suggestions-section">
          <div class="suggestions-header">
            <span class="suggestions-title">🏷️ Categories &amp; Brands</span>
          </div>
          <div class="suggestion-chips">
            ${categories.map(c => `
              <span class="suggestion-chip suggestion-item-action" onclick="window.pricePulseApp.filterByCategory('${c.id}')">
                <span>📁 ${c.name}</span>
              </span>
            `).join('')}
            ${brands.map(b => `
              <span class="suggestion-chip suggestion-item-action" onclick="window.pricePulseApp.filterByBrand('${b.replace(/'/g, "\\'")}')">
                <span>🏷️ ${b}</span>
              </span>
            `).join('')}
          </div>
        </div>
      `;
    }

    // Section 4: Top Matching Products
    if (products.length > 0) {
      html += `
        <div class="suggestions-section">
          <div class="suggestions-header">
            <span class="suggestions-title">📦 Top Product Matches</span>
          </div>
          <div style="display:flex; flex-direction:column; gap:4px;">
            ${products.map(p => `
              <div class="suggestion-prod-item" onclick="window.pricePulseApp.openProductModal('${p.id}'); document.querySelectorAll('.search-suggestions-dropdown').forEach(d => d.style.display='none');">
                <img class="suggestion-prod-thumb" src="${p.image}" alt="${p.name}" onerror="this.src='https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&auto=format&fit=crop&q=80';">
                <div class="suggestion-prod-info">
                  <div class="suggestion-prod-title" title="${p.name}">${p.name}</div>
                  <div class="suggestion-prod-meta">
                    <span class="suggestion-prod-price">${this.formatPrice(p.lowestPrice)}</span>
                    ${p.bestStore ? `<span class="suggestion-prod-store">${p.bestStore.store}</span>` : ''}
                    ${p.maxSavingsPercent ? `<span style="color:var(--accent-purple, #a855f7); font-weight:700;">-${p.maxSavingsPercent}%</span>` : ''}
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    // Section 5: View all results footer
    if (hasQuery) {
      html += `
        <div class="suggestion-footer">
          <button type="button" class="suggestion-footer-btn" onclick="window.pricePulseApp.applySearchSuggestion('${this.escapeAttr(data.query)}', true)">
            <span>🔍 View all results for "${this.escapeHtml(data.query)}"</span>
            <span>↵</span>
          </button>
        </div>
      `;
    }

    if (!html) {
      dropdownEl.style.display = 'none';
      return;
    }

    dropdownEl.innerHTML = html;
    dropdownEl.style.display = 'flex';
  }

  saveRecentSearch(query) {
    if (!query || typeof query !== 'string') return;
    const clean = query.trim();
    if (!clean || clean.length < 2) return;
    this.recentSearches = [clean, ...(this.recentSearches || []).filter(s => s.toLowerCase() !== clean.toLowerCase())].slice(0, 8);
    try {
      localStorage.setItem('pricepulse_recent_searches', JSON.stringify(this.recentSearches));
    } catch {}
  }

  removeRecentSearch(item, e) {
    if (e) e.stopPropagation();
    this.recentSearches = (this.recentSearches || []).filter(s => s !== item);
    try {
      localStorage.setItem('pricepulse_recent_searches', JSON.stringify(this.recentSearches));
    } catch {}
    const navDropdown = document.getElementById('nav-search-suggestions');
    const heroDropdown = document.getElementById('hero-search-suggestions');
    if (navDropdown && navDropdown.style.display !== 'none') {
      this.fetchAndRenderSuggestions('', navDropdown, document.getElementById('global-search-input'));
    }
    if (heroDropdown && heroDropdown.style.display !== 'none') {
      this.fetchAndRenderSuggestions('', heroDropdown, document.getElementById('url-input'));
    }
  }

  clearRecentSearches(e) {
    if (e) e.stopPropagation();
    this.recentSearches = [];
    try {
      localStorage.removeItem('pricepulse_recent_searches');
    } catch {}
    const navDropdown = document.getElementById('nav-search-suggestions');
    const heroDropdown = document.getElementById('hero-search-suggestions');
    if (navDropdown && navDropdown.style.display !== 'none') {
      this.fetchAndRenderSuggestions('', navDropdown, document.getElementById('global-search-input'));
    }
    if (heroDropdown && heroDropdown.style.display !== 'none') {
      this.fetchAndRenderSuggestions('', heroDropdown, document.getElementById('url-input'));
    }
  }

  applySearchSuggestion(query, hideDropdowns = true) {
    const navInput = document.getElementById('global-search-input');
    const heroInput = document.getElementById('url-input');
    const searchClear = document.getElementById('search-clear');
    const heroClear = document.getElementById('hero-search-clear');

    if (navInput) navInput.value = query;
    if (heroInput) heroInput.value = query;
    if (searchClear) searchClear.style.display = 'flex';
    if (heroClear) heroClear.style.display = 'flex';

    this.searchQuery = query.toLowerCase().trim();
    this.saveRecentSearch(query);
    this.currentPage = 1;
    this.fetchAndRenderProducts();

    if (hideDropdowns) {
      document.querySelectorAll('.search-suggestions-dropdown').forEach(d => d.style.display = 'none');
    }

    const productsGrid = document.querySelector('.main-layout') || document.getElementById('products-grid');
    if (productsGrid) {
      productsGrid.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  filterByCategory(categoryId) {
    this.activeCategory = categoryId;
    this.currentPage = 1;
    this.renderCategories();
    this.fetchAndRenderProducts();
    document.querySelectorAll('.search-suggestions-dropdown').forEach(d => d.style.display = 'none');
    const productsGrid = document.querySelector('.main-layout') || document.getElementById('products-grid');
    if (productsGrid) {
      productsGrid.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  filterByBrand(brandName) {
    this.selectedBrands = [brandName];
    this.currentPage = 1;
    this.renderBrandFilterList();
    this.fetchAndRenderProducts();
    document.querySelectorAll('.search-suggestions-dropdown').forEach(d => d.style.display = 'none');
    const productsGrid = document.querySelector('.main-layout') || document.getElementById('products-grid');
    if (productsGrid) {
      productsGrid.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  openPriceAlertModal(product) {
    const alertModal = document.getElementById('price-alert-modal');
    document.getElementById('alert-product-name').textContent = product.name;
    document.getElementById('alert-current-price').textContent = this.formatPrice(product.lowestPrice);
    
    const targetVal = Math.round(product.lowestPrice * 0.95);
    const curr = CURRENCIES[this.currentCurrency];
    document.getElementById('alert-target-price').value = Math.round(targetVal * curr.rate);
    document.getElementById('alert-currency-symbol').textContent = curr.symbol;

    alertModal.classList.add('active');
  }

  savePriceAlert(email, targetPrice) {
    if (!email || !targetPrice) {
      this.showToast('Please provide your email and desired target price.');
      return;
    }

    const alertItem = {
      productId: this.currentModalProduct ? this.currentModalProduct.id : 'unknown',
      productName: this.currentModalProduct ? this.currentModalProduct.name : '',
      email,
      targetPrice,
      currency: this.currentCurrency,
      createdAt: new Date().toISOString()
    };

    const saved = JSON.parse(localStorage.getItem('pricepulse_alerts') || '[]');
    saved.push(alertItem);
    localStorage.setItem('pricepulse_alerts', JSON.stringify(saved));
    this.updateAlertsBadge();

    document.getElementById('price-alert-modal').classList.remove('active');
    this.showToast(`Price tracker activated! We'll notify ${email} when the price drops.`);
  }

  // ── Search Mode Switcher (Catalog vs Live Scraper) ───────
  setSearchMode(mode) {
    this.searchMode = mode;
    const tabCatalog = document.getElementById('tab-mode-catalog');
    const tabLive = document.getElementById('tab-mode-live');
    if (tabCatalog && tabLive) {
      tabCatalog.classList.toggle('active', mode === 'catalog');
      tabLive.classList.toggle('active', mode === 'live');
    }

    const liveSection   = document.getElementById('live-search-section');
    const categoryStrip = document.querySelector('.category-strip-wrapper');
    const mainLayout    = document.querySelector('.main-layout');
    const heroSub       = document.querySelector('.hero-subtitle');
    const urlInput      = document.getElementById('url-input');
    const btnHeroScanText = document.querySelector('#btn-hero-scan span:last-child');
    const btnHeroScan   = document.getElementById('btn-hero-scan');

    if (mode === 'live') {
      // 1. Show Live Multi-Store Scraper section prominently
      if (liveSection) {
        liveSection.style.display = 'block';
        liveSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      // 2. Hide curated catalog-only sections so live scraper takes focus
      if (categoryStrip) categoryStrip.style.display = 'none';
      if (mainLayout) mainLayout.style.display = 'none';

      // 3. Transform Hero UI
      if (heroSub) {
        heroSub.innerHTML = '🌐 <strong>Live Multi-Store Scraper:</strong> Live-scrapes Amazon, Walmart, Best Buy, Target, eBay & Flipkart directly to fetch real-time stock & prices.';
      }
      if (urlInput) {
        urlInput.placeholder = 'Type any product name or paste store link to live scrape across retailers...';
      }
      if (btnHeroScanText) {
        btnHeroScanText.textContent = 'Scrape Live Stores';
      }
      if (btnHeroScan) {
        btnHeroScan.style.background = 'linear-gradient(135deg, #10b981, #059669)';
      }

      const liveInput = document.getElementById('live-search-input');
      if (liveInput && urlInput && urlInput.value) {
        liveInput.value = urlInput.value;
      }
      if (liveInput) {
        setTimeout(() => liveInput.focus(), 350);
      }
      this.showToast('🌐 Switched to Live Multi-Store Web Scraper');
    } else {
      // 1. Restore Instant Deals Catalog elements
      if (categoryStrip) categoryStrip.style.display = '';
      if (mainLayout) mainLayout.style.display = '';
      if (liveSection) liveSection.style.display = 'none';

      // 2. Restore Hero UI
      if (heroSub) {
        heroSub.textContent = 'Compare real-time prices across major retailers. Spot all-time low price drops, active discount coupons, and instant stock availability.';
      }
      if (urlInput) {
        urlInput.placeholder = 'Paste product link or enter model (e.g. iPhone 16 Pro, Sony XM5, LG OLED...)';
      }
      if (btnHeroScanText) {
        btnHeroScanText.textContent = 'Compare Stores';
      }
      if (btnHeroScan) {
        btnHeroScan.style.background = '';
      }

      if (urlInput) {
        urlInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => urlInput.focus(), 350);
      }
      this.showToast('⚡ Switched to Instant Deals Catalog (170+ Products)');
    }
  }

  // ── Price Alerts Management Center ────────────────────────
  updateAlertsBadge() {
    const badge = document.getElementById('alerts-badge-count');
    if (!badge) return;
    try {
      const saved = JSON.parse(localStorage.getItem('pricepulse_alerts') || '[]');
      badge.textContent = saved.length;
      badge.style.display = saved.length > 0 ? 'flex' : 'none';
    } catch (e) {
      badge.style.display = 'none';
    }
  }

  openAlertsCenterModal() {
    const modal = document.getElementById('alerts-center-modal');
    const list = document.getElementById('alerts-center-list');
    if (!modal || !list) return;

    let saved = [];
    try {
      saved = JSON.parse(localStorage.getItem('pricepulse_alerts') || '[]');
    } catch (e) {
      saved = [];
    }

    if (saved.length === 0) {
      list.innerHTML = `
        <div class="alerts-empty-state">
          <div class="alerts-empty-icon" style="width:48px; height:48px; margin:0 auto 12px auto; display:flex; justify-content:center; align-items:center; color:var(--text-muted); font-size:32px;">🔔</div>
          <h4 style="margin-bottom:6px; font-size:16px;">No Active Price Alerts</h4>
          <p style="font-size:13px; color:var(--text-muted); max-width:340px; margin:0 auto 16px auto;">Click on any product and hit "Track Price Drop" to receive automated price change alerts.</p>
        </div>
      `;
    } else {
      list.innerHTML = saved.map((alert, idx) => {
        const prod = this.products.find(p => p.id === alert.productId);
        const img = prod ? prod.image : 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&auto=format&fit=crop&q=80';
        const formattedTarget = `${CURRENCIES[alert.currency || 'USD']?.symbol || '$'}${Number(alert.targetPrice).toLocaleString()}`;
        const currentPriceFormatted = prod ? this.formatPrice(prod.lowestPrice) : '—';
        const dateStr = alert.createdAt ? new Date(alert.createdAt).toLocaleDateString() : 'Active';

        return `
          <div class="alert-list-item">
            <img src="${img}" alt="${alert.productName}" class="alert-item-img">
            <div class="alert-item-details">
              <h4 class="alert-item-title">${alert.productName}</h4>
              <div class="alert-item-meta">
                <span>Target: <strong>${formattedTarget}</strong></span>
                <span>Current: <strong style="color:var(--accent-success);">${currentPriceFormatted}</strong></span>
                <span>To: ${alert.email}</span>
                <span>Created: ${dateStr}</span>
              </div>
            </div>
            <div class="alert-item-actions">
              <button type="button" class="btn-alert-test" onclick="window.pricePulseApp.testAlertNotification(${idx})" title="Test notification trigger">
                🔔 Test Alert
              </button>
              <button type="button" class="btn-alert-delete" onclick="window.pricePulseApp.deleteAlert(${idx})" title="Remove alert">
                ✕ Delete
              </button>
            </div>
          </div>
        `;
      }).join('');
    }

    modal.classList.add('active');
  }

  testAlertNotification(idx) {
    try {
      const saved = JSON.parse(localStorage.getItem('pricepulse_alerts') || '[]');
      const alertItem = saved[idx];
      if (!alertItem) return;
      const formattedTarget = `${CURRENCIES[alertItem.currency || 'USD']?.symbol || '$'}${Number(alertItem.targetPrice).toLocaleString()}`;
      this.showToast(`🚨 Simulated Alert: "${alertItem.productName}" dropped below ${formattedTarget}! Notification dispatched to ${alertItem.email}`);
    } catch (e) {
      console.error(e);
    }
  }

  deleteAlert(idx) {
    try {
      let saved = JSON.parse(localStorage.getItem('pricepulse_alerts') || '[]');
      const removed = saved.splice(idx, 1);
      localStorage.setItem('pricepulse_alerts', JSON.stringify(saved));
      this.updateAlertsBadge();
      this.openAlertsCenterModal();
      this.showToast(`Alert for "${removed[0]?.productName || 'product'}" removed`);
    } catch (e) {
      console.error(e);
    }
  }

  // ── Share, Export CSV, and Print Comparison Actions ───────
  copyComparisonShareLink() {
    if (this.comparisonList.length === 0) {
      this.showToast('No products selected to share');
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.set('compare', this.comparisonList.join(','));
    navigator.clipboard.writeText(url.toString()).then(() => {
      this.showToast('🔗 Comparison share link copied to clipboard!');
    }).catch(() => {
      prompt('Copy your comparison share link:', url.toString());
    });
  }

  exportComparisonCsv() {
    if (this.comparisonList.length === 0) {
      this.showToast('No products in comparison to export');
      return;
    }
    const compareProducts = this.products.filter(p => this.comparisonList.includes(p.id));
    const allSpecKeys = new Set();
    compareProducts.forEach(p => {
      Object.keys(p.specs || {}).forEach(k => allSpecKeys.add(k));
    });

    const escapeCsv = (str) => `"${String(str || '').replace(/"/g, '""')}"`;

    const headers = ['Feature / Attribute', ...compareProducts.map(p => p.name)];
    const rows = [headers.map(escapeCsv).join(',')];

    // Attributes
    rows.push([escapeCsv('Brand'), ...compareProducts.map(p => escapeCsv(p.brand))].join(','));
    rows.push([escapeCsv('Category'), ...compareProducts.map(p => escapeCsv(p.category))].join(','));
    rows.push([escapeCsv('Lowest Price'), ...compareProducts.map(p => escapeCsv(this.formatPrice(p.lowestPrice)))].join(','));
    rows.push([escapeCsv('Best Store'), ...compareProducts.map(p => escapeCsv(p.bestStore.store))].join(','));
    rows.push([escapeCsv('Max Savings'), ...compareProducts.map(p => escapeCsv(`Save ${this.formatPrice(p.maxSavings)} (${p.maxSavingsPercent}%)`))].join(','));
    rows.push([escapeCsv('Rating'), ...compareProducts.map(p => escapeCsv(`${p.rating} / 5.0 (${p.reviewsCount} reviews)`))].join(','));

    // Specs
    allSpecKeys.forEach(key => {
      rows.push([escapeCsv(key), ...compareProducts.map(p => escapeCsv(p.specs[key] || '—'))].join(','));
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + encodeURIComponent(rows.join('\n'));
    const link = document.createElement('a');
    link.setAttribute('href', csvContent);
    link.setAttribute('download', `PricePulse_Comparison_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    this.showToast('Comparison table exported to CSV successfully');
  }

  printComparison() {
    window.print();
  }

  checkUrlParams() {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const compareParam = urlParams.get('compare');
      if (compareParam) {
        const ids = compareParam.split(',').map(s => s.trim()).filter(Boolean);
        const validIds = ids.filter(id => this.products.some(p => p.id === id));
        if (validIds.length > 0) {
          this.comparisonList = validIds.slice(0, 3);
          this.updateComparisonUI();
          setTimeout(() => {
            this.openSideBySideModal();
          }, 400);
        }
      }
    } catch (e) {
      console.warn('Error reading URL params:', e);
    }
  }

  // ── Newly Launch Filter Helpers ─────────────────────────
  toggleNewLaunchOnly(enable) {
    this.newLaunchOnly = enable !== undefined ? !!enable : !this.newLaunchOnly;
    this.updateNewLaunchUIState();
    this.renderProducts();
    if (this.newLaunchOnly) {
      this.showToast('Filtering: Newly Launch (2025–2026 Products)');
    } else {
      this.showToast('Showing all products');
    }
  }

  clearNewLaunchFilter() {
    this.toggleNewLaunchOnly(false);
  }

  updateNewLaunchUIState() {
    const sidebarCheck = document.getElementById('filter-new-launch');
    if (sidebarCheck && sidebarCheck.checked !== this.newLaunchOnly) {
      sidebarCheck.checked = this.newLaunchOnly;
    }

    const toolbarBtn = document.getElementById('btn-toolbar-new-launch');
    if (toolbarBtn) {
      toolbarBtn.classList.toggle('active', this.newLaunchOnly);
    }

    document.querySelectorAll('.category-chip').forEach(chip => {
      if (chip.dataset.category === 'new-launch') {
        chip.classList.toggle('active', this.newLaunchOnly);
      }
    });
  }

  // ── Mobile Filters Off-Canvas Drawer ──────────────────────
  openMobileFiltersDrawer() {
    const sidebar = document.getElementById('filters-sidebar');
    const backdrop = document.getElementById('filters-drawer-backdrop');
    if (sidebar) sidebar.classList.add('is-open');
    if (backdrop) backdrop.classList.add('is-active');
    document.body.style.overflow = 'hidden';
  }

  closeMobileFiltersDrawer() {
    const sidebar = document.getElementById('filters-sidebar');
    const backdrop = document.getElementById('filters-drawer-backdrop');
    if (sidebar) sidebar.classList.remove('is-open');
    if (backdrop) backdrop.classList.remove('is-active');
    document.body.style.overflow = '';
  }

  updateMobileFilterBadge(customCount) {
    const badge = document.getElementById('mobile-filter-badge');
    if (!badge) return;

    let count = 0;
    if (typeof customCount === 'number') {
      count = customCount;
    } else {
      if (this.activeCategory !== 'all') count++;
      if (this.newLaunchOnly) count++;
      if (this.selectedBrands && this.selectedBrands.length > 0) count += this.selectedBrands.length;
      const countryStores = this.getStoresForCountry(this.currentCountry);
      if (this.selectedStores && this.selectedStores.length < countryStores.length) count++;
      if (this.minRating > 0) count++;
      if (this.minDiscount > 0) count++;
      if (this.currentMaxPrice < this.maxBasePrice) count++;
      if (this.inStockOnly) count++;
    }

    badge.textContent = count;
    badge.style.display = count > 0 ? 'inline-flex' : 'none';
  }

  closeAllModals() {
    document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
    this.closeMobileFiltersDrawer();
    this.currentModalProduct = null;
  }

  showToast(message) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `
      <span class="toast-icon" style="width:18px; height:18px; display:inline-flex;">${ICONS.check}</span>
      <span>${message}</span>
    `;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 3200);
  }
}

if (typeof window !== 'undefined') {
  window.PricePulseApp = PricePulseApp;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PricePulseApp };
}

if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('DOMContentLoaded', () => {
    window.pricePulseApp = new PricePulseApp();
  });
}
