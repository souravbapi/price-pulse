/**
 * scrapers/myntra.js — Myntra scraper (fashion-focused)
 */
const puppeteer = require('puppeteer');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36';

async function scrapeMyntra(query) {
  const results = [];
  let browser;
  try {
    browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    });
    const page = await browser.newPage();
    await page.setUserAgent(UA);
    await page.setViewport({ width: 1366, height: 768 });
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => false });
    });

    const slug = query.toLowerCase().replace(/\s+/g, '-');
    const url  = `https://www.myntra.com/${encodeURIComponent(slug)}`;
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForSelector('.product-base', { timeout: 8000 }).catch(() => {});

    const items = await page.evaluate(() => {
      const cards = document.querySelectorAll('.product-base');
      const out = [];
      cards.forEach(card => {
        try {
          const nameEl   = card.querySelector('.product-product') || card.querySelector('.product-brand');
          const brandEl  = card.querySelector('.product-brand');
          const priceEl  = card.querySelector('.product-discountedPrice') || card.querySelector('.product-price');
          const origEl   = card.querySelector('.product-strike');
          const imgEl    = card.querySelector('img.img-responsive');
          const linkEl   = card.closest('a');

          if (!nameEl || !priceEl) return;

          const priceStr = priceEl.textContent.replace(/[₹Rs.,\s]/g, '').trim();
          const origStr  = origEl ? origEl.textContent.replace(/[₹Rs.,\s]/g, '').trim() : priceStr;
          const price    = parseFloat(priceStr);
          const origPrice = parseFloat(origStr);

          if (isNaN(price)) return;

          const fullName = brandEl ? `${brandEl.textContent.trim()} ${nameEl.textContent.trim()}` : nameEl.textContent.trim();

          out.push({
            store:         'Myntra',
            name:          fullName,
            price,
            originalPrice: origPrice || price,
            currency:      '₹',
            inStock:       true,
            rating:        null,
            image:         imgEl ? imgEl.src : null,
            url:           linkEl ? 'https://www.myntra.com' + linkEl.getAttribute('href') : 'https://www.myntra.com',
            shipping:      'Free Delivery on orders above ₹499',
            returnDays:    30,
            coupon:        null,
          });
        } catch (_) {}
      });
      return out.slice(0, 5);
    });

    results.push(...items);
  } catch (err) {
    console.error('[Myntra] Error:', err.message);
  } finally {
    if (browser) await browser.close();
  }
  return results;
}

module.exports = scrapeMyntra;
