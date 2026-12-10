/**
 * scrapers/tatacliq.js — Tata CLiQ scraper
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

async function scrapeTataCliq(query) {
  const results = [];
  try {
    const url  = `https://www.tatacliq.com/search/?searchCategory=all&text=${encodeURIComponent(query)}`;
    const html = await fetchHtml(url);
    const $    = cheerio.load(html);

    $('div[class*="ProductModule"]').slice(0, 5).each((_, card) => {
      try {
        const name     = $(card).find('[class*="productTitle"]').text().trim()
                      || $(card).find('[class*="ProductModule__name"]').text().trim();
        const priceStr = $(card).find('[class*="discountedPrice"]').first().text().replace(/[₹,\s]/g, '')
                      || $(card).find('[class*="Price"]').first().text().replace(/[₹,\s]/g, '');
        const origStr  = $(card).find('[class*="originalPrice"]').first().text().replace(/[₹,\s]/g, '');
        const imgSrc   = $(card).find('img').attr('src') || $(card).find('img').attr('data-src');
        const linkHref = $(card).find('a').attr('href');
        const price    = parseFloat(priceStr);
        const origPrice = parseFloat(origStr) || price;

        if (!name || isNaN(price)) return;

        results.push({
          store:         'Tata CLiQ',
          name,
          price,
          originalPrice: origPrice,
          currency:      '₹',
          inStock:       true,
          rating:        null,
          image:         imgSrc || null,
          url:           linkHref ? `https://www.tatacliq.com${linkHref}` : 'https://www.tatacliq.com',
          shipping:      'Free delivery on most products',
          returnDays:    14,
          coupon:        null,
        });
      } catch (_) {}
    });
  } catch (err) {
    console.error('[TataCliq] Error:', err.message);
  }
  return results;
}

module.exports = scrapeTataCliq;
