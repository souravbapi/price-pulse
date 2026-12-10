/**
 * scrapers/reliancedigital.js — Reliance Digital scraper
 */
const https = require('https');
const cheerio = require('cheerio');

function fetchHtml(url) {
  return new Promise((resolve, reject) => {
    const opts = {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-IN,en;q=0.9',
      },
    };
    https.get(url, opts, res => {
      let data = '';
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return fetchHtml(res.headers.location).then(resolve).catch(reject);
      }
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => resolve(data));
    }).on('error', reject);
  });
}

async function scrapeRelianceDigital(query) {
  const results = [];
  try {
    const url  = `https://www.reliancedigital.in/search?q=${encodeURIComponent(query)}`;
    const html = await fetchHtml(url);
    const $    = cheerio.load(html);

    $('div.product__list--item, div[class*="product-card"]').slice(0, 5).each((_, card) => {
      try {
        const name     = $(card).find('p.sp__name, [class*="product-name"]').first().text().trim();
        const priceStr = $(card).find('span.TextWeb__Text-sc-1cyx778-0, [class*="selling-price"]').first().text().replace(/[₹,\s]/g, '');
        const origStr  = $(card).find('[class*="mrp"], [class*="strike"]').first().text().replace(/[₹,\s]/g, '');
        const imgSrc   = $(card).find('img').attr('src') || $(card).find('img').attr('data-src');
        const linkHref = $(card).find('a').attr('href');
        const price    = parseFloat(priceStr);
        const origPrice = parseFloat(origStr) || price;

        if (!name || isNaN(price)) return;

        results.push({
          store:         'Reliance Digital',
          name,
          price,
          originalPrice: origPrice,
          currency:      '₹',
          inStock:       true,
          rating:        null,
          image:         imgSrc || null,
          url:           linkHref ? `https://www.reliancedigital.in${linkHref}` : 'https://www.reliancedigital.in',
          shipping:      'Free delivery available',
          returnDays:    10,
          coupon:        null,
        });
      } catch (_) {}
    });
  } catch (err) {
    console.error('[RelianceDigital] Error:', err.message);
  }
  return results;
}

module.exports = scrapeRelianceDigital;
