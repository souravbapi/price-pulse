/**
 * scrapers/flipkart.js — Flipkart scraper (enhanced)
 */
const puppeteer = require('puppeteer');
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function scrapeFlipkart(query) {
  const results = [];
  let browser;
  try {
    browser = await puppeteer.launch({
      headless: true,
      args: [
        '--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
        '--disable-blink-features=AutomationControlled',
        '--window-size=1366,768',
      ],
    });

    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36');
    await page.setViewport({ width: 1366, height: 768 });
    await page.setExtraHTTPHeaders({ 'Accept-Language': 'en-IN,en;q=0.9' });

    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
      Object.defineProperty(navigator, 'languages', { get: () => ['en-IN', 'en'] });
      window.chrome = { runtime: {} };
    });

    const url = `https://www.flipkart.com/search?q=${encodeURIComponent(query)}&otracker=search&marketplace=FLIPKART`;
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 25000 });
    await sleep(1500);

    // Dismiss login popup
    await page.evaluate(() => {
      const btns = document.querySelectorAll('button');
      btns.forEach(b => { if (b.textContent.trim() === '✕' || b.textContent.includes('close')) b.click(); });
    }).catch(() => {});
    await sleep(500);

    // Try multiple selectors for product cards
    const items = await page.evaluate(() => {
      const out = [];
      const SELECTORS = [
        // Grid view (electronics)
        { wrap: 'div[data-id]', name: 'div._4rR01T, div.KzDlHZ, a.s1Q9rs', price: 'div._30jeq3, div.Nx9bqj._4b5DiR, div.Nx9bqj', orig: 'div._3I9_wc, div.yRaY8j', img: 'img._396cs4, img._2r_T1I, img.DByuf4', link: 'a._1fQZEK, a.s1Q9rs, a._2rpwqI, a.CGtC98' },
        // List view / other layouts
        { wrap: 'div._13oc-S', name: 'div._4rR01T, a.s1Q9rs', price: 'div._30jeq3, div.Nx9bqj', orig: 'div._3I9_wc', img: 'img._396cs4', link: 'a._1fQZEK, a.s1Q9rs' },
        // Fashion / other categories  
        { wrap: 'div._1xHGtK', name: 'div._2WkVRV, a._2Kn22P', price: 'div._30jeq3, div._1vC4OE', orig: 'div._3I9_wc', img: 'img._2r_T1I, img._396cs4', link: 'a._2Kn22P, a._1fQZEK' },
      ];

      for (const sel of SELECTORS) {
        const cards = document.querySelectorAll(sel.wrap);
        if (cards.length === 0) continue;

        cards.forEach(card => {
          try {
            const nameEl  = card.querySelector(sel.name);
            const priceEl = card.querySelector(sel.price);
            const origEl  = card.querySelector(sel.orig);
            const imgEl   = card.querySelector(sel.img);
            const linkEl  = card.querySelector(sel.link);

            if (!nameEl || !priceEl) return;

            const priceStr = priceEl.textContent.replace(/[₹,\s]/g, '').trim();
            const origStr  = origEl  ? origEl.textContent.replace(/[₹,\s]/g, '').trim() : priceStr;
            const price    = parseFloat(priceStr);
            const origPrice= parseFloat(origStr);

            if (isNaN(price) || price <= 0) return;

            const href = linkEl ? linkEl.getAttribute('href') : null;

            out.push({
              store:         'Flipkart',
              name:          nameEl.textContent.trim(),
              price,
              originalPrice: origPrice || price,
              currency:      '₹',
              inStock:       true,
              rating:        null,
              image:         imgEl ? (imgEl.src || imgEl.dataset.src) : null,
              url:           href ? (href.startsWith('http') ? href : 'https://www.flipkart.com' + href) : 'https://www.flipkart.com',
              shipping:      'Free Delivery',
              returnDays:    10,
              coupon:        null,
            });
          } catch (_) {}
        });
        if (out.length > 0) break; // Found results with this selector set
      }

      return out.filter(i => i.price > 0).slice(0, 6);
    });

    results.push(...items);
    console.log(`[Flipkart] Found ${results.length} results`);
  } catch (err) {
    console.error('[Flipkart] Error:', err.message);
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
  return results;
}

module.exports = scrapeFlipkart;
