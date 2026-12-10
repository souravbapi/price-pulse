/**
 * PricePulse Dev Server
 * Serves static files + exposes REST APIs at:
 *  - /api/search (catalog search with brand, category, URL parsing, scoring)
 *  - /api/brands (unique brands with counts)
 *  - /api/live-search (real Puppeteer scraping across 8 stores)
 *  - /api/price-history (price trends tracking)
 *  - /api/cache (cache management)
 */
const http = require('http');
const fs   = require('fs');
const path = require('path');
const url  = require('url');
const zlib = require('zlib');

// ─── Live scraping modules ───────────────────────────────────────────────────
let scrapeAll = async () => ({ results: [], error: 'Live scraping unavailable in serverless environment' });
try {
  ({ scrapeAll } = require('./scrapers/index'));
} catch (_) {}
const cache                      = require('./cache/cache');
const { recordPrices, getHistory } = require('./history/priceHistory');

// ─── Shared product data ─────────────────────────────────────────────────────
const PRODUCTS_FILE = path.join(__dirname, 'data', 'products.json');
let PRODUCTS = [];
let DB = [];
let lastProductsMtime = 0;

const COUNTRY_STORES = {
  VE: ['MercadoLibre', 'Daka', 'Multimax Store', 'Traki', 'Farmatodo'],
  IN: ['Flipkart', 'Croma', 'Reliance Digital', 'Tata CLiQ', 'Myntra', 'Nykaa', 'Snapdeal', 'Amazon'],
  US: ['Best Buy', 'Walmart', 'Target', 'B&H Photo', 'Amazon', 'eBay'],
  GB: ['Amazon UK', 'eBay UK', 'Amazon', 'eBay']
};

function refreshDatabaseIfNeeded() {
  try {
    const stat = fs.statSync(PRODUCTS_FILE);
    if (stat.mtimeMs > lastProductsMtime || DB.length === 0) {
      lastProductsMtime = stat.mtimeMs;
      PRODUCTS = JSON.parse(fs.readFileSync(PRODUCTS_FILE, 'utf8'));
      DB = PRODUCTS.map(enrichProduct);
      console.log(`[PricePulse DB] Loaded ${DB.length} products (mtime: ${stat.mtimeMs})`);
    }
  } catch (e) {
    console.error('Failed to load data/products.json:', e.message);
  }
}

// ─── Newly Launched Products ID Set ──────────────────────────────────────────
const NEW_LAUNCH_IDS = new Set([
  'prod-1', 'prod-3', 'prod-4', 'prod-5', 'prod-6', 'prod-8', 'prod-9', 'prod-10',
  'prod-11', 'prod-12', 'prod-realme-1', 'prod-realme-2', 'prod-realme-3',
  'prod-oneplus-buds-pro-3', 'prod-oneplus-buds-3', 'prod-oneplus-nord-buds-3-pro',
  'prod-oneplus-nord-buds-2r', 'prod-oneplus-12', 'prod-oneplus-nord-4',
  'prod-oneplus-nord-ce-4', 'prod-moto-razr-50-ultra', 'prod-moto-razr-50',
  'prod-moto-edge-50-ultra', 'prod-moto-edge-50-pro', 'prod-moto-g85-5g',
  'prod-oppo-reno12-pro-5g', 'prod-oppo-f27-pro-plus-5g', 'prod-oppo-find-n3-flip',
  'prod-oppo-enco-air3-pro', 'prod-vivo-x200-5g', 'prod-vivo-v40-pro-5g',
  'prod-vivo-t3-pro-5g', 'prod-vivo-tws-3e', 'prod-boat-airdopes-141',
  'prod-apple-airpods-pro-2', 'prod-nike-pegasus-41', 'prod-titan-skinn-amalfi-bleu',
  'prod-bellavita-white-oud', 'prod-bellavita-skai-aquatic', 'prod-woodland-snype-pro-trail',
  'prod-philips-oneblade-qp2824', 'prod-woodland-leather-biker-jacket',
  'prod-zara-tailored-blazer', 'prod-zara-tobacco-fragrance',
  'prod-ev-hero-atria', 'prod-ev-ola-s1x', 'prod-ev-ather-rizta'
]);

