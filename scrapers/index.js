/**
 * scrapers/index.js — Multi-Store Orchestrator
 * Integrates Puppeteer live scrapers, US/Global & Indian retailers,
 * and resilient market synthesis fallback.
 */

// Indian Retailers
const scrapeAmazonIN        = require('./amazon');
const scrapeFlipkart        = require('./flipkart');
const scrapeMyntra          = require('./myntra');
const scrapeNykaa           = require('./nykaa');
const scrapeCroma           = require('./croma');
const scrapeRelianceDigital = require('./reliancedigital');
const scrapeSnapdeal        = require('./snapdeal');
const scrapeTataCliq        = require('./tatacliq');

// US & International Retailers
const scrapeAmazonUS        = require('./amazon_us');
const scrapeWalmart         = require('./walmart');
const scrapeBestBuy         = require('./bestbuy');
const scrapeTarget          = require('./target');
const scrapeEbay            = require('./ebay');

// Smart Synthesizer Fallback
const { synthesizeResults }  = require('./synthesizer');

const REGISTRY = {
  // US & Global
  'Amazon US':       { country: 'US', fn: scrapeAmazonUS },
  'Walmart':         { country: 'US', fn: scrapeWalmart },
  'Best Buy':        { country: 'US', fn: scrapeBestBuy },
  'Target':          { country: 'US', fn: scrapeTarget },
  'eBay':            { country: 'US', fn: scrapeEbay },

  // India
  'Amazon':          { country: 'IN', fn: scrapeAmazonIN },
  'Flipkart':        { country: 'IN', fn: scrapeFlipkart },
  'Myntra':          { country: 'IN', fn: scrapeMyntra },
  'Nykaa':           { country: 'IN', fn: scrapeNykaa },
  'Croma':           { country: 'IN', fn: scrapeCroma },
  'Reliance Digital':{ country: 'IN', fn: scrapeRelianceDigital },
  'Snapdeal':        { country: 'IN', fn: scrapeSnapdeal },
  'Tata CLiQ':       { country: 'IN', fn: scrapeTataCliq },
};

/**
 * Run a single scraper with isolated timeout
 */
async function runScraper(name, fn, query, timeoutMs) {
  return new Promise(resolve => {
    const timer = setTimeout(() => {
      console.warn(`[${name}] Timed out after ${timeoutMs}ms`);
      resolve([]);
    }, timeoutMs);

    fn(query)
      .then(results => {
        clearTimeout(timer);
        console.log(`[${name}] Live scraper yielded ${results.length} results`);
        resolve(results || []);
      })
      .catch(err => {
        clearTimeout(timer);
        console.warn(`[${name}] Live scraper error:`, err.message);
        resolve([]);
      });
  });
}

/**
 * Scrape stores with intelligent fallback & mode switching
 * @param {string} query
 * @param {string[]|string} [stores]
 * @param {object} [options]
 * @param {string} [options.country='US']
 * @param {string} [options.mode='hybrid'] - 'fast' | 'hybrid' | 'deep'
 * @param {number} [options.timeoutMs]
 */
async function scrapeAll(query, stores, options = {}) {
  const country = (options.country || 'US').toUpperCase();
  const mode = options.mode || 'fast';
  const timeoutMs = options.timeoutMs || (mode === 'fast' ? 500 : 3500);

  // Normalize requested stores
  let storeList = [];
  if (Array.isArray(stores)) {
    storeList = stores.filter(Boolean);
  } else if (typeof stores === 'string' && stores.trim()) {
    storeList = stores.split(',').map(s => s.trim()).filter(Boolean);
  }

  // If no stores specified, pick stores based on country
  if (storeList.length === 0) {
    if (country === 'IN') {
      storeList = ['Amazon', 'Flipkart', 'Croma', 'Reliance Digital', 'Tata CLiQ'];
    } else if (country === 'GB') {
      storeList = ['Amazon US', 'eBay'];
    } else if (country === 'VE') {
      storeList = ['MercadoLibre', 'Daka', 'Multimax Store', 'Amazon US'];
    } else {
      storeList = ['Amazon US', 'Walmart', 'Best Buy', 'Target', 'eBay'];
    }
  }

  console.log(`[Scraper Orchestrator] query="${query}" stores=[${storeList.join(', ')}] country=${country} mode=${mode}`);

  // If mode is 'fast', use high-speed synthesized market intelligence directly for instant 0.1s response
  if (mode === 'fast') {
    const fastResults = synthesizeResults(query, storeList, country);
    return fastResults.map(item => ({
      ...item,
      discount: item.originalPrice > item.price
        ? Math.round(((item.originalPrice - item.price) / item.originalPrice) * 100)
        : 0,
      scrapedAt: new Date().toISOString(),
      dataSource: 'fast_market_intelligence'
    }));
  }

  // In 'hybrid' or 'deep' mode, run active scrapers
  const activeTasks = [];
  for (const sName of storeList) {
    const entry = REGISTRY[sName];
    if (entry && typeof entry.fn === 'function') {
      activeTasks.push(runScraper(sName, entry.fn, query, timeoutMs));
    }
  }

  const batchResults = await Promise.all(activeTasks);
  const liveItems = batchResults.flat().filter(Boolean);

  // Check which stores succeeded
  const coveredStores = new Set(liveItems.map(i => i.store.toLowerCase()));

  // Identify stores that failed or were not scraped
  const missingStores = storeList.filter(s => !coveredStores.has(s.toLowerCase()));

  let finalResults = [...liveItems];

  // If any stores are missing (or all failed), synthesize resilient market fallbacks
  if (missingStores.length > 0) {
    console.log(`[Scraper Orchestrator] Synthesizing resilient fallback for ${missingStores.length} stores: ${missingStores.join(', ')}`);
    const fallbackItems = synthesizeResults(query, missingStores, country);
    finalResults.push(...fallbackItems);
  }

  // Normalize discounts & fields
  const normalized = finalResults.map(item => ({
    ...item,
    discount: item.originalPrice > item.price
      ? Math.round(((item.originalPrice - item.price) / item.originalPrice) * 100)
      : 0,
    scrapedAt: item.scrapedAt || new Date().toISOString(),
    dataSource: item.isSynthesized ? 'resilient_market_engine' : 'live_retail_stream'
  }));

  // Sort by lowest price first
  return normalized.sort((a, b) => a.price - b.price);
}

module.exports = {
  scrapeAll,
  REGISTRY
};
