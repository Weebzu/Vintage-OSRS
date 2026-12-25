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

// Butterbot pushes member updates to ?action=update instead of the weekly backup sync. ?action=test takes the same
// request but only checks it and echoes it back, and so does ?action=update until BUTTERBOT_LIVE is 'true'.
// A GET on ?action=test describes the format. Both POSTs need the BUTTERBOT_KEY from Vercel's settings.
const TEXT_FIELDS = ['discord_username', 'rank', 'diary'];
const FORMAT = {
  test: 'POST https://vintageosrs.com/api/members?action=test  (checks only, never saves)',
  live: 'POST https://vintageosrs.com/api/members?action=update',
  headers: { Authorization: 'Bearer <key>', 'Content-Type': 'application/json' },
  body: { members: [{ discord_user_id: '123456789012345678', points: 1240, rank: 'Veteran', diary: '', joined_at: '1715000000000', discord_username: 'name' }] },
  fields: {
    discord_user_id: 'required. Discord user ID as a string of digits',
    points: 'optional. number',
    rank: 'optional. text up to 100 characters, as Butterbot names it (New Member, Full Member, Senior, Veteran, Elder, Champion)',
    diary: 'optional. text up to 100 characters',
    joined_at: 'optional. ISO date or a timestamp in milliseconds',
    discord_username: 'optional. text up to 100 characters',
  },
  rules: ['1 to 2000 members per request', 'fields left out keep their saved value', 'nothing is ever deleted'],
  replies: {
    ok: '{ ok: true, saved: n }  (test: { ok, test: true, received, valid, errors, would_save })',
    bad_payload: '400 { ok: false, errors: [{ index, field, problem }] }',
    bad_key: '401 { error: "bad_key" }',
  },
};
async function butterbotUpdate(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const key = process.env.BUTTERBOT_KEY;
  if (!key || req.headers.authorization !== `Bearer ${key}`) return res.status(401).json({ error: 'bad_key' });
  const test = req.query.action === 'test' || req.query.test === '1' || process.env.BUTTERBOT_LIVE !== 'true';
  const list = req.body?.members;
  if (!Array.isArray(list) || !list.length || list.length > 2000) {
    return res.status(400).json({ error: 'body must be { "members": [ ... ] } with 1 to 2000 members' });
  }

  const errors = [];
  const rows = [];
  list.forEach((m, index) => {
    const problem = (field, text) => errors.push({ index, field, problem: text });
    const id = String(m?.discord_user_id ?? '');
    if (!/^\d{15,21}$/.test(id)) return problem('discord_user_id', 'needs to be a Discord user ID');
    const row = { discord_user_id: id };
    if (m.points !== undefined) {
      if (!Number.isFinite(Number(m.points))) return problem('points', 'needs to be a number');
      row.points = Number(m.points);
    }
    for (const field of TEXT_FIELDS) {
      if (m[field] === undefined) continue;
      if (typeof m[field] !== 'string' || m[field].length > 100) return problem(field, 'needs to be text, at most 100 characters');
      row[field] = m[field];
    }
    if (m.joined_at !== undefined) {
      const when = new Date(/^\d+$/.test(String(m.joined_at)) ? Number(m.joined_at) : m.joined_at);
      if (isNaN(when)) return problem('joined_at', 'needs to be a date or a timestamp in milliseconds');
      row.joined_at = String(m.joined_at);
    }
    rows.push(row);
  });

  if (test) {
    return res.status(errors.length ? 400 : 200).json({
      ok: !errors.length, test: true, received: list.length, valid: rows.length, errors: errors.slice(0, 50), would_save: rows.slice(0, 5),
    });
  }
  if (errors.length) return res.status(400).json({ ok: false, errors: errors.slice(0, 50) });

  // Members are saved in groups by the fields they came with, so a field Butterbot left out keeps its stored value
  const now = new Date().toISOString();
  const groups = {};
  rows.forEach((row) => { (groups[Object.keys(row).sort().join()] ||= []).push({ ...row, bot_updated_at: now, synced_at: now }); });
  for (const batch of Object.values(groups)) {
    const { error } = await supabase.from('members').upsert(batch, { onConflict: 'discord_user_id' });
    if (error) {
      console.error('[members/update]', error.message);
      return res.status(500).json({ ok: false, error: error.message });
    }
  }
  return res.status(200).json({ ok: true, saved: rows.length });
}

module.exports = async (req, res) => {
  if (req.method === 'POST' && ['update', 'test'].includes(req.query.action)) return butterbotUpdate(req, res);
  if (req.query.action === 'test') return res.status(200).json(FORMAT);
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
