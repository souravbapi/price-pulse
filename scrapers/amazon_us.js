/**
 * scrapers/amazon_us.js — Amazon.com (US) Scraper
 */
const puppeteer = require('puppeteer');

const UAS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
];
const randomUA = () => UAS[Math.floor(Math.random() * UAS.length)];
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function scrapeAmazonUS(query) {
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
    await page.setUserAgent(randomUA());
    await page.setViewport({ width: 1366, height: 768 });
    await page.setExtraHTTPHeaders({
      'Accept-Language': 'en-US,en;q=0.9',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    });

    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
      window.chrome = { runtime: {} };
    });

    const url = `https://www.amazon.com/s?k=${encodeURIComponent(query)}`;
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await sleep(1000);

    const title = await page.title();
    if (title.toLowerCase().includes('robot') || title.toLowerCase().includes('captcha')) {
      console.warn('[Amazon US] CAPTCHA detected');
      return [];
    }

    await page.waitForSelector('[data-component-type="s-search-result"]', { timeout: 8000 }).catch(() => {});

    const items = await page.evaluate(() => {
      const cards = document.querySelectorAll('[data-component-type="s-search-result"]');
      const out = [];
      cards.forEach(card => {
        try {
          const nameEl = card.querySelector('h2 a span');
          const priceWhole = card.querySelector('.a-price .a-price-whole');
          const priceFraction = card.querySelector('.a-price .a-price-fraction');
          const origEl = card.querySelector('.a-price.a-text-price .a-offscreen');
          const ratingEl = card.querySelector('.a-icon-alt');
          const imgEl = card.querySelector('img.s-image');
          const linkEl = card.querySelector('h2 a');

          if (!nameEl || !priceWhole) return;

          const pStr = `${priceWhole.textContent.replace(/[,.]/g, '')}.${priceFraction ? priceFraction.textContent : '00'}`.trim();
          const price = parseFloat(pStr);
          if (isNaN(price) || price <= 0) return;

          let origPrice = price;
          if (origEl) {
            const oStr = origEl.textContent.replace(/[$,\s]/g, '').trim();
            const op = parseFloat(oStr);
            if (!isNaN(op) && op > price) origPrice = op;
          }

          const ratingStr = ratingEl ? ratingEl.textContent.match(/[\d.]+/)?.[0] : null;

          out.push({
            store: 'Amazon',
            name: nameEl.textContent.trim(),
            price,
            originalPrice: origPrice,
            currency: '$',
            inStock: true,
            rating: ratingStr ? parseFloat(ratingStr) : 4.6,
            image: imgEl ? (imgEl.src || imgEl.dataset.src) : null,
            url: linkEl ? (linkEl.getAttribute('href').startsWith('http') ? linkEl.getAttribute('href') : 'https://www.amazon.com' + linkEl.getAttribute('href')) : 'https://www.amazon.com',
            shipping: 'Free delivery with Prime',
            returnDays: 30,
            coupon: null,
          });
        } catch (_) {}
      });
      return out.slice(0, 5);
    });

    results.push(...items);
  } catch (err) {
    console.error('[Amazon US] Error:', err.message);
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
  return results;
}

module.exports = scrapeAmazonUS;
