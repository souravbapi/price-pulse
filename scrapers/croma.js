/**
 * scrapers/croma.js — Croma scraper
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

async function scrapeCroma(query) {
  const results = [];
  try {
    const url  = `https://www.croma.com/searchB?q=${encodeURIComponent(query)}%3Arelevance&langCode=en`;
    const html = await fetchHtml(url);
    const $    = cheerio.load(html);

    $('li.product-item').slice(0, 5).each((_, card) => {
      try {
        const name     = $(card).find('h3.product-title a').text().trim()
                      || $(card).find('a.product-title').text().trim();
        const priceStr = $(card).find('span.amount').first().text().replace(/[₹,\s]/g, '');
        const origStr  = $(card).find('del span.amount').text().replace(/[₹,\s]/g, '');
        const imgSrc   = $(card).find('img.product-img').attr('data-src')
                      || $(card).find('img.product-img').attr('src');
        const linkHref = $(card).find('a.product-title').attr('href')
                      || $(card).find('h3.product-title a').attr('href');
        const price    = parseFloat(priceStr);
        const origPrice = parseFloat(origStr) || price;

        if (!name || isNaN(price)) return;

        results.push({
          store:         'Croma',
          name,
          price,
          originalPrice: origPrice,
          currency:      '₹',
          inStock:       true,
          rating:        null,
          image:         imgSrc || null,
          url:           linkHref ? `https://www.croma.com${linkHref}` : 'https://www.croma.com',
          shipping:      'Free delivery on orders above ₹1000',
          returnDays:    7,
          coupon:        null,
        });
      } catch (_) {}
    });
  } catch (err) {
    console.error('[Croma] Error:', err.message);
  }
  return results;
}

module.exports = scrapeCroma;