// ─── Supported Cities & Regional EV Policy Profiles ──────────────────────────
const CITIES = {
  'indore': {
    id: 'indore',
    name: 'Indore',
    state: 'Madhya Pradesh',
    stateCode: 'MP',
    pincode: '452001',
    tier: 2,
    logisticsFactor: 1.02,
    evPolicy: 'MP Electric Vehicle Policy (State Subsidy + Central India Transit)',
    hubName: 'Indore Regional Hub (Dewas Naka / Vijay Nagar)'
  },
  'bangalore': {
    id: 'bangalore',
    name: 'Bangalore',
    state: 'Karnataka',
    stateCode: 'KA',
    pincode: '560001',
    tier: 1,
    logisticsFactor: 1.0,
    evPolicy: 'Karnataka Clean Mobility Policy (0% Road Tax & Peenya/Hosur Proximity)',
    hubName: 'Bangalore Metro Hub (Whitefield / Koramangala)'
  },
  'delhi': {
    id: 'delhi',
    name: 'Delhi NCR',
    state: 'Delhi',
    stateCode: 'DL',
    pincode: '110001',
    tier: 1,
    logisticsFactor: 0.985,
    evPolicy: 'Delhi Comprehensive EV Policy (Full Road Tax Waiver + Direct Subsidy)',
    hubName: 'Delhi North Depot'
  },
  'mumbai': {
    id: 'mumbai',
    name: 'Mumbai',
    state: 'Maharashtra',
    stateCode: 'MH',
    pincode: '400001',
    tier: 1,
    logisticsFactor: 1.01,
    evPolicy: 'Maharashtra EV Policy (Local Municipal Registration)',
    hubName: 'Mumbai Central Hub'
  },
  'hyderabad': {
    id: 'hyderabad',
    name: 'Hyderabad',
    state: 'Telangana',
    stateCode: 'TG',
    pincode: '500001',
    tier: 1,
    logisticsFactor: 1.0,
    evPolicy: 'Telangana EV Policy (100% Tax & Registration Exemption)',
    hubName: 'Hyderabad South Hub'
  },
  'pune': {
    id: 'pune',
    name: 'Pune',
    state: 'Maharashtra',
    stateCode: 'MH',
    pincode: '411001',
    tier: 1,
    logisticsFactor: 1.01,
    evPolicy: 'Maharashtra Auto Corridor Distribution',
    hubName: 'Pune Auto Corridor Hub'
  },
  'chennai': {
    id: 'chennai',
    name: 'Chennai',
    state: 'Tamil Nadu',
    stateCode: 'TN',
    pincode: '600001',
    tier: 1,
    logisticsFactor: 1.0,
    evPolicy: 'Tamil Nadu EV Manufacturing Subsidy',
    hubName: 'Chennai Coastal Hub'
  },
  'jaipur': {
    id: 'jaipur',
    name: 'Jaipur',
    state: 'Rajasthan',
    stateCode: 'RJ',
    pincode: '302001',
    tier: 2,
    logisticsFactor: 1.025,
    evPolicy: 'Rajasthan EV SGST Reimbursement',
    hubName: 'Jaipur North-West Hub'
  },
  'kolkata': {
    id: 'kolkata',
    name: 'Kolkata',
    state: 'West Bengal',
    stateCode: 'WB',
    pincode: '700001',
    tier: 1,
    logisticsFactor: 1.02,
    evPolicy: 'West Bengal Clean Transit',
    hubName: 'Kolkata Eastern Depot'
  },
  'ahmedabad': {
    id: 'ahmedabad',
    name: 'Ahmedabad',
    state: 'Gujarat',
    stateCode: 'GJ',
    pincode: '380001',
    tier: 1,
    logisticsFactor: 1.01,
    evPolicy: 'Gujarat Electric Mobility Policy',
    hubName: 'Ahmedabad Western Hub'
  }
};

function getCityConfig(queryCity, pincode) {
  if (pincode) {
    const pinStr = String(pincode).trim();
    if (pinStr.startsWith('452') || pinStr.startsWith('453')) return CITIES['indore'];
    if (pinStr.startsWith('560') || pinStr.startsWith('562')) return CITIES['bangalore'];
    if (pinStr.startsWith('110') || pinStr.startsWith('201') || pinStr.startsWith('122')) return CITIES['delhi'];
    if (pinStr.startsWith('400')) return CITIES['mumbai'];
    if (pinStr.startsWith('500')) return CITIES['hyderabad'];
    if (pinStr.startsWith('411')) return CITIES['pune'];
    if (pinStr.startsWith('600')) return CITIES['chennai'];
    if (pinStr.startsWith('302')) return CITIES['jaipur'];
    if (pinStr.startsWith('700')) return CITIES['kolkata'];
    if (pinStr.startsWith('380')) return CITIES['ahmedabad'];
  }
  if (queryCity) {
    const clean = queryCity.trim().toLowerCase();
    for (const [k, v] of Object.entries(CITIES)) {
      if (clean === k || clean.includes(k) || clean === v.name.toLowerCase() || clean.includes(v.name.toLowerCase())) {
        return v;
      }
    }
  }
  return CITIES['indore']; // Default to Indore
}

