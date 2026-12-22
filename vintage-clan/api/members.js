const fetch = require('node-fetch');

const supabase = require('./_lib/supabase');
const USER_AGENT = require('./_lib/user-agent');

const TEMPLE_GROUP_ID = 778;
const WOM_GROUP_ID = 5313;
const CACHE_KEY = 'members';
const CACHE_TTL_MS = 3 * 60 * 60 * 1000; // 3 hours

// In-memory fallback for same-instance repeat hits
let memCache = { data: null, timestamp: 0 };

async function readCache() {
  if (memCache.data && Date.now() - memCache.timestamp < CACHE_TTL_MS) {
    return memCache.data;
  }
  const { data } = await supabase
    .from('api_cache')
    .select('data, cached_at')
    .eq('key', CACHE_KEY)
    .single();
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

// Temple's boss list follows the hiscores, so a new boss appears here without a code change.
const NOT_BOSSES = /ehb|ehp|clue|bounty|last man|league|soul wars|rifts|glory|pvp|collections/i;
function bossKcs(b) {
  return Object.fromEntries(Object.entries(b)
    .filter(([name, kc]) => !NOT_BOSSES.test(name) && Number.isFinite(Number(kc)))
    .map(([name, kc]) => [name, Math.max(parseInt(kc, 10) || 0, 0)]));
}

const BOT_RANKS = {
  'new member': 'corporal', 'full member': 'sergeant', senior: 'colonel',
  veteran: 'marshal', elder: 'lieutenant', champion: 'captain',
};
// Butterbot's rank replaces these in-game member ranks. Any other in-game rank (Staff, Events Team, or the rank
// a Boss of the Week or event winner picked for the week) is kept.
const LADDER = new Set(['member', 'corporal', 'sergeant', 'colonel', 'marshal', 'lieutenant', 'captain']);

const rsnKey = name => name.toLowerCase().replace(/[\s_-]+/g, ' ').trim();

async function withClanData(members) {
  const [{ data: accounts }, { data: alts }, { data: siteAlts }, { data: butterbot }] = await Promise.all([
    supabase.from('member_accounts').select('rsn, discord_user_id').not('discord_user_id', 'is', null),
    supabase.from('roster_alts').select('rsn'),
    supabase.from('member_alts').select('rsn').eq('status', 'approved'),
    supabase.from('members').select('discord_user_id, points, joined_at, rank'),
  ]);
  const altNames = new Set([...(alts || []), ...(siteAlts || [])].map(a => rsnKey(a.rsn)));
  const bot = {};
  (butterbot || []).forEach(m => { bot[m.discord_user_id] = m; });
  const byRsn = {};
  (accounts || []).forEach(a => { byRsn[rsnKey(a.rsn)] = bot[a.discord_user_id]; });
  return members.map(m => {
    const b = byRsn[rsnKey(m.name)];
    const joined = b?.joined_at && new Date(/^\d+$/.test(b.joined_at) ? Number(b.joined_at) : b.joined_at);
    const botRank = BOT_RANKS[b?.rank?.toLowerCase()];
    const rank = botRank && LADDER.has(m.rank) ? botRank : m.rank;
    return { ...m, rank, alt: altNames.has(rsnKey(m.name)), points: b?.points ?? null, join_date: joined && !isNaN(joined) ? joined.toISOString() : m.join_date };
  });
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=10800');

  const cached = await readCache();
  if (cached) return res.status(200).json(await withClanData(cached));

  try {
    const [templeRes, womRes] = await Promise.all([
      fetch(`https://templeosrs.com/api/group_member_info.php?id=${TEMPLE_GROUP_ID}&limit=500&details=true&bosses=1`, {
        headers: { 'User-Agent': USER_AGENT }
      }),
      fetch(`https://api.wiseoldman.net/v2/groups/${WOM_GROUP_ID}`, {
        headers: { 'User-Agent': USER_AGENT }
      })
    ]);

    if (!templeRes.ok) throw new Error(`TempleOSRS returned ${templeRes.status}`);

    const templeJson = await templeRes.json();
    const memberlist = templeJson?.data?.memberlist || templeJson?.data || {};

    const womRanks = {};
    const womNames = {};
    if (womRes.ok) {
      const womJson = await womRes.json();
      const memberships = womJson?.memberships || [];
      memberships.forEach(m => {
        if (!m.player?.username) return;
        womRanks[m.player.username] = m.role || 'member';
        womNames[m.player.username] = m.player.displayName;
      });
    }

    const members = Object.values(memberlist).map(m => {
      const templeName = m.player || m.username || 'Unknown';
      const key = templeName.toLowerCase().replace(/_/g, ' ');
      const name = womNames[key] || templeName;
      const rank = womRanks[key] || 'member';
      const b = m.bosses || {};
      return {
        name, rank,
        ehp: parseFloat(m.ehp || m.Ehp || 0),
        ehb: parseFloat(m.Ehb || m.ehb || b.Ehb || 0),
        last_updated: m.last_checked || null,
        join_date: m.join_date || null,
        bosses: bossKcs(b)
      };
    }).filter(m => m.name !== 'Unknown');

    await writeCache(members);
    res.status(200).json(await withClanData(members));
  } catch (err) {
    console.error('Members API error:', err.message);
    const stale = await readCache().catch(() => null);
    if (stale) return res.status(200).json(await withClanData(stale));
    res.status(502).json({ error: 'Could not fetch data', detail: err.message });
  }
};
