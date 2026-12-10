/**
 * scrapers/bestbuy.js — Best Buy US Scraper
 */
const puppeteer = require('puppeteer');

async function scrapeBestBuy(query) {
  const results = [];
  let browser;
  try {
    browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    });

    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36');

    const url = `https://www.bestbuy.com/site/searchpage.jsp?st=${encodeURIComponent(query)}`;
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });

    const items = await page.evaluate(() => {
      const out = [];
      const cards = document.querySelectorAll('li.sku-item');
      cards.forEach(card => {
        try {
          const nameEl = card.querySelector('.sku-title a, .sku-header a');
          const priceEl = card.querySelector('.priceView-customer-price span, .pricing-price__customer-price');
          const origEl = card.querySelector('.pricing-price__regular-price');
          const imgEl = card.querySelector('.product-image img, img.primary-image');
          const ratingEl = card.querySelector('.c-ratings-reviews p.visually-hidden');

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

          let rating = 4.7;
          if (ratingEl) {
            const rm = ratingEl.textContent.match(/[\d.]+/);
            if (rm) rating = parseFloat(rm[0]);
          }

          out.push({
            store: 'Best Buy',
            name: nameEl.textContent.trim(),
            price,
            originalPrice: Math.max(price, origPrice),
            currency: '$',
            inStock: true,
            rating,
            image: imgEl ? (imgEl.src || imgEl.dataset.src) : null,
            url: nameEl.getAttribute('href') ? 'https://www.bestbuy.com' + nameEl.getAttribute('href') : 'https://www.bestbuy.com',
            shipping: 'Free next-day shipping',
            returnDays: 15,
            coupon: null,
          });
        } catch (_) {}
      });
      return out.slice(0, 5);
    });

    results.push(...items);
  } catch (err) {
    console.error('[Best Buy] Error:', err.message);
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
  return results;
}

module.exports = scrapeBestBuy;
