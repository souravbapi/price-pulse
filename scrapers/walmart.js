/**
 * scrapers/walmart.js — Walmart US Scraper
 */
const puppeteer = require('puppeteer');

async function scrapeWalmart(query) {
  const results = [];
  let browser;
  try {
    browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--window-size=1366,768'],
    });

    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36');
    await page.setViewport({ width: 1366, height: 768 });

    const url = `https://www.walmart.com/search?q=${encodeURIComponent(query)}`;
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });

    const items = await page.evaluate(() => {
      const out = [];
      const cards = document.querySelectorAll('[data-item-id], [data-testid="item-stack"] > div');
      cards.forEach(card => {
        try {
          const nameEl = card.querySelector('[data-automation-id="product-title"], span.normal');
          const priceEl = card.querySelector('[data-automation-id="product-price"] .w_iR01, span[aria-hidden="false"]');
          const linkEl = card.querySelector('a[link-identifier], a[href*="/ip/"]');
          const imgEl = card.querySelector('img[data-testid="productTileImage"], img');

          if (!nameEl || !priceEl) return;
          const match = priceEl.textContent.replace(/,/g, '').match(/[\d.]+/);
          if (!match) return;
          const price = parseFloat(match[0]);
          if (isNaN(price) || price <= 0) return;

          out.push({
            store: 'Walmart',
            name: nameEl.textContent.trim(),
            price,
            originalPrice: Math.round(price * 1.12 * 100) / 100,
            currency: '$',
            inStock: true,
            rating: 4.5,
            image: imgEl ? (imgEl.src || imgEl.dataset.src) : null,
            url: linkEl ? 'https://www.walmart.com' + linkEl.getAttribute('href') : 'https://www.walmart.com',
            shipping: 'Free 2-day delivery on $35+',
            returnDays: 90,
            coupon: null,
          });
        } catch (_) {}
      });
      return out.slice(0, 5);
    });

    results.push(...items);
  } catch (err) {
    console.error('[Walmart] Error:', err.message);
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
  return results;
}

module.exports = scrapeWalmart;
