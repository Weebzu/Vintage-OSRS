const fetch = require('node-fetch');

const GROUP_ID = 778;
const CACHE_TTL = 5 * 60 * 1000;
let cache = { data: null, timestamp: 0 };

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');
  res.setHeader('Cache-Control', 'public, s-maxage=300');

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

    const members = Object.values(memberlist).map(m => {
      const bosses = m.bosses || {};
      return {
        name:         m.player || m.username || 'Unknown',
        ehp:          parseFloat(m.ehp || m.Ehp || 0),
        ehb:          parseFloat(m.Ehb || m.ehb || bosses.Ehb || 0),
        last_updated: m.last_checked || null,
        join_date:    m.join_date || null,
        rank:         m.rank || 'Member',
        bosses: {
          'Chambers of Xeric':              bosses['Chambers of Xeric'] || 0,
          'Chambers of Xeric Challenge Mode': bosses['Chambers of Xeric Challenge Mode'] || 0,
          'Theatre of Blood':               bosses['Theatre of Blood'] || 0,
          'Theatre of Blood Challenge Mode': bosses['Theatre of Blood Challenge Mode'] || 0,
          'Tombs of Amascut':               bosses['Tombs of Amascut'] || 0,
          'Tombs of Amascut Expert':        bosses['Tombs of Amascut Expert'] || 0,
          'Nex':                            bosses['Nex'] || 0,
          'General Graardor':               bosses['General Graardor'] || 0,
          'Commander Zilyana':              bosses['Commander Zilyana'] || 0,
          'Kril Tsutsaroth':                bosses['Kril Tsutsaroth'] || 0,
          'KreeArra':                       bosses['KreeArra'] || 0,
          'Cerberus':                       bosses['Cerberus'] || 0,
          'Abyssal Sire':                   bosses['Abyssal Sire'] || 0,
          'Alchemical Hydra':               bosses['Alchemical Hydra'] || 0,
          'Zulrah':                         bosses['Zulrah'] || 0,
          'Vorkath':                        bosses['Vorkath'] || 0,
          'Callisto':                       bosses['Callisto'] || 0,
          'Artio':                          bosses['Artio'] || 0,
          'Venenatis':                      bosses['Venenatis'] || 0,
          'Spindel':                        bosses['Spindel'] || 0,
          'Vetion':                         bosses['Vetion'] || 0,
          'Calvarion':                      bosses['Calvarion'] || 0,
          'Corporeal Beast':                bosses['Corporeal Beast'] || 0,
          'King Black Dragon':              bosses['King Black Dragon'] || 0,
          'Kraken':                         bosses['Kraken'] || 0,
          'Dagannoth Rex':                  bosses['Dagannoth Rex'] || 0,
          'Dagannoth Prime':                bosses['Dagannoth Prime'] || 0,
          'Dagannoth Supreme':              bosses['Dagannoth Supreme'] || 0,
          'Sarachnis':                      bosses['Sarachnis'] || 0,
          'Grotesque Guardians':            bosses['Grotesque Guardians'] || 0,
          'Phantom Muspah':                 bosses['Phantom Muspah'] || 0,
          'Duke Sucellus':                  bosses['Duke Sucellus'] || 0,
          'The Leviathan':                  bosses['The Leviathan'] || 0,
          'The Whisperer':                  bosses['The Whisperer'] || 0,
          'Vardorvis':                      bosses['Vardorvis'] || 0,
          'Araxxor':                        bosses['Araxxor'] || 0,
          'Scurrius':                       bosses['Scurrius'] || 0,
          'Chaos Elemental':                bosses['Chaos Elemental'] || 0,
          'Scorpia':                        bosses['Scorpia'] || 0,
          'Thermonuclear Smoke Devil':      bosses['Thermonuclear Smoke Devil'] || 0,
          'The Nightmare':                  bosses['The Nightmare'] || 0,
          'Phosanis Nightmare':             bosses['Phosanis Nightmare'] || 0,
          'Skotizo':                        bosses['Skotizo'] || 0,
          'Barrows Chests':                 bosses['Barrows Chests'] || 0,
        }
      };
    }).filter(m => m.name !== 'Unknown');

    cache = { data: members, timestamp: Date.now() };
    res.status(200).json(members);

  } catch (err) {
    console.error('Members API error:', err.message);
    if (cache.data) return res.status(200).json(cache.data);
    res.status(502).json({ error: 'Could not fetch data from TempleOSRS', detail: err.message });
  }
};