function localizeProduct(p, cityConfig) {
  const cityName = cityConfig.name;
  let stores = [...p.stores];
  let lowestPrice = p.lowestPrice;
  let maxOriginalPrice = p.maxOriginalPrice;
  let cityBreakdown = null;
  let allCityPrices = null;
  let localSubsidyNote = null;

  if (p.cityPricing) {
    allCityPrices = Object.entries(p.cityPricing).map(([c, d]) => ({
      city: c,
      lowestPrice: d.lowestPrice,
      lowestPriceInr: d.lowestPriceInr || Math.round(d.lowestPrice * 84.5),
      originalPriceInr: d.originalPriceInr || Math.round((d.originalPrice || d.lowestPrice * 1.15) * 84.5),
      breakdown: d.breakdown,
      stateSubsidyDesc: d.stateSubsidyDesc
    }));

    const cityKey = Object.keys(p.cityPricing).find(k => 
      k.toLowerCase() === cityName.toLowerCase() || 
      cityName.toLowerCase().includes(k.toLowerCase()) ||
      k.toLowerCase().includes(cityName.toLowerCase())
    );

    if (cityKey && p.cityPricing[cityKey]) {
      const cData = p.cityPricing[cityKey];
      lowestPrice = cData.lowestPrice;
      maxOriginalPrice = cData.originalPrice || Math.round(lowestPrice * 1.18);
      stores = (cData.stores || []).map(s => ({
        ...s,
        inStock: s.inStock !== false
      }));
      cityBreakdown = cData.breakdown;
      localSubsidyNote = cData.stateSubsidyDesc;
    } else {
      // Default fallback city pricing from first available city in cityPricing
      const fallbackKey = Object.keys(p.cityPricing)[0];
      const fallbackData = p.cityPricing[fallbackKey];
      lowestPrice = fallbackData.lowestPrice;
      maxOriginalPrice = fallbackData.originalPrice || Math.round(lowestPrice * 1.18);
      stores = fallbackData.stores || p.stores;
      cityBreakdown = fallbackData.breakdown;
      localSubsidyNote = fallbackData.stateSubsidyDesc;
    }
  } else {
    // Non-EV products: localize store delivery indicators and subtle regional transit variation
    const factor = cityConfig.logisticsFactor || 1.0;
    if (factor !== 1.0 && p.category !== 'digital') {
      lowestPrice = Number((lowestPrice * (1 + (factor - 1) * 0.15)).toFixed(2));
      maxOriginalPrice = Number((maxOriginalPrice * (1 + (factor - 1) * 0.15)).toFixed(2));
      stores = stores.map(s => ({
        ...s,
        price: Number((s.price * (1 + (factor - 1) * 0.15)).toFixed(2))
      }));
    }
  }

  const prices = stores.map(s => s.price);
  if (prices.length > 0) {
    lowestPrice = Math.min(...prices);
  }
  const bestStore = stores.find(s => s.price === lowestPrice) || stores[0] || p.bestStore;
  const maxSavings = Math.max(0, maxOriginalPrice - lowestPrice);
  const maxSavingsPercent = maxOriginalPrice > 0 ? Math.round((maxSavings / maxOriginalPrice) * 100) : 0;

  return {
    ...p,
    lowestPrice,
    maxOriginalPrice,
    bestStore,
    stores,
    maxSavings,
    maxSavingsPercent,
    appliedCity: cityConfig.name,
    appliedState: cityConfig.state,
    appliedPincode: cityConfig.pincode,
    localSubsidyNote,
    cityBreakdown,
    allCityPrices
  };
}

// ─── Enrich products with computed fields & deal scores ──────────────────────
function enrichProduct(p) {
  const prices     = p.stores.map(s => s.price);
  const origPrices = p.stores.map(s => s.originalPrice);
  const lowestPrice       = Math.min(...prices);
  const highestPrice      = Math.max(...prices);
  const maxOriginalPrice  = Math.max(...origPrices);
  const bestStore         = p.stores.find(s => s.price === lowestPrice);
  const maxSavings        = maxOriginalPrice - lowestPrice;
  const maxSavingsPercent = Math.round((maxSavings / maxOriginalPrice) * 100);
  const isNewLaunch       = NEW_LAUNCH_IDS.has(p.id) || Boolean(p.isNewLaunch);

  // Deal score & All-time low calculation
  const historicalPrices = (p.priceHistory && p.priceHistory.length > 0)
    ? p.priceHistory.map(h => h.price)
    : [lowestPrice];
  const minHistorical = Math.min(...historicalPrices);
  const isAllTimeLow = lowestPrice <= minHistorical;
  const dealScore = isAllTimeLow ? 9.8 : Math.min(9.9, Math.max(7.2, Number((7.2 + (maxSavingsPercent / 100) * 2.6).toFixed(1))));

  return {
    ...p,
    lowestPrice,
    highestPrice,
    maxOriginalPrice,
    bestStore,
    maxSavings,
    maxSavingsPercent,
    isNewLaunch,
    isAllTimeLow,
    dealScore
  };
}

refreshDatabaseIfNeeded();

