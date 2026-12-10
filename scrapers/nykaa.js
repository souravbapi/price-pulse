/**
 * scrapers/nykaa.js — Nykaa scraper (beauty/fashion)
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
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => resolve(data));
    }).on('error', reject);
  });
}

async function scrapeNykaa(query) {
  const results = [];
  try {
    const url  = `https://www.nykaa.com/search/result/?q=${encodeURIComponent(query)}&root=search&searchType=Manual`;
    const html = await fetchHtml(url);
    const $    = cheerio.load(html);

    $('div[class*="productCard"]').slice(0, 5).each((_, card) => {
      try {
        const name      = $(card).find('[class*="productName"]').text().trim();
        const priceStr  = $(card).find('[class*="finalPrice"]').first().text().replace(/[₹,\s]/g, '');
        const origStr   = $(card).find('[class*="mrpPrice"]').first().text().replace(/[₹,\s]/g, '');
        const imgSrc    = $(card).find('img').attr('src');
        const linkHref  = $(card).find('a').attr('href');
        const price     = parseFloat(priceStr);
        const origPrice = parseFloat(origStr) || price;

        if (!name || isNaN(price)) return;

        results.push({
          store:         'Nykaa',
          name,
          price,
          originalPrice: origPrice,
          currency:      '₹',
          inStock:       true,
          rating:        null,
          image:         imgSrc || null,
          url:           linkHref ? `https://www.nykaa.com${linkHref}` : 'https://www.nykaa.com',
          shipping:      'Free delivery on orders above ₹500',
          returnDays:    15,
          coupon:        null,
        });
      } catch (_) {}
    });
  } catch (err) {
    console.error('[Nykaa] Error:', err.message);
  }
  return results;
}

module.exports = scrapeNykaa;
