const fetch = require('node-fetch');

const GROUP_ID = 778;
const CACHE_TTL = 10 * 60 * 1000;
let cache = { data: null, timestamp: 0 };

const BOSS_NAMES = [
  'Chambers of Xeric', 'Chambers of Xeric Challenge Mode',
  'Theatre of Blood', 'Theatre of Blood Challenge Mode',
  'Tombs of Amascut', 'Tombs of Amascut Expert',
  'Nex', 'General Graardor', 'Commander Zilyana', 'Kril Tsutsaroth', 'KreeArra',
  'Cerberus', 'Abyssal Sire', 'Alchemical Hydra', 'Zulrah', 'Vorkath',
  'Callisto', 'Artio', 'Venenatis', 'Spindel', 'Vetion', 'Calvarion',
  'Corporeal Beast', 'King Black Dragon', 'Kraken',
  'Dagannoth Rex', 'Dagannoth Prime', 'Dagannoth Supreme',
  'Sarachnis', 'Grotesque Guardians', 'Phantom Muspah',
  'Duke Sucellus', 'The Leviathan', 'The Whisperer', 'Vardorvis',
  'Araxxor', 'Scurrius', 'Chaos Elemental', 'Scorpia',
  'Thermonuclear Smoke Devil', 'The Nightmare', 'Phosanis Nightmare',
  'Skotizo', 'Barrows Chests',
];

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');
  res.setHeader('Cache-Control', 'public, s-maxage=600');

  if (cache.data && Date.now() - cache.timestamp < CACHE_TTL) {
    return res.status(200).json(cache.data);
  }

  try {
    const url = `https://templeosrs.com/api/group_member_info.php?id=${GROUP_ID}&limit=500&details=true&bosses=1`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'VintageClanWebsite/1.0' }
    });

    if (!response.ok) throw new Error(`TempleOSRS returned ${response.status}`);

    const json = await response.json();
    const memberlist = json?.data?.memberlist || json?.data || {};
    const members = Object.values(memberlist);

    // Aggregate boss KC across all members
    const totals = {};
    const leaders = {};

    for (const bossName of BOSS_NAMES) {
      let total = 0, topKc = 0, topPlayer = '';
      for (const m of members) {
        const kc = parseInt(m.bosses?.[bossName] || 0);
        total += kc;
        if (kc > topKc) { topKc = kc; topPlayer = m.player || ''; }
      }
      if (total > 0) {
        totals[bossName] = total;
        leaders[bossName] = { player: topPlayer, kc: topKc };
      }
    }

    const sorted = Object.entries(totals)
      .sort((a, b) => b[1] - a[1])
      .map(([name, total]) => ({ name, total, top_player: leaders[name].player, top_kc: leaders[name].kc }));

    const result = {
      total_clan_kc: sorted.reduce((s, b) => s + b.total, 0),
      bosses: sorted
    };

    cache = { data: result, timestamp: Date.now() };
    res.status(200).json(result);

  } catch (err) {
    console.error('Bosses API error:', err.message);
    if (cache.data) return res.status(200).json(cache.data);
    res.status(502).json({ error: 'Could not fetch boss data', detail: err.message });
  }
};