// ─── Smart URL Parser ────────────────────────────────────────────────────────
function extractQueryFromUrl(inputUrl) {
  try {
    const parsed = new URL(inputUrl);
    const domain = parsed.hostname.replace(/^www\./, '');
    let extractedQuery = '';

    if (domain.includes('amazon.')) {
      const match = parsed.pathname.match(/\/([^\/]+)\/dp\/([A-Z0-9]+)/i);
      if (match && match[1] && match[1] !== 'dp') {
        extractedQuery = match[1].replace(/[-_+]/g, ' ');
      } else {
        extractedQuery = parsed.searchParams.get('k') || parsed.searchParams.get('keywords') || '';
      }
    } else if (domain.includes('flipkart.')) {
      const match = parsed.pathname.match(/\/([^\/]+)\/p\//i);
      if (match && match[1]) {
        extractedQuery = match[1].replace(/[-_+]/g, ' ');
      } else {
        extractedQuery = parsed.searchParams.get('q') || '';
      }
    } else if (domain.includes('croma.')) {
      const match = parsed.pathname.match(/\/([^\/]+)\/p\//i);
      if (match && match[1]) {
        extractedQuery = match[1].replace(/[-_+]/g, ' ');
      }
    }

    if (!extractedQuery) {
      const segments = parsed.pathname.split('/').filter(Boolean);
      if (segments.length > 0) {
        extractedQuery = segments[segments.length - 1].replace(/[-_+]/g, ' ').replace(/\.[a-z0-9]+$/i, '');
      }
    }

    if (extractedQuery) {
      extractedQuery = extractedQuery.replace(/\b(online|buy|price|best|deal)\b/gi, '').trim();
      return { isUrl: true, domain, query: extractedQuery };
    }
  } catch {
    // not a valid URL
  }
  return { isUrl: false, domain: null, query: null };
}

// ─── Search concept matcher for aliases like "1+", "earbuds", etc. ────────────
function matchSearchConcept(term, haystack) {
  const t = term.toLowerCase().replace(/^\|+|\|+$/g, '').trim();
  if (!t) return true;
  if (t === '1+' || t === '1plus' || t === 'oneplus' || t === '1+phone' || t === '1+mobile') {
    return haystack.includes('oneplus') || haystack.includes('1+');
  }
  if (t.startsWith('1+') || t.startsWith('1plus')) {
    const rest = t.replace(/^(1\+|1plus)/, '').trim();
    return (haystack.includes('oneplus') || haystack.includes('1+')) &&
           (!rest || haystack.includes(rest) || haystack.replace(/[\s\-_]+/g, '').includes(rest.replace(/[\s\-_]+/g, '')));
  }
  if (t === 'moto' || t === 'motorola') {
    return haystack.includes('motorola') || haystack.includes('moto');
  }
  if (t.startsWith('moto')) {
    const rest = t.replace(/^moto/, '').trim();
    return (haystack.includes('motorola') || haystack.includes('moto')) &&
           (!rest || haystack.includes(rest) || haystack.replace(/[\s\-_]+/g, '').includes(rest.replace(/[\s\-_]+/g, '')));
  }
  if (t === 'oppo' || t === 'oppophone' || t === 'oppomobile') {
    return haystack.includes('oppo');
  }
  if (t.startsWith('oppo')) {
    const rest = t.replace(/^oppo/, '').trim();
    return haystack.includes('oppo') &&
           (!rest || haystack.includes(rest) || haystack.replace(/[\s\-_]+/g, '').includes(rest.replace(/[\s\-_]+/g, '')));
  }
  if (t === 'vivo' || t === 'vivophone' || t === 'vivomobile') {
    return haystack.includes('vivo');
  }
  if (t.startsWith('vivo')) {
    const rest = t.replace(/^vivo/, '').trim();
    return haystack.includes('vivo') &&
           (!rest || haystack.includes(rest) || haystack.replace(/[\s\-_]+/g, '').includes(rest.replace(/[\s\-_]+/g, '')));
  }
  if (t === 'mobile' || t === 'mobiles' || t === 'phone' || t === 'phones' || t === 'smartphone' || t === 'smartphones') {
    return haystack.includes('phone') || haystack.includes('mobile') || haystack.includes('smartphone');
  }
  if (t === 'skinn' || t === 'titanskinn' || t === 'skin') {
    return (haystack.includes('skinn') && !haystack.includes('skinny')) || 
           ((haystack.includes('fragrance') || haystack.includes('perfume')) && /(^|[\s\-_])titan([\s\-_]|$)/i.test(haystack));
  }
  if (t === 'roadstar' || t === 'roadster') {
    return haystack.includes('roadster') || haystack.includes('roadstar');
  }
  if (t.startsWith('roadstar') || t.startsWith('roadster')) {
    const rest = t.replace(/^(roadstar|roadster)/, '').trim();
    return (haystack.includes('roadster') || haystack.includes('roadstar')) &&
           (!rest || haystack.includes(rest) || haystack.replace(/[\s\-_]+/g, '').includes(rest.replace(/[\s\-_]+/g, '')));
  }
  if (t === 'bellavita' || t === 'bella' || t === 'vita') {
    return haystack.includes('bellavita') || haystack.includes('bella vita') || (haystack.includes('bella') && haystack.includes('vita'));
  }
  if (t.startsWith('bellavita')) {
    const rest = t.replace(/^bellavita/, '').trim();
    return (haystack.includes('bellavita') || haystack.includes('bella vita')) &&
           (!rest || haystack.includes(rest) || haystack.replace(/[\s\-_]+/g, '').includes(rest.replace(/[\s\-_]+/g, '')));
  }
  if (t === 'shoe' || t === 'shoes' || t === 'sneaker' || t === 'sneakers' || t === 'footwear' || t === 'boot' || t === 'boots') {
    return haystack.includes('shoe') || haystack.includes('shoes') || haystack.includes('sneaker') || haystack.includes('sneakers') || haystack.includes('footwear') || haystack.includes('boot') || haystack.includes('boots');
  }
  if (t === 'jacket' || t === 'jackets' || t === 'windcheater' || t === 'windcheaters' || t === 'puffer' || t === 'puffers' || t === 'coat' || t === 'coats' || t === 'parka' || t === 'bomber' || t === 'outerwear') {
    return (
      haystack.includes('jacket') || haystack.includes('jackets') ||
      haystack.includes('windcheater') || haystack.includes('puffer') ||
      haystack.includes('coat') || haystack.includes('parka') ||
      haystack.includes('bomber') || haystack.includes('outerwear')
    );
  }
  if (/^(tremer|trimer|tremmer|trimerr|trimmer|groomer|gromer|shaver)s?$/i.test(t)) {
    return (
      haystack.includes('trimmer') || haystack.includes('groomer') ||
      haystack.includes('shaver') || haystack.includes('grooming') ||
      haystack.includes('shaving') || haystack.includes('oneblade')
    );
  }
  if (/^(philips|phillips|philps|filips|philipps)$/i.test(t)) {
    return haystack.includes('philips') || haystack.includes('phillips');
  }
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
      haystack.includes('earbud') || haystack.includes('buds') ||
      haystack.includes('earphone') || haystack.includes('tws') ||
      haystack.includes('airpod') || haystack.includes('airdopes') ||
      haystack.includes('air bird')
    );
  }

  // Washing Machine / Washer / Appliance concepts
  if (t === 'washing' || t === 'washer' || t === 'washers' || t === 'washingmachine' || t === 'washingmachines' || t === 'laundry') {
    return haystack.includes('washing machine') || haystack.includes('washer') || haystack.includes('washing') || haystack.includes('laundry');
  }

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
    return singleLetterRegex.test(haystack);
  }

  const stem = t.endsWith('es') ? t.slice(0, -2) : (t.endsWith('s') && !t.endsWith('ss') ? t.slice(0, -1) : t);
  const alt = t.replace(/1liter|1litre/g, '1 litre');
  if (haystack.includes(t) || haystack.includes(stem) || haystack.includes(alt)) {
    return true;
  }

  if (t.length >= 4) {
    const words = haystack.split(/[\s,\.\(\)\/\-_:]+/).filter(w => w.length >= 3);
    const maxDist = t.length <= 5 ? 1 : 2;
    if (words.some(w => Math.abs(w.length - t.length) <= maxDist && levenshtein(t, w) <= maxDist)) {
      return true;
    }
  }
  return false;
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const d = [];
  for (let i = 0; i <= a.length; i++) d[i] = [i];
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + cost
      );
    }
  }
  return d[a.length][b.length];
}

