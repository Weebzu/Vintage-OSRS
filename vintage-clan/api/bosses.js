const fetch = require('node-fetch');

const GROUP_ID = 778;
let cache = { data: null, timestamp: 0 };
const CACHE_TTL = 10 * 60 * 1000;

const BOSS_KEYS = {
  'Chambers of Xeric':   'Chambers_of_Xeric',
  'Theatre of Blood':    'Theatre_of_Blood',
  'Tombs of Amascut':    'Tombs_of_Amascut',
  'Nex':                 'Nex',
  'General Graardor':    'General_Graardor',
  'Commander Zilyana':   'Commander_Zilyana',
  "K'ril Tsutsaroth":    'Kril_Tsutsaroth',
  "Kree'arra":           'Kreearra',
  'Cerberus':            'Cerberus',
  'Abyssal Sire':        'Abyssal_Sire',
  'Alchemical Hydra':    'Alchemical_Hydra',
  'Zulrah':              'Zulrah',
  'Vorkath':             'Vorkath',
  'Corporeal Beast':     'Corporeal_Beast',
  'Callisto':            'Callisto',
  "Vet'ion":             'Vetion',
  'Venenatis':           'Venenatis',
  'Chaos Elemental':     'Chaos_Elemental',
  'Scorpia':             'Scorpia',
  'Kraken':              'Kraken',
  'Grotesque Guardians': 'Grotesque_Guardians',
  'Sarachnis':           'Sarachnis',
  'Dagannoth Rex':       'Dagannoth_Rex',
  'Dagannoth Prime':     'Dagannoth_Prime',
  'Dagannoth Supreme':   'Dagannoth_Supreme',
};

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');
  res.setHeader('Cache-Control', 'public, s-maxage=600');

  if (cache.data && Date.now() - cache.timestamp < CACHE_TTL) {
    return res.status(200).json(cache.data);
  }

  try {
    const url = `https://templeosrs.com/api/group_member_info.php?id=${GROUP_ID}&limit=500`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'VintageClanWebsite/1.0' }
    });

    if (!response.ok) throw new Error(`TempleOSRS returned ${response.status}`);

    const data = await response.json();
    const members = Object.values(data.data || {});

    const bosses = {};

    for (const [displayName, key] of Object.entries(BOSS_KEYS)) {
      let clanTotal = 0, topKc = 0, topPlayer = '';

      for (const m of members) {
        const kc = parseInt(m[key] || 0);
        clanTotal += kc;
        if (kc > topKc) {
          topKc = kc;
          topPlayer = m.username || m.Username || '';
        }
      }

      if (clanTotal > 0) {
        bosses[displayName] = { total: clanTotal, top_player: topPlayer, top_kc: topKc };
      }
    }

    // Sort by total KC descending
    const sorted = Object.entries(bosses)
      .sort((a, b) => b[1].total - a[1].total)
      .map(([name, data]) => ({ name, ...data }));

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
