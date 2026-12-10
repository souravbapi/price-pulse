/**
 * scrapers/target.js — Target US Scraper
 */
const puppeteer = require('puppeteer');

async function scrapeTarget(query) {
  const results = [];
  let browser;
  try {
    browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    });

    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36');

    const url = `https://www.target.com/s?searchTerm=${encodeURIComponent(query)}`;
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });

    const items = await page.evaluate(() => {
      const out = [];
      const cards = document.querySelectorAll('[data-test="@web/ProductCard/body"]');
      cards.forEach(card => {
        try {
          const nameEl = card.querySelector('a[data-test="product-title"]');
          const priceEl = card.querySelector('[data-test="current-price"]');
          const origEl = card.querySelector('[data-test="comparison-price"]');
          const imgEl = card.querySelector('picture img');

          if (!nameEl || !priceEl) return;
          const match = priceEl.textContent.replace(/,/g, '').match(/[\d.]+/);
          if (!match) return;
          const price = parseFloat(match[0]);
          if (isNaN(price) || price <= 0) return;

          let origPrice = price;
          if (origEl) {
            const om = origEl.textContent.replace(/,/g, '').match(/[\d.]+/);
            if (om) origPrice = parseFloat(om[0]) || price;
          }

          out.push({
            store: 'Target',
            name: nameEl.textContent.trim(),
            price,
            originalPrice: Math.max(price, origPrice),
            currency: '$',
            inStock: true,
            rating: 4.6,
            image: imgEl ? (imgEl.src || imgEl.dataset.src) : null,
            url: nameEl.getAttribute('href') ? 'https://www.target.com' + nameEl.getAttribute('href') : 'https://www.target.com',
            shipping: 'Free 2-day delivery on $35+ or with RedCard',
            returnDays: 90,
            coupon: null,
          });
        } catch (_) {}
      });
      return out.slice(0, 5);
    });

    results.push(...items);
  } catch (err) {
    console.error('[Target] Error:', err.message);
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
  return results;
}

module.exports = scrapeTarget;
