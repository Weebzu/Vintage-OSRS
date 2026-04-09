const fetch = require('node-fetch');
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

const GROUP_ID = 778;
const CACHE_KEY = 'collections';
const CACHE_TTL_MS = 3 * 60 * 60 * 1000; // 3 hours

let memCache = { data: null, timestamp: 0 };

async function readCache() {
  if (memCache.data && Date.now() - memCache.timestamp < CACHE_TTL_MS) return memCache.data;
  const { data } = await supabase.from('api_cache').select('data, cached_at').eq('key', CACHE_KEY).single();
  if (data && Date.now() - new Date(data.cached_at).getTime() < CACHE_TTL_MS) {
    memCache = { data: data.data, timestamp: new Date(data.cached_at).getTime() };
    return data.data;
  }
  return null;
}

async function writeCache(payload) {
  memCache = { data: payload, timestamp: Date.now() };
  await supabase.from('api_cache').upsert({ key: CACHE_KEY, data: payload, cached_at: new Date().toISOString() });
}

// Wiki filenames: spaces→underscores, lowercase content inside parentheses
function normaliseItemName(name) {
  return name
    .replace(/ /g, '_')
    .replace(/\(([^)]+)\)/g, (_, inner) => `(${inner.toLowerCase()})`);
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=10800');

  const cached = await readCache();
  if (cached) return res.status(200).json(cached);

  try {
    const url = `https://templeosrs.com/api/collection-log/group_recent_items.php?group=${GROUP_ID}&limit=50`;
    const r = await fetch(url, { headers: { 'User-Agent': 'VintageClanWebsite/1.0' } });
    if (!r.ok) throw new Error(`TempleOSRS ${r.status}`);

    const json = await r.json();
    const items = Object.values(json?.data || {}).map(m => ({
      id:      m.id,
      name:    m.name,
      player:  m.player_name_with_capitalization || m.player,
      date:    m.date,
      notable: m.notable_item === true || m.notable_item === 'true',
      icon:    m.name ? `https://oldschool.runescape.wiki/w/Special:FilePath/${encodeURIComponent(normaliseItemName(m.name))}.png` : null,
    }));

    await writeCache(items);
    res.status(200).json(items);
  } catch (err) {
    console.error('Collections error:', err.message);
    const stale = await readCache().catch(() => null);
    if (stale) return res.status(200).json(stale);
    res.status(502).json({ error: err.message });
  }
};
