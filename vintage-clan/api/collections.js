const fetch = require('node-fetch');

const supabase = require('./_lib/supabase');
const USER_AGENT = require('./_lib/user-agent');
const { cleanRsn, rsnKey } = require('./_lib/rsn');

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

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=10800, stale-while-revalidate=86400');

  if (req.query.player) return playerItems(cleanRsn(req.query.player), res);

  const cached = await readCache();
  if (cached) return res.status(200).json(cached);

  try {
    const url = `https://templeosrs.com/api/collection-log/group_recent_items.php?group=${GROUP_ID}&limit=50`;
    const r = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    if (!r.ok) throw new Error(`TempleOSRS ${r.status}`);

    const json = await r.json();
    const items = Object.values(json?.data || {}).map(m => ({
      id:      m.id,
      name:    m.name,
      player:  m.player_name_with_capitalization || m.player,
      date:    m.date,
      notable: m.notable_item === true || m.notable_item === 'true',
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

async function playerItems(player, res) {
  const key = `clogs:${rsnKey(player)}`;
  const { data: hit } = await supabase.from('api_cache').select('data, cached_at').eq('key', key).single();
  if (hit && Date.now() - new Date(hit.cached_at).getTime() < CACHE_TTL_MS) return res.status(200).json(hit.data);
  try {
    const url = `https://templeosrs.com/api/collection-log/player_recent_items.php?player=${encodeURIComponent(player)}&count=10`;
    const r = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    if (!r.ok) throw new Error(`TempleOSRS ${r.status}`);
    const json = await r.json();
    const items = Object.values(json?.data || {}).map(m => ({ name: m.name, date: m.date }));
    await supabase.from('api_cache').upsert({ key, data: items, cached_at: new Date().toISOString() });
    res.status(200).json(items);
  } catch (err) {
    console.error('Player collections error:', err.message);
    res.status(200).json(hit ? hit.data : []);
  }
}
