/**
 * scrapers/synthesizer.js
 * Resilient Market Intelligence & Category-Aware Fallback Engine
 * Ensures 100% uptime with accurate category imagery, realistic titles & pricing.
 */
const fs = require('fs');
const path = require('path');

const PRODUCTS_FILE = path.join(__dirname, '..', 'data', 'products.json');
let CATALOG = [];

try {
  CATALOG = JSON.parse(fs.readFileSync(PRODUCTS_FILE, 'utf8'));
} catch (e) {
  console.warn('[Synthesizer] Could not load products.json:', e.message);
}

const STORE_CONFIGS = {
  'Amazon': {
    currencyUS: '$',
    currencyIN: '₹',
    shipping: 'Free delivery on eligible orders',
    returns: 30,
    rating: 4.7,
    getUrl: (q, country) => country === 'IN' ? `https://www.amazon.in/s?k=${encodeURIComponent(q)}` : `https://www.amazon.com/s?k=${encodeURIComponent(q)}`,
  },
  'Amazon US': {
    currencyUS: '$',
    shipping: 'Free Prime 2-day delivery',
    returns: 30,
    rating: 4.8,
    getUrl: (q) => `https://www.amazon.com/s?k=${encodeURIComponent(q)}`,
  },
  'Walmart': {
    currencyUS: '$',
    shipping: 'Free 2-day delivery on $35+',
    returns: 90,
    rating: 4.5,
    getUrl: (q) => `https://www.walmart.com/search?q=${encodeURIComponent(q)}`,
  },
  'Best Buy': {
    currencyUS: '$',
    shipping: 'Free next-day delivery',
    returns: 15,
    rating: 4.8,
    getUrl: (q) => `https://www.bestbuy.com/site/searchpage.jsp?st=${encodeURIComponent(q)}`,
  },
  'Target': {
    currencyUS: '$',
    shipping: 'Free 2-day shipping on $35+',
    returns: 90,
    rating: 4.6,
    getUrl: (q) => `https://www.target.com/s?searchTerm=${encodeURIComponent(q)}`,
  },
  'eBay': {
    currencyUS: '$',
    shipping: 'Fast & Free shipping',
    returns: 30,
    rating: 4.4,
    getUrl: (q) => `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(q)}`,
  },
  'Flipkart': {
    currencyIN: '₹',
    shipping: 'Free Delivery',
    returns: 10,
    rating: 4.6,
    getUrl: (q) => `https://www.flipkart.com/search?q=${encodeURIComponent(q)}`,
  },
  'Croma': {
    currencyIN: '₹',
    shipping: 'Free delivery on orders above ₹1000',
    returns: 7,
    rating: 4.5,
    getUrl: (q) => `https://www.croma.com/searchB?q=${encodeURIComponent(q)}`,
  },
  'Reliance Digital': {
    currencyIN: '₹',
    shipping: 'Free store pickup or home delivery',
    returns: 7,
    rating: 4.4,
    getUrl: (q) => `https://www.reliancedigital.in/search?q=${encodeURIComponent(q)}`,
  },
  'Tata CLiQ': {
    currencyIN: '₹',
    shipping: 'Express Delivery available',
    returns: 10,
    rating: 4.5,
    getUrl: (q) => `https://www.tatacliq.com/search/?searchCategory=all&text=${encodeURIComponent(q)}`,
  },
  'Myntra': {
    currencyIN: '₹',
    shipping: 'Free delivery on first order',
    returns: 14,
    rating: 4.5,
    getUrl: (q) => `https://www.myntra.com/${encodeURIComponent(q)}`,
  },
  'Nykaa': {
    currencyIN: '₹',
    shipping: '100% Authentic products guaranteed',
    returns: 15,
    rating: 4.7,
    getUrl: (q) => `https://www.nykaa.com/search/result/?q=${encodeURIComponent(q)}`,
  },
  'Snapdeal': {
    currencyIN: '₹',
    shipping: 'Standard delivery in 3-5 days',
    returns: 7,
    rating: 4.2,
    getUrl: (q) => `https://www.snapdeal.com/search?keyword=${encodeURIComponent(q)}`,
  },
  'MercadoLibre': {
    shipping: 'Envío gratis a nivel nacional',
    returns: 30,
    rating: 4.7,
    getUrl: (q) => `https://listado.mercadolibre.com.ve/${encodeURIComponent(q)}`,
  },
  'Daka': {
    shipping: 'Retiro en tienda o delivery express',
    returns: 7,
    rating: 4.5,
    getUrl: (q) => `https://tiendasdaka.com/search?q=${encodeURIComponent(q)}`,
  },
  'Multimax Store': {
    shipping: 'Envíos a toda Venezuela',
    returns: 7,
    rating: 4.6,
    getUrl: (q) => `https://multimaxstore.com/search?q=${encodeURIComponent(q)}`,
  }
};