// ─── Search + Filter logic ────────────────────────────────────────────────────
function searchProducts({ q = '', category = 'all', sort = 'lowest-price',
                           maxPrice, minRating = 0, minDiscount = 0,
                           inStockOnly = false, stores, newLaunchOnly = false,
                           brand = '', url = '', city = 'Indore', pincode = '', country = '' }) {
  refreshDatabaseIfNeeded();
  const cityConfig = getCityConfig(city, pincode);

  let activeQuery = q;
  const urlCheck = extractQueryFromUrl(url || q);
  if (urlCheck.isUrl && urlCheck.query) {
    activeQuery = urlCheck.query;
  }

  const rawQuery = activeQuery.trim().toLowerCase().replace(/\|/g, ' ').replace(/\s+/g, ' ').trim();
  const normalizedQuery = rawQuery
    .replace(/(\d+)\s*(gb|tb|mb|mp|w|watt|mah)\b/gi, '$1$2')
    .replace(/\b(air|ear)\s*(birds?|buds?|dopes?|dots?)\b/gi, 'earbuds')
    .replace(/\b(airbirds?|earbirds?|airbuds?|airdopes?|airdots?)\b/gi, 'earbuds')
    .replace(/\b(air|ear)\s*pods?\b/gi, 'airpods')
    .replace(/(1\s*\+)([a-z0-9])/gi, '$1 $2')
    .replace(/\b(tremer|trimer|tremmer|trimerr)\b/gi, 'trimmer')
    .replace(/\b(phillips|philps|filips|philipps)\b/gi, 'philips')
    .replace(/\b(jaket|jackt|jackett|jacet)\b/gi, 'jacket');

  const userTerms = normalizedQuery.split(/\s+/).filter(t => t.length > 0);
  let storeList = stores ? stores.split(',').map(s => s.trim().toLowerCase()) : null;
  if (!storeList && country && COUNTRY_STORES[country.toUpperCase()]) {
    storeList = COUNTRY_STORES[country.toUpperCase()].map(s => s.toLowerCase());
  }
  const brandList = brand ? brand.split(',').map(b => b.trim().toLowerCase()).filter(Boolean) : null;

  function scoreProduct(p) {
    if (!rawQuery) return 1;
    const specsStr = Object.values(p.specs || {}).join(' ');
    const haystack = `${p.name} ${p.brand} ${p.category} ${p.description} ${specsStr}`.toLowerCase();
    const normHaystack = haystack
      .replace(/1liter|1-liter|1litre|1-litre/g, '1 litre 1liter 1l')
      .replace(/(\d+)\s*(gb|tb|mb|mp|w|watt|mah)\b/gi, '$1$2');

    const phraseBonus = (haystack.includes(rawQuery) || normHaystack.includes(normalizedQuery)) ? 15 : 0;
    const matchedCount = userTerms.reduce((acc, term) => {
      return acc + (matchSearchConcept(term, normHaystack) ? 1 : 0);
    }, 0);

    const minRequired = userTerms.length <= 2 
      ? userTerms.length 
      : Math.max(2, Math.ceil(userTerms.length * 0.6));

    const nameBonus = (p.name.toLowerCase().includes(rawQuery) || p.name.toLowerCase().includes(normalizedQuery)) ? 25 : 0;
    const brandBonus = (p.brand && p.brand.toLowerCase() === rawQuery) ? 20 : 0;

    if (matchedCount < minRequired) return 0;
    return (matchedCount * 2) + phraseBonus + nameBonus + brandBonus;
  }

  // Localize catalog for the active city (applies state subsidies, local RTO, and dealer quotes)
  const localizedCatalog = DB.map(p => localizeProduct(p, cityConfig));

  let results = localizedCatalog
    .map(p => ({ ...p, _score: scoreProduct(p) }))
    .filter(p => {
      if ((newLaunchOnly === 'true' || newLaunchOnly === true) && !p.isNewLaunch) return false;
      if (rawQuery && p._score === 0) return false;
      if (category !== 'all') {
        const catNorm = category.toLowerCase();
        if (catNorm === 'ev' || catNorm === 'electric-vehicles' || catNorm === 'electric-vehicle') {
          if (p.category !== 'electric-vehicles') return false;
        } else if (p.category !== category) {
          return false;
        }
      }

      // Brand filter
      if (brandList && brandList.length > 0 && !brandList.includes(p.brand.toLowerCase())) {
        return false;
      }

      const matchingStores = p.stores.filter(s =>
        !storeList || storeList.includes(s.store.toLowerCase())
      );
      if (matchingStores.length === 0) return false;

      if (inStockOnly === 'true' && !matchingStores.some(s => s.inStock)) return false;
      if (maxPrice && p.lowestPrice > Number(maxPrice)) return false;
      if (p.rating < Number(minRating)) return false;
      if (p.maxSavingsPercent < Number(minDiscount)) return false;

      return true;
    });

  if (rawQuery) {
    results.sort((a, b) => {
      if (b._score !== a._score) return b._score - a._score;
      switch (sort) {
        case 'lowest-price':     return a.lowestPrice - b.lowestPrice;
        case 'highest-price':    return b.lowestPrice - a.lowestPrice;
        case 'biggest-discount': return b.maxSavingsPercent - a.maxSavingsPercent;
        case 'highest-rated':    return b.rating - a.rating;
        case 'deal-score':       return b.dealScore - a.dealScore;
        case 'name-asc':         return a.name.localeCompare(b.name);
        default:                 return 0;
      }
    });
  } else {
    results.sort((a, b) => {
      switch (sort) {
        case 'lowest-price':     return a.lowestPrice - b.lowestPrice;
        case 'highest-price':    return b.lowestPrice - a.lowestPrice;
        case 'biggest-discount': return b.maxSavingsPercent - a.maxSavingsPercent;
        case 'highest-rated':    return b.rating - a.rating;
        case 'deal-score':       return b.dealScore - a.dealScore;
        case 'name-asc':         return a.name.localeCompare(b.name);
        default:                 return 0;
      }
    });
  }

  const finalProducts = results.map(({ _score, ...p }) => p);
  return {
    results: finalProducts,
    total: finalProducts.length,
    activeCity: cityConfig,
    supportedCities: Object.values(CITIES),
    parsedUrl: urlCheck.isUrl ? urlCheck : null
  };
}

