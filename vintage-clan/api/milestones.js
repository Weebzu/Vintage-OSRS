const fetch = require('node-fetch');

const supabase = require('./_lib/supabase');
const USER_AGENT = require('./_lib/user-agent');
const { rsnKey, rsnList } = require('./_lib/rsn');

const GROUP_ID = 778;
const CACHE_KEY = 'milestones-v3';
const METRIC_ALIASES = {
  'the nightmare': 'nightmare',
  runecraft: 'runecrafting',
  'tombs of amascut: expert mode': 'tombs_of_amascut_expert',
  "kree'arra": 'kreearra',
  "k'ril tsutsaroth": 'kril_tsutsaroth',
};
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

// Boss, skill and EHB icons are stored in /icons/metrics; Temple's icon is the fallback
function metricIcon(m) {
  const skill = (m.Skill || '').toLowerCase();
  return `/icons/metrics/${METRIC_ALIASES[skill] || skill.replace(/'/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')}.png`;
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=10800, stale-while-revalidate=86400');

  const players = new Set(rsnList(req.query.players).map(rsnKey));
  const pick = (items) => players.size ? items.filter((m) => players.has(rsnKey(m.username || ''))) : items.slice(0, 50);

  const cached = await readCache();
  if (cached) return res.status(200).json(pick(cached));

  try {
    const url = `https://templeosrs.com/api/group_achievements.php?id=${GROUP_ID}&limit=200`;
    const r = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    if (!r.ok) throw new Error(`TempleOSRS ${r.status}`);

    const json = await r.json();
    const items = Object.values(json?.data || {}).map(m => ({
      username:  m.Username,
      date:      m.Date,
      skill:     m.Skill,
      milestone: m.Milestone,
      type:      m.Type,
      xp:        m.Xp,
      icon:      metricIcon(m),
      fallback:  m.Icon ? `/api/icons?temple=${encodeURIComponent(m.Icon)}` : null,
    }));

    await writeCache(items);
    res.status(200).json(pick(items));
  } catch (err) {
    console.error('Milestones error:', err.message);
    const stale = await readCache().catch(() => null);
    if (stale) return res.status(200).json(pick(stale));
    res.status(502).json({ error: err.message });
  }
};
