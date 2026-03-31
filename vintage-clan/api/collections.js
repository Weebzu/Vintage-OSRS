const fetch = require('node-fetch');

const GROUP_ID = 778;
const CACHE_TTL = 3 * 60 * 1000;
let cache = { data: null, timestamp: 0 };

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=180');

  if (cache.data && Date.now() - cache.timestamp < CACHE_TTL) {
    return res.status(200).json(cache.data);
  }

  try {
    const url = `https://templeosrs.com/api/collection-log/group_recent_items.php?group=${GROUP_ID}&limit=50`;
    const r = await fetch(url, { headers: { 'User-Agent': 'VintageClanWebsite/1.0' } });
    if (!r.ok) throw new Error(`TempleOSRS ${r.status}`);

    const json = await r.json();
    const items = Object.values(json?.data || {}).map(m => ({
      id:       m.id,
      name:     m.name,
      player:   m.player_name_with_capitalization || m.player,
      date:     m.date,
      notable:  m.notable_item === true || m.notable_item === 'true',
      icon:     `https://oldschool.runescape.wiki/images/thumb/${encodeURIComponent(m.name?.replace(/ /g,'_'))}.png/40px-${encodeURIComponent(m.name?.replace(/ /g,'_'))}.png`,
    }));

    cache = { data: items, timestamp: Date.now() };
    res.status(200).json(items);
  } catch (err) {
    console.error('Collections error:', err.message);
    if (cache.data) return res.status(200).json(cache.data);
    res.status(502).json({ error: err.message });
  }
};
