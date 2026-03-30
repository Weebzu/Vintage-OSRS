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
      const b = m.bosses || {};
      return {
        name:         m.player || m.username || 'Unknown',
        ehp:          parseFloat(m.ehp || m.Ehp || 0),
        ehb:          parseFloat(m.Ehb || m.ehb || b.Ehb || 0),
        last_updated: m.last_checked || null,
        join_date:    m.join_date || null,
        rank:         m.rank || 'Member',
        bosses: {
          'Abyssal Sire':                     parseInt(b['Abyssal Sire']                     || 0),
          'Alchemical Hydra':                 parseInt(b['Alchemical Hydra']                 || 0),
          'Amoxliatl':                        parseInt(b['Amoxliatl']                        || 0),
          'Araxxor':                          parseInt(b['Araxxor']                          || 0),
          'Artio':                            parseInt(b['Artio']                            || 0),
          'Barrows Chests':                   parseInt(b['Barrows Chests']                   || 0),
          'Bryophyta':                        parseInt(b['Bryophyta']                        || 0),
          'Brutus':                           parseInt(b['Brutus']                           || 0),
          'Callisto':                         parseInt(b['Callisto']                         || 0),
          'Calvarion':                        parseInt(b['Calvarion']                        || 0),
          'Cerberus':                         parseInt(b['Cerberus']                         || 0),
          'Chambers of Xeric':                parseInt(b['Chambers of Xeric']                || 0),
          'Chambers of Xeric Challenge Mode': parseInt(b['Chambers of Xeric Challenge Mode'] || 0),
          'Chaos Elemental':                  parseInt(b['Chaos Elemental']                  || 0),
          'Chaos Fanatic':                    parseInt(b['Chaos Fanatic']                    || 0),
          'Commander Zilyana':                parseInt(b['Commander Zilyana']                || 0),
          'Corporeal Beast':                  parseInt(b['Corporeal Beast']                  || 0),
          'Crazy Archaeologist':              parseInt(b['Crazy Archaeologist']              || 0),
          'Dagannoth Prime':                  parseInt(b['Dagannoth Prime']                  || 0),
          'Dagannoth Rex':                    parseInt(b['Dagannoth Rex']                    || 0),
          'Dagannoth Supreme':                parseInt(b['Dagannoth Supreme']                || 0),
          'Deranged Archaeologist':           parseInt(b['Deranged Archaeologist']           || 0),
          'Doom of Mokhaiotl':                parseInt(b['Doom of Mokhaiotl']                || 0),
          'Duke Sucellus':                    parseInt(b['Duke Sucellus']                    || 0),
          'General Graardor':                 parseInt(b['General Graardor']                 || 0),
          'Giant Mole':                       parseInt(b['Giant Mole']                       || 0),
          'Grotesque Guardians':              parseInt(b['Grotesque Guardians']              || 0),
          'Hespori':                          parseInt(b['Hespori']                          || 0),
          'Kalphite Queen':                   parseInt(b['Kalphite Queen']                   || 0),
          'King Black Dragon':                parseInt(b['King Black Dragon']                || 0),
          'Kraken':                           parseInt(b['Kraken']                           || 0),
          'KreeArra':                         parseInt(b['KreeArra']                         || 0),
          'Kril Tsutsaroth':                  parseInt(b['Kril Tsutsaroth']                  || 0),
          'Lunar Chests':                     parseInt(b['Lunar Chests']                     || 0),
          'Mimic':                            parseInt(b['Mimic']                            || 0),
          'Nex':                              parseInt(b['Nex']                              || 0),
          'The Nightmare':                    parseInt(b['The Nightmare']                    || 0),
          'Phosanis Nightmare':               parseInt(b['Phosanis Nightmare']               || 0),
          'Obor':                             parseInt(b['Obor']                             || 0),
          'Phantom Muspah':                   parseInt(b['Phantom Muspah']                   || 0),
          'Sarachnis':                        parseInt(b['Sarachnis']                        || 0),
          'Scorpia':                          parseInt(b['Scorpia']                          || 0),
          'Scurrius':                         parseInt(b['Scurrius']                         || 0),
          'Shellbane Gryphon':                parseInt(b['Shellbane Gryphon']                || 0),
          'Skotizo':                          parseInt(b['Skotizo']                          || 0),
          'Sol Heredit':                      parseInt(b['Sol Heredit']                      || 0),
          'Spindel':                          parseInt(b['Spindel']                          || 0),
          'Tempoross':                        parseInt(b['Tempoross']                        || 0),
          'The Gauntlet':                     parseInt(b['The Gauntlet']                     || 0),
          'The Corrupted Gauntlet':           parseInt(b['The Corrupted Gauntlet']           || 0),
          'The Hueycoatl':                    parseInt(b['The Hueycoatl']                    || 0),
          'The Leviathan':                    parseInt(b['The Leviathan']                    || 0),
          'The Whisperer':                    parseInt(b['The Whisperer']                    || 0),
          'Theatre of Blood':                 parseInt(b['Theatre of Blood']                 || 0),
          'Theatre of Blood Challenge Mode':  parseInt(b['Theatre of Blood Challenge Mode']  || 0),
          'Thermonuclear Smoke Devil':        parseInt(b['Thermonuclear Smoke Devil']        || 0),
          'Tombs of Amascut':                 parseInt(b['Tombs of Amascut']                 || 0),
          'Tombs of Amascut Expert':          parseInt(b['Tombs of Amascut Expert']          || 0),
          'TzKal-Zuk':                        parseInt(b['TzKal-Zuk']                        || 0),
          'TzTok-Jad':                        parseInt(b['TzTok-Jad']                        || 0),
          'Vardorvis':                        parseInt(b['Vardorvis']                        || 0),
          'Venenatis':                        parseInt(b['Venenatis']                        || 0),
          'Vetion':                           parseInt(b['Vetion']                           || 0),
          'Vorkath':                          parseInt(b['Vorkath']                          || 0),
          'Wintertodt':                       parseInt(b['Wintertodt']                       || 0),
          'Yama':                             parseInt(b['Yama']                             || 0),
          'Zalcano':                          parseInt(b['Zalcano']                          || 0),
          'Zulrah':                           parseInt(b['Zulrah']                           || 0),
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