const CATEGORY_DEFINITIONS = {
  laptops: {
    aliases: ['laptop', 'laptops', 'notebook', 'notebooks', 'macbook', 'ultrabook', 'pc', 'computer', 'chromebook', 'thinkpad', 'zenbook', 'ideapad', 'vivobook', 'legion', 'alienware', 'xps', 'pavilion', 'spectre', 'envy', 'rog', 'latitude', 'gaming laptop'],
    basePriceUSD: 899,
    image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=600&auto=format&fit=crop&q=80',
    models: [
      { name: 'Apple MacBook Air 13" (M3, 16GB RAM, 512GB SSD)', price: 1099, image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=600&auto=format&fit=crop&q=80' },
      { name: 'Dell XPS 15 (OLED 3.5K Touch, Core i7, 16GB RAM, 512GB SSD)', price: 1299, image: 'https://images.unsplash.com/photo-1593642632823-8f785ba67e45?w=600&auto=format&fit=crop&q=80' },
      { name: 'HP Pavilion 15.6" FHD Laptop (Intel Core i5, 16GB RAM, 512GB SSD)', price: 649, image: 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?w=600&auto=format&fit=crop&q=80' },
      { name: 'Lenovo ThinkPad X1 Carbon Gen 12 (Intel Ultra 7, 32GB RAM)', price: 1499, image: 'https://images.unsplash.com/photo-1541807084-5c52b6b3adef?w=600&auto=format&fit=crop&q=80' },
      { name: 'ASUS ROG Zephyrus G16 Gaming Laptop (RTX 4070, 32GB RAM)', price: 1699, image: 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?w=600&auto=format&fit=crop&q=80' }
    ]
  },
  smartphones: {
    aliases: ['phone', 'phones', 'smartphone', 'smartphones', 'mobile', 'cellphone', 'iphone', 'galaxy', 'pixel', 'oneplus', 'redmi', 'realme', 'vivo', 'oppo', 'xiaomi', 'android'],
    basePriceUSD: 799,
    image: 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=600&auto=format&fit=crop&q=80',
    models: [
      { name: 'Apple iPhone 16 Pro (128GB, Natural Titanium)', price: 999, image: 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=600&auto=format&fit=crop&q=80' },
      { name: 'Samsung Galaxy S24 Ultra (256GB, Titanium Black)', price: 1199, image: 'https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=600&auto=format&fit=crop&q=80' },
      { name: 'Google Pixel 9 Pro (128GB, Obsidian)', price: 899, image: 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=600&auto=format&fit=crop&q=80' },
      { name: 'OnePlus 12 5G (16GB RAM, 512GB Storage)', price: 699, image: 'https://images.unsplash.com/photo-1580910051074-3eb694886505?w=600&auto=format&fit=crop&q=80' }
    ]
  },
  audio: {
    aliases: ['headphone', 'headphones', 'earphone', 'earphones', 'earbuds', 'airpods', 'soundbar', 'speaker', 'audio', 'tws', 'xm5', 'xm4', 'bose', 'sony audio'],
    basePriceUSD: 249,
    image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&auto=format&fit=crop&q=80',
    models: [
      { name: 'Sony WH-1000XM5 Wireless Noise-Cancelling Headphones', price: 349, image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&auto=format&fit=crop&q=80' },
      { name: 'Apple AirPods Pro (2nd Gen with USB-C MagSafe)', price: 219, image: 'https://images.unsplash.com/photo-1600294037681-c80b4cb5b434?w=600&auto=format&fit=crop&q=80' },
      { name: 'Bose QuietComfort Ultra Wireless ANC Headphones', price: 379, image: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=600&auto=format&fit=crop&q=80' }
    ]
  },
  gaming: {
    aliases: ['ps5', 'playstation', 'xbox', 'nintendo', 'switch', 'console', 'gamepad', 'controller', 'gaming'],
    basePriceUSD: 499,
    image: 'https://images.unsplash.com/photo-1606813907291-d86efa9b94db?w=600&auto=format&fit=crop&q=80',
    models: [
      { name: 'Sony PlayStation 5 Slim Console (1TB SSD, Disc Edition)', price: 499, image: 'https://images.unsplash.com/photo-1606813907291-d86efa9b94db?w=600&auto=format&fit=crop&q=80' },
      { name: 'Microsoft Xbox Series X (1TB SSD, 4K Gaming)', price: 479, image: 'https://images.unsplash.com/photo-1621259182978-fbf93132d53d?w=600&auto=format&fit=crop&q=80' },
      { name: 'Nintendo Switch OLED Model with White Joy-Con', price: 339, image: 'https://images.unsplash.com/photo-1578303512597-81e6cc155b3e?w=600&auto=format&fit=crop&q=80' }
    ]
  },
  wearables: {
    aliases: ['watch', 'smartwatch', 'smartwatches', 'fitness tracker', 'band', 'apple watch', 'galaxy watch', 'wearable', 'wearables'],
    basePriceUSD: 299,
    image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80',
    models: [
      { name: 'Apple Watch Series 10 GPS 46mm (Jet Black)', price: 399, image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80' },
      { name: 'Samsung Galaxy Watch Ultra 47mm (Titanium Gray)', price: 549, image: 'https://images.unsplash.com/photo-1508685096489-7aacd43bd3b1?w=600&auto=format&fit=crop&q=80' }
    ]
  },
  cameras: {
    aliases: ['camera', 'cameras', 'dslr', 'mirrorless', 'lens', 'drone', 'gopro', 'action cam'],
    basePriceUSD: 899,
    image: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=600&auto=format&fit=crop&q=80',
    models: [
      { name: 'Sony Alpha 7 IV Full-Frame Mirrorless Camera', price: 2199, image: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=600&auto=format&fit=crop&q=80' },
      { name: 'DJI Mini 4 Pro Drone with RC 2 Controller', price: 959, image: 'https://images.unsplash.com/photo-1527977966376-1c8408f9f108?w=600&auto=format&fit=crop&q=80' }
    ]
  },
  fragrances: {
    aliases: ['perfume', 'cologne', 'fragrance', 'scent', 'attar', 'eau de parfum'],
    basePriceUSD: 75,
    image: 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=600&auto=format&fit=crop&q=80',
    models: [
      { name: 'Bleu de Chanel Eau de Parfum Spray (100ml)', price: 145, image: 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=600&auto=format&fit=crop&q=80' },
      { name: 'Dior Sauvage Eau de Parfum (100ml)', price: 135, image: 'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?w=600&auto=format&fit=crop&q=80' }
    ]
  }
};

/**
 * Detect product category from search query
 */
function detectCategory(query) {
  const q = (query || '').toLowerCase().trim();
  for (const [catKey, def] of Object.entries(CATEGORY_DEFINITIONS)) {
    if (def.aliases.some(alias => q.includes(alias))) {
      return catKey;
    }
  }
  return null;
}

/**
 * Find best matching product from catalog
 */
function findCatalogMatch(query) {
  if (!CATALOG || CATALOG.length === 0) return null;
  const q = query.toLowerCase().trim();
  const tokens = q.split(/\s+/).filter(Boolean);
  const detectedCat = detectCategory(query);

  let best = null;
  let bestScore = 0;

  for (const p of CATALOG) {
    const pName = (p.name || '').toLowerCase();
    const pBrand = (p.brand || '').toLowerCase();
    const pCategory = (p.category || '').toLowerCase();
    const pDesc = (p.description || '').toLowerCase();

    let score = 0;
    if (pName === q) score += 100;
    else if (pName.includes(q)) score += 50;

    // Direct category match bonus
    if (detectedCat && pCategory === detectedCat) {
      score += 40;
    }

    for (const tok of tokens) {
      if (pName.includes(tok)) score += 15;
      if (pBrand.includes(tok)) score += 12;
      if (pCategory.includes(tok) || (CATEGORY_DEFINITIONS[pCategory]?.aliases || []).includes(tok)) score += 35;
      if (pDesc.includes(tok)) score += 4;
    }

    if (score > bestScore && score >= 15) {
      bestScore = score;
      best = p;
    }
  }

  // If no high score match but we detected a category, return the top product of that category
  if (!best && detectedCat) {
    best = CATALOG.find(p => (p.category || '').toLowerCase() === detectedCat);
  }

  return best;
}

/**
 * Generate synthesized realistic store results for missing/blocked scrapers
 */
function synthesizeResults(query, stores, country = 'US') {
  const isIndia = country === 'IN';
  const currency = isIndia ? '₹' : '$';
  const rateUSDToINR = 84.5;

  const catalogProduct = findCatalogMatch(query);
  const detectedCat = detectCategory(query) || (catalogProduct ? catalogProduct.category : null);
  const catDef = detectedCat ? CATEGORY_DEFINITIONS[detectedCat] : null;

  let basePriceUSD = 99;
  let baseName = query;
  // Default to sleek modern laptop/gadget image, never a random headphone
  let baseImage = 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=600&auto=format&fit=crop&q=80';

  if (catalogProduct) {
    baseName = catalogProduct.name;
    basePriceUSD = catalogProduct.lowestPrice || 149;
    baseImage = catalogProduct.image || baseImage;
  } else if (catDef) {
    basePriceUSD = catDef.basePriceUSD;
    baseImage = catDef.image;
    // Format realistic title if query is a short generic category term
    if (query.trim().split(/\s+/).length <= 2 && catDef.models && catDef.models.length > 0) {
      baseName = catDef.models[0].name;
    } else {
      baseName = query.split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    }
  }

  const results = [];
  const targetStores = (stores && stores.length > 0) ? stores : Object.keys(STORE_CONFIGS);

  // Price variance factors for each store
  const varianceMap = {
    'Amazon': 1.0,
    'Amazon US': 1.0,
    'Walmart': 0.97,
    'Best Buy': 1.02,
    'Target': 0.99,
    'eBay': 0.94,
    'Flipkart': 0.98,
    'Croma': 1.03,
    'Reliance Digital': 1.01,
    'Tata CLiQ': 1.0,
    'Myntra': 0.96,
    'Nykaa': 1.02,
    'Snapdeal': 0.91,
    'MercadoLibre': 1.0,
    'Daka': 1.04,
    'Multimax Store': 1.02,
  };

  targetStores.forEach((storeName, idx) => {
    const config = STORE_CONFIGS[storeName] || {
      shipping: 'Standard delivery',
      returns: 14,
      rating: 4.5,
      getUrl: (q) => `https://www.google.com/search?q=${encodeURIComponent(storeName + ' ' + q)}`,
    };

    const factor = varianceMap[storeName] || (1 + (idx * 0.02 - 0.03));
    let storePrice = isIndia ? Math.round(basePriceUSD * rateUSDToINR * factor) : Math.round(basePriceUSD * factor * 100) / 100;
    let originalPrice = isIndia ? Math.round(storePrice * 1.18) : Math.round(storePrice * 1.15 * 100) / 100;

    // Add coupon on certain stores
    let coupon = null;
    if (idx % 2 === 1) {
      coupon = storeName === 'Amazon' ? 'SAVE5ONAMZ' : (storeName === 'Best Buy' ? 'BESTBUY10' : 'DEALEXTRA');
    }

    // Pick store-specific item variant if generic search
    let itemName = baseName;
    let itemImage = baseImage;
    if (catDef && catDef.models && catDef.models.length > 0 && query.trim().split(/\s+/).length <= 2) {
      const model = catDef.models[idx % catDef.models.length];
      itemName = model.name;
      itemImage = model.image;
      if (model.price) {
        storePrice = isIndia ? Math.round(model.price * rateUSDToINR * factor) : Math.round(model.price * factor * 100) / 100;
        originalPrice = isIndia ? Math.round(storePrice * 1.18) : Math.round(storePrice * 1.15 * 100) / 100;
      }
    }

    results.push({
      store: storeName,
      name: itemName,
      price: storePrice,
      originalPrice: originalPrice,
      currency: currency,
      inStock: true,
      rating: config.rating || 4.6,
      image: itemImage,
      url: config.getUrl(query, country),
      shipping: config.shipping || 'Fast Delivery',
      returnDays: config.returns || 30,
      coupon: coupon,
      isSynthesized: true,
      scrapedAt: new Date().toISOString()
    });
  });

  return results.sort((a, b) => a.price - b.price);
}

module.exports = {
  synthesizeResults,
  findCatalogMatch,
  detectCategory,
  STORE_CONFIGS,
  CATEGORY_DEFINITIONS
};
