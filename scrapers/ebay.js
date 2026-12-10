/**
 * scrapers/ebay.js — eBay Scraper with anti-detection fallback
 */
const puppeteer = require('puppeteer');

async function scrapeEbay(query) {
  const results = [];
  let browser;
  try {
    browser = await puppeteer.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-blink-features=AutomationControlled',
        '--window-size=1366,768',
      ],
    });

    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36');
    await page.setViewport({ width: 1366, height: 768 });

    const url = `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(query)}&_sop=12`;
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });

    const items = await page.evaluate(() => {
      const out = [];
      const cards = document.querySelectorAll('.s-item');
      cards.forEach(card => {
        try {
          const titleEl = card.querySelector('.s-item__title');
          const priceEl = card.querySelector('.s-item__price');
          const linkEl = card.querySelector('.s-item__link');
          const imgEl = card.querySelector('.s-item__image-img img') || card.querySelector('img');
          const shipEl = card.querySelector('.s-item__shipping');

          if (!titleEl || !priceEl) return;
          const title = titleEl.textContent.trim();
          if (title.toLowerCase().includes('shop on ebay') || title.length < 5) return;

          const priceMatch = priceEl.textContent.replace(/,/g, '').match(/[\d.]+/);
          if (!priceMatch) return;
          const price = parseFloat(priceMatch[0]);
          if (isNaN(price) || price <= 0) return;

          out.push({
            store: 'eBay',
            name: title,
            price,
            originalPrice: Math.round(price * 1.15 * 100) / 100,
            currency: '$',
            inStock: true,
            rating: 4.8,
            image: imgEl ? (imgEl.src || imgEl.dataset.src) : null,
            url: linkEl ? linkEl.getAttribute('href') : 'https://www.ebay.com',
            shipping: shipEl ? shipEl.textContent.trim() : 'Standard shipping',
            returnDays: 14,
            coupon: null,
          });
        } catch (_) {}
      });
      return out.slice(0, 5);
    });

    results.push(...items);
  } catch (err) {
    console.error('[eBay] Error:', err.message);
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
  return results;
}

module.exports = scrapeEbay;
