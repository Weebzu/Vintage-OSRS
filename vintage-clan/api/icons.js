const fetch = require('node-fetch');
const USER_AGENT = require('./_lib/user-agent');

// Special:FilePath follows the wiki's file redirects (e.g. stackable items whose plain name points at a quantity image)
const WIKI = 'https://oldschool.runescape.wiki/w/Special:FilePath/';
const TEMPLE = 'https://templeosrs.com';

function sourceUrl({ wiki, temple }) {
  if (wiki && wiki.length <= 100) return WIKI + encodeURIComponent(wiki.replace(/ /g, '_')) + '.png';
  if (temple && /^\/[\w\/. %-]{1,150}$/.test(temple)) return TEMPLE + encodeURI(temple);
  return null;
}

// Fallback for icons not stored in /icons: fetched once, then served from Vercel's CDN for a month.
module.exports = async (req, res) => {
  const url = sourceUrl(req.query);
  if (!url) return res.status(404).send('Not found');

  try {
    const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    const contentType = response.headers.get('content-type') || '';
    if (!response.ok || !contentType.startsWith('image/')) {
      res.setHeader('Cache-Control', 'public, s-maxage=86400');
      return res.status(404).send('Not found');
    }
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=2592000, stale-while-revalidate=2592000');
    res.send(await response.buffer());
  } catch (err) {
    res.status(502).send('Could not fetch icon');
  }
};
