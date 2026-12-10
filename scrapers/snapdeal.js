/**
 * scrapers/snapdeal.js — Snapdeal scraper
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

async function scrapeSnapdeal(query) {
  const results = [];
  try {
    const url  = `https://www.snapdeal.com/search?keyword=${encodeURIComponent(query)}&santizedkeyword=&category=&categoryId=&sort=plrty&prod=42&discount=&rating=&priceTo=&priceFrom=&prefetch=false&q=false&fetchCount=12`;
    const html = await fetchHtml(url);
    const $    = cheerio.load(html);

    $('div.product-tuple-listing').slice(0, 5).each((_, card) => {
      try {
        const name     = $(card).find('p.product-title').text().trim();
        const priceStr = $(card).find('span.product-price').text().replace(/[₹,\s]/g, '');
        const origStr  = $(card).find('span.product-desc-price').text().replace(/[₹,\s]/g, '');
        const imgSrc   = $(card).find('img.product-image').attr('src');
        const linkHref = $(card).find('a.dp-widget-link').attr('href');
        const ratingTxt= $(card).find('div.filled-stars').attr('style');
        const price    = parseFloat(priceStr);
        const origPrice = parseFloat(origStr) || price;

        if (!name || isNaN(price)) return;

        // Parse rating from width style (width: 60% => 3/5)
        let rating = null;
        if (ratingTxt) {
          const match = ratingTxt.match(/width:\s*([\d.]+)%/);
          if (match) rating = Math.round((parseFloat(match[1]) / 20) * 10) / 10;
        }

        results.push({
          store:         'Snapdeal',
          name,
          price,
          originalPrice: origPrice,
          currency:      '₹',
          inStock:       true,
          rating,
          image:         imgSrc || null,
          url:           linkHref || 'https://www.snapdeal.com',
          shipping:      'Free shipping on eligible orders',
          returnDays:    7,
          coupon:        null,
        });
      } catch (_) {}
    });
  } catch (err) {
    console.error('[Snapdeal] Error:', err.message);
  }
  return results;
}

module.exports = scrapeSnapdeal;
