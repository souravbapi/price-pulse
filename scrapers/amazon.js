/**
 * scrapers/amazon.js — Amazon.in scraper (enhanced anti-detection)
 */
const puppeteer = require('puppeteer');

const UAS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36 Edg/123.0.0.0',
];
const randomUA = () => UAS[Math.floor(Math.random() * UAS.length)];
const sleep    = ms => new Promise(r => setTimeout(r, ms));

async function scrapeAmazon(query) {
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
        '--disable-features=IsolateOrigins,site-per-process',
        '--window-size=1366,768',
      ],
    });

    const page = await browser.newPage();
    const ua   = randomUA();
    await page.setUserAgent(ua);
    await page.setViewport({ width: 1366, height: 768 });
    await page.setExtraHTTPHeaders({
      'Accept-Language':           'en-IN,en;q=0.9',
      'Accept':                    'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
      'Accept-Encoding':           'gzip, deflate, br',
      'Upgrade-Insecure-Requests': '1',
      'Sec-Fetch-Dest':            'document',
      'Sec-Fetch-Mode':            'navigate',
      'Sec-Fetch-Site':            'none',
      'Sec-Fetch-User':            '?1',
    });

    // Thorough anti-detection overrides
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'webdriver',   { get: () => undefined });
      Object.defineProperty(navigator, 'plugins',     { get: () => [1, 2, 3] });
      Object.defineProperty(navigator, 'languages',   { get: () => ['en-IN', 'en'] });
      Object.defineProperty(navigator, 'platform',    { get: () => 'Win32' });
      window.chrome = { runtime: {} };
    });

    const url = `https://www.amazon.in/s?k=${encodeURIComponent(query)}&language=en_IN`;
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 25000 });
    await sleep(1500 + Math.random() * 1000);

    // Check for CAPTCHA / robot check
    const title = await page.title();
    if (title.toLowerCase().includes('robot') || title.toLowerCase().includes('captcha')) {
      console.warn('[Amazon] CAPTCHA detected, skipping');
      return [];
    }

    await page.waitForSelector('[data-component-type="s-search-result"]', { timeout: 12000 }).catch(() => {});

    const items = await page.evaluate(() => {
      const cards = document.querySelectorAll('[data-component-type="s-search-result"]');
      const out   = [];
      cards.forEach(card => {
        try {
          const nameEl   = card.querySelector('h2 a span');
          const priceEl  = card.querySelector('.a-price .a-offscreen');
          const origEl   = card.querySelector('.a-price.a-text-price .a-offscreen');
          const ratingEl = card.querySelector('.a-icon-alt');
          const imgEl    = card.querySelector('img.s-image');
          const linkEl   = card.querySelector('h2 a');
          const stockEl  = card.querySelector('.s-item-status');

          if (!nameEl || !priceEl) return;

          const priceStr  = priceEl.textContent.replace(/[₹,\s]/g, '').trim();
          const origStr   = origEl  ? origEl.textContent.replace(/[₹,\s]/g, '').trim() : priceStr;
          const ratingStr = ratingEl ? ratingEl.textContent.match(/[\d.]+/)?.[0] : null;
          const price     = parseFloat(priceStr);
          const origPrice = parseFloat(origStr);

          if (isNaN(price) || price <= 0) return;

          out.push({
            store:         'Amazon',
            name:          nameEl.textContent.trim(),
            price,
            originalPrice: origPrice || price,
            currency:      '₹',
            inStock:       !stockEl,
            rating:        ratingStr ? parseFloat(ratingStr) : null,
            image:         imgEl  ? (imgEl.src || imgEl.dataset.src) : null,
            url:           linkEl ? 'https://www.amazon.in' + linkEl.getAttribute('href') : 'https://www.amazon.in',
            shipping:      'Free delivery on eligible orders',
            returnDays:    10,
            coupon:        null,
          });
        } catch (_) {}
      });
      return out.slice(0, 6);
    });

    results.push(...items);
    console.log(`[Amazon] Found ${results.length} results`);
  } catch (err) {
    console.error('[Amazon] Error:', err.message);
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
  return results;
}

module.exports = scrapeAmazon;
