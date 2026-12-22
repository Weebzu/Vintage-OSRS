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
        bosses: {
          'Abyssal Sire':parseInt(b['Abyssal Sire']||0),'Alchemical Hydra':parseInt(b['Alchemical Hydra']||0),
          'Amoxliatl':parseInt(b['Amoxliatl']||0),'Araxxor':parseInt(b['Araxxor']||0),
          'Artio':parseInt(b['Artio']||0),'Barrows Chests':parseInt(b['Barrows Chests']||0),
          'Bryophyta':parseInt(b['Bryophyta']||0),'Brutus':parseInt(b['Brutus']||0),
          'Callisto':parseInt(b['Callisto']||0),'Calvarion':parseInt(b['Calvarion']||0),
          'Cerberus':parseInt(b['Cerberus']||0),'Chambers of Xeric':parseInt(b['Chambers of Xeric']||0),
          'Chambers of Xeric Challenge Mode':parseInt(b['Chambers of Xeric Challenge Mode']||0),
          'Chaos Elemental':parseInt(b['Chaos Elemental']||0),'Chaos Fanatic':parseInt(b['Chaos Fanatic']||0),
          'Commander Zilyana':parseInt(b['Commander Zilyana']||0),'Corporeal Beast':parseInt(b['Corporeal Beast']||0),
          'Crazy Archaeologist':parseInt(b['Crazy Archaeologist']||0),'Dagannoth Prime':parseInt(b['Dagannoth Prime']||0),
          'Dagannoth Rex':parseInt(b['Dagannoth Rex']||0),'Dagannoth Supreme':parseInt(b['Dagannoth Supreme']||0),
          'Deranged Archaeologist':parseInt(b['Deranged Archaeologist']||0),'Doom of Mokhaiotl':parseInt(b['Doom of Mokhaiotl']||0),
          'Duke Sucellus':parseInt(b['Duke Sucellus']||0),'General Graardor':parseInt(b['General Graardor']||0),
          'Giant Mole':parseInt(b['Giant Mole']||0),'Grotesque Guardians':parseInt(b['Grotesque Guardians']||0),
          'Hespori':parseInt(b['Hespori']||0),'Kalphite Queen':parseInt(b['Kalphite Queen']||0),
          'King Black Dragon':parseInt(b['King Black Dragon']||0),'Kraken':parseInt(b['Kraken']||0),
          'KreeArra':parseInt(b['KreeArra']||0),'Kril Tsutsaroth':parseInt(b['Kril Tsutsaroth']||0),
          'Lunar Chests':parseInt(b['Lunar Chests']||0),'Mimic':parseInt(b['Mimic']||0),
          'Nex':parseInt(b['Nex']||0),'The Nightmare':parseInt(b['The Nightmare']||0),
          'Phosanis Nightmare':parseInt(b['Phosanis Nightmare']||0),'Obor':parseInt(b['Obor']||0),
          'Phantom Muspah':parseInt(b['Phantom Muspah']||0),'Sarachnis':parseInt(b['Sarachnis']||0),
          'Scorpia':parseInt(b['Scorpia']||0),'Scurrius':parseInt(b['Scurrius']||0),
          'Shellbane Gryphon':parseInt(b['Shellbane Gryphon']||0),'Skotizo':parseInt(b['Skotizo']||0),
          'Sol Heredit':parseInt(b['Sol Heredit']||0),'Spindel':parseInt(b['Spindel']||0),
          'Tempoross':parseInt(b['Tempoross']||0),'The Gauntlet':parseInt(b['The Gauntlet']||0),
          'The Corrupted Gauntlet':parseInt(b['The Corrupted Gauntlet']||0),'The Hueycoatl':parseInt(b['The Hueycoatl']||0),
          'The Leviathan':parseInt(b['The Leviathan']||0),'The Whisperer':parseInt(b['The Whisperer']||0),
          'Theatre of Blood':parseInt(b['Theatre of Blood']||0),'Theatre of Blood Challenge Mode':parseInt(b['Theatre of Blood Challenge Mode']||0),
          'Thermonuclear Smoke Devil':parseInt(b['Thermonuclear Smoke Devil']||0),'Tombs of Amascut':parseInt(b['Tombs of Amascut']||0),
          'Tombs of Amascut Expert':parseInt(b['Tombs of Amascut Expert']||0),'TzKal-Zuk':parseInt(b['TzKal-Zuk']||0),
          'TzTok-Jad':parseInt(b['TzTok-Jad']||0),'Vardorvis':parseInt(b['Vardorvis']||0),
          'Venenatis':parseInt(b['Venenatis']||0),'Vetion':parseInt(b['Vetion']||0),
          'Vorkath':parseInt(b['Vorkath']||0),'Wintertodt':parseInt(b['Wintertodt']||0),
          'Yama':parseInt(b['Yama']||0),'Zalcano':parseInt(b['Zalcano']||0),'Zulrah':parseInt(b['Zulrah']||0),
        }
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
