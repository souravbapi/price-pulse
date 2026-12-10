/**
 * history/priceHistory.js
 * Flat-file price history store — saves daily price snapshots per product query.
 */
const fs   = require('fs');
const path = require('path');

const HISTORY_FILE = path.join(__dirname, 'prices.json');
let historyCache = null;
let saveTimer = null;

function loadHistory() {
  if (historyCache) return historyCache;
  try {
    if (fs.existsSync(HISTORY_FILE)) {
      historyCache = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8'));
      return historyCache;
    }
  } catch (_) {}
  historyCache = {};
  return historyCache;
}

function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(async () => {
    saveTimer = null;
    if (!historyCache) return;
    try {
      await fs.promises.writeFile(HISTORY_FILE, JSON.stringify(historyCache, null, 2), 'utf8');
    } catch (err) {
      console.error('[History] Async save failed:', err.message);
    }
  }, 500);
}

/**
 * Record prices for a set of results under a query key.
 * One snapshot per store per day.
 */
function recordPrices(query, results) {
  const history = loadHistory();
  const key     = query.toLowerCase().trim();
  const today   = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

  if (!history[key]) history[key] = {};

  let changed = false;
  results.forEach(item => {
    const storeKey = item.store;
    if (!history[key][storeKey]) history[key][storeKey] = [];

    // Only add one snapshot per day per store
    const alreadyToday = history[key][storeKey].some(h => h.date === today);
    if (!alreadyToday) {
      history[key][storeKey].push({
        date:  today,
        price: item.price,
      });
      // Keep last 30 days
      history[key][storeKey] = history[key][storeKey].slice(-30);
      changed = true;
    }
  });

  if (changed) {
    scheduleSave();
  }
}

/**
 * Get price history for a query.
 * Returns { storeName: [{date, price}, ...], ... }
 */
function getHistory(query) {
  const history = loadHistory();
  const key     = query.toLowerCase().trim();
  return history[key] || {};
}

module.exports = { recordPrices, getHistory };