// ─── Unique Brands Extractor ──────────────────────────────────────────────────
function getBrandsList(countryCode = null) {
  refreshDatabaseIfNeeded();
  const brandMap = new Map();
  const allowedStores = (countryCode && COUNTRY_STORES[countryCode.toUpperCase()])
    ? COUNTRY_STORES[countryCode.toUpperCase()].map(s => s.toLowerCase())
    : null;

  DB.forEach(p => {
    if (!p.brand) return;
    if (allowedStores) {
      const hasCountryStore = (p.stores || []).some(s => allowedStores.includes(s.store.toLowerCase()));
      if (!hasCountryStore) return;
    }
    const b = p.brand.trim();
    brandMap.set(b, (brandMap.get(b) || 0) + 1);
  });
  return Array.from(brandMap.entries())
    .map(([brand, count]) => ({ brand, count }))
    .sort((a, b) => b.count - a.count || a.brand.localeCompare(b.brand));
}

// ─── Search Suggestions / Autocomplete Extractor ──────────────────────────────
function getSuggestions(rawQuery) {
  const query = (rawQuery || '').trim().toLowerCase();
  const trendingSearches = [
    'iPhone 16 Pro',
    'MacBook Pro M3',
    'Sony WH-1000XM5',
    'OnePlus Buds Pro 3',
    'Nike Pegasus 41',
    'PlayStation 5',
    'Ola S1 X',
    'Titan Skinn Amalfi Bleu'
  ];

  if (!query) {
    return {
      query: '',
      trending: trendingSearches,
      brands: getBrandsList().slice(0, 6).map(b => b.brand),
      categories: [
        { id: 'smartphones', name: 'Smartphones' },
        { id: 'laptops', name: 'Laptops & PCs' },
        { id: 'audio', name: 'Audio & Headphones' },
        { id: 'fashion', name: 'Fashion & Apparel' },
        { id: 'gaming', name: 'Gaming Consoles' }
      ],
      products: []
    };
  }

  // Matching brands
  const matchedBrands = getBrandsList()
    .filter(b => b.brand.toLowerCase().includes(query))
    .slice(0, 4)
    .map(b => b.brand);

  // Matching categories
  const categoriesList = [
    { id: 'smartphones', name: 'Smartphones' },
    { id: 'laptops', name: 'Laptops & PCs' },
    { id: 'audio', name: 'Audio & Headphones' },
    { id: 'gaming', name: 'Gaming Consoles' },
    { id: 'wearables', name: 'Smartwatches' },
    { id: 'cameras', name: 'Cameras & Drones' },
    { id: 'fashion', name: 'Fashion & Apparel' },
    { id: 'fragrances', name: 'Perfumes & Scents' },
    { id: 'personalcare', name: 'Personal Care' }
  ];
  const matchedCategories = categoriesList
    .filter(c => c.name.toLowerCase().includes(query) || c.id.toLowerCase().includes(query))
    .slice(0, 3);

  // Matching products (top 6 by name/brand match)
  const matchedProducts = DB
    .filter(p => {
      const name = p.name.toLowerCase();
      const brand = (p.brand || '').toLowerCase();
      return name.includes(query) || brand.includes(query);
    })
    .slice(0, 6)
    .map(p => ({
      id: p.id,
      name: p.name,
      brand: p.brand,
      category: p.category,
      image: p.image,
      lowestPrice: p.lowestPrice,
      maxOriginalPrice: p.maxOriginalPrice,
      maxSavingsPercent: p.maxSavingsPercent,
      bestStore: p.bestStore ? { store: p.bestStore.store, price: p.bestStore.price } : null
    }));

  return {
    query: rawQuery,
    trending: trendingSearches.filter(t => t.toLowerCase().includes(query)),
    brands: matchedBrands,
    categories: matchedCategories,
    products: matchedProducts
  };
}

// ─── Static file server ───────────────────────────────────────────────────────
const MIME = {
  html: 'text/html; charset=utf-8',
  css:  'text/css',
  js:   'text/javascript',
  json: 'application/json',
  png:  'image/png',
  jpg:  'image/jpeg',
  svg:  'image/svg+xml',
  ico:  'image/x-icon',
};

const ROOT = __dirname;

// ─── Fast In-Memory Static Cache & Gzip Compressor ────────────────────────────
const STATIC_CACHE = new Map();

function sendResponse(req, res, statusCode, headers, body) {
  const acceptEncoding = req.headers['accept-encoding'] || '';
  const isBuffer = Buffer.isBuffer(body);
  const content = isBuffer ? body : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));

  const isBinaryMedia = /^(image\/|font\/)/.test(headers['Content-Type'] || '');
  if (!isBinaryMedia && content.length > 512 && /\bgzip\b/.test(acceptEncoding)) {
    zlib.gzip(content, (err, compressed) => {
      if (!err) {
        res.writeHead(statusCode, {
          ...headers,
          'Content-Encoding': 'gzip',
          'Content-Length': compressed.length,
          'Vary': 'Accept-Encoding'
        });
        res.end(compressed);
        return;
      }
      res.writeHead(statusCode, { ...headers, 'Content-Length': content.length });
      res.end(content);
    });
    return;
  }

  res.writeHead(statusCode, { ...headers, 'Content-Length': content.length });
  res.end(content);
}

// ─── HTTP Server ──────────────────────────────────────────────────────────────
const server = http.createServer((req, res) => {
  let pathname, queryParams;
  try {
    const reqUrl = new URL(req.url, 'http://localhost');
    pathname = reqUrl.pathname;
    queryParams = Object.fromEntries(reqUrl.searchParams.entries());
  } catch {
    const fallback = url.parse(req.url, true);
    pathname = fallback.pathname;
    queryParams = fallback.query;
  }

  res.setHeader('Access-Control-Allow-Origin', '*');

  // ── API: GET /api/search ──────────────────────────────────────────────────
  if (pathname === '/api/search') {
    const searchData = searchProducts(queryParams);
    sendResponse(req, res, 200, {
      'Content-Type': MIME.json,
      'Cache-Control': 'public, max-age=30, stale-while-revalidate=60'
    }, JSON.stringify({ ok: true, ...searchData }));
    return;
  }

  // ── API: GET /api/brands ──────────────────────────────────────────────────
  if (pathname === '/api/brands') {
    const country = queryParams.country || null;
    const brands = getBrandsList(country);
    sendResponse(req, res, 200, {
      'Content-Type': MIME.json,
      'Cache-Control': 'no-cache'
    }, JSON.stringify({ ok: true, country: country || 'all', brands }));
    return;
  }

  // ── API: GET /api/suggestions ─────────────────────────────────────────────
  if (pathname === '/api/suggestions') {
    const rawQuery = (queryParams.q || '').trim();
    const suggestions = getSuggestions(rawQuery);
    sendResponse(req, res, 200, {
      'Content-Type': MIME.json,
      'Cache-Control': 'public, max-age=60, stale-while-revalidate=120'
    }, JSON.stringify({ ok: true, ...suggestions }));
    return;
  }

  // ── API: GET /api/cities ──────────────────────────────────────────────────
  if (pathname === '/api/cities') {
    sendResponse(req, res, 200, {
      'Content-Type': MIME.json,
      'Cache-Control': 'public, max-age=300, stale-while-revalidate=600'
    }, JSON.stringify({ ok: true, cities: Object.values(CITIES), defaultCity: CITIES['indore'] }));
    return;
  }

  // ── API: GET /api/live-search ─────────────────────────────────────────────
  if (pathname === '/api/live-search') {
    let rawQuery = (queryParams.q || '').trim();
    const urlCheck = extractQueryFromUrl(queryParams.url || rawQuery);
    if (urlCheck.isUrl && urlCheck.query) {
      rawQuery = urlCheck.query;
    }

    const query = rawQuery
      .replace(/\b(air|ear)\s*(birds?|buds?|dopes?|dots?)\b/gi, 'earbuds')
      .replace(/\b(airbirds?|earbirds?|airbuds?|airdopes?|airdots?)\b/gi, 'earbuds')
      .replace(/\b(air|ear)\s*pods?\b/gi, 'airpods')
      .replace(/\b(tremer|trimer|tremmer|trimerr)\b/gi, 'trimmer')
      .replace(/\b(phillips|philps|filips|philipps)\b/gi, 'philips')
      .replace(/\b(jaket|jackt|jackett|jacet)\b/gi, 'jacket');
    const stores = queryParams.stores ? queryParams.stores.split(',') : [];
    const country = (queryParams.country || 'US').toUpperCase();
    const mode = (queryParams.mode || 'fast').toLowerCase();

    if (!query) {
      res.writeHead(400, { 'Content-Type': MIME.json });
      res.end(JSON.stringify({ ok: false, error: 'Missing query param ?q=' }));
      return;
    }

    const cacheKey = `live:${country}:${mode}:${query.toLowerCase()}:${stores.sort().join(',')}`;
    const cached   = cache.get(cacheKey);
    if (cached) {
      console.log(`[Cache HIT] ${cacheKey}`);
      res.writeHead(200, { 'Content-Type': MIME.json });
      res.end(JSON.stringify({
        ok: true,
        cached: true,
        country,
        mode,
        total: cached.length,
        results: cached,
        scrapedAt: cached[0]?.scrapedAt,
        parsedUrl: urlCheck.isUrl ? urlCheck : null
      }));
      return;
    }

    console.log(`[Live Search] "${query}" country=${country} mode=${mode}`);
    scrapeAll(query, stores, { country, mode })
      .then(results => {
        cache.set(cacheKey, results);
        if (results.length > 0) recordPrices(query, results);
        res.writeHead(200, { 'Content-Type': MIME.json });
        res.end(JSON.stringify({
          ok: true,
          cached: false,
          country,
          mode,
          total: results.length,
          results,
          scrapedAt: new Date().toISOString(),
          parsedUrl: urlCheck.isUrl ? urlCheck : null
        }));
      })
      .catch(err => {
        console.error('[Live Search] Error:', err.message);
        res.writeHead(500, { 'Content-Type': MIME.json });
        res.end(JSON.stringify({ ok: false, error: 'Scraping failed', detail: err.message }));
      });
    return;
  }

  // ── API: GET /api/geo (Instant Automatic Country Detection) ───────────────
  if (pathname === '/api/geo') {
    let country = 'IN';
    const cfCountry = req.headers['cf-ipcountry'] || req.headers['x-country-code'];
    if (cfCountry && cfCountry.length === 2) {
      country = cfCountry.toUpperCase();
    } else {
      const offsetMin = new Date().getTimezoneOffset();
      if (offsetMin === -330) {
        country = 'IN';
      } else if (offsetMin === 0) {
        country = 'GB';
      } else if (offsetMin >= 240 && offsetMin <= 480) {
        country = 'US';
      }
    }
    res.writeHead(200, { 'Content-Type': MIME.json });
    res.end(JSON.stringify({ ok: true, country, auto: true }));
    return;
  }

  // ── API: GET /api/scrapers/status ─────────────────────────────────────────
  if (pathname === '/api/scrapers/status') {
    const { REGISTRY } = require('./scrapers/index');
    const status = Object.keys(REGISTRY).map(name => ({
      name,
      country: REGISTRY[name].country,
      status: 'active',
      type: 'live_browser'
    }));
    res.writeHead(200, { 'Content-Type': MIME.json });
    res.end(JSON.stringify({ ok: true, total: status.length, scrapers: status }));
    return;
  }

  // ── API: GET /api/price-history ───────────────────────────────────────────
  if (pathname === '/api/price-history') {
    const query = (queryParams.q || '').trim();
    if (!query) {
      res.writeHead(400, { 'Content-Type': MIME.json });
      res.end(JSON.stringify({ ok: false, error: 'Missing query param ?q=' }));
      return;
    }
    const history = getHistory(query);
    res.writeHead(200, { 'Content-Type': MIME.json });
    res.end(JSON.stringify({ ok: true, query, history }));
    return;
  }

  // ── API: DELETE /api/cache ────────────────────────────────────────────────
  if (pathname === '/api/cache' && req.method === 'DELETE') {
    cache.clear();
    res.writeHead(200, { 'Content-Type': MIME.json });
    res.end(JSON.stringify({ ok: true, message: 'Cache cleared' }));
    return;
  }

  // ── Static files ──────────────────────────────────────────────────────────
  let cleanPath = pathname === '/' ? '/index.html' : pathname.split('?')[0];
  if (cleanPath === '/pitch') cleanPath = '/pitch.html';
  let filePath = path.normalize(path.join(ROOT, cleanPath));

  // Security: prevent path traversal outside root
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('403 Forbidden');
    return;
  }

  const ext = path.extname(filePath).slice(1);
  const contentType = MIME[ext] || 'text/plain';

  // Serve from memory cache if available (except for html, js, css in dev)
  const isDevAsset = ext === 'html' || ext === 'js' || ext === 'css';
  if (!isDevAsset && STATIC_CACHE.has(cleanPath)) {
    const cached = STATIC_CACHE.get(cleanPath);
    sendResponse(req, res, 200, {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=86400, stale-while-revalidate=3600'
    }, cached);
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found');
      return;
    }
    if (!isDevAsset) {
      STATIC_CACHE.set(cleanPath, data);
    }
    sendResponse(req, res, 200, {
      'Content-Type': contentType,
      'Cache-Control': isDevAsset ? 'no-cache, no-store, must-revalidate' : 'public, max-age=86400, stale-while-revalidate=3600'
    }, data);
  });
});

const PORT = process.env.PORT || 3456;
if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`✅  PricePulse server running  → http://localhost:${PORT}`);
    console.log(`🔍  Catalog search API         → http://localhost:${PORT}/api/search?q=iphone`);
    console.log(`🏷️  Brands API                 → http://localhost:${PORT}/api/brands`);
    console.log(`🌐  Live scraping API          → http://localhost:${PORT}/api/live-search?q=samsung`);
    console.log(`📈  Price history API          → http://localhost:${PORT}/api/price-history?q=samsung`);
  });
}

module.exports = (req, res) => server.emit('request', req, res);
