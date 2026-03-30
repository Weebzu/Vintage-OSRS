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
    const url = `https://templeosrs.com/api/group_member_info.php?id=${GROUP_ID}&limit=500`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'VintageClanWebsite/1.0' }
    });

    if (!response.ok) throw new Error(`TempleOSRS returned ${response.status}`);

    const json = await response.json();

    // TempleOSRS returns data.memberlist as an object keyed by player name
    const memberlist = json?.data?.memberlist || json?.data || {};

    const members = Object.values(memberlist).map(m => ({
      name:         m.player || m.username || m.Username || 'Unknown',
      total_level:  m.level_3 || m.Overall_level || 0,
      total_xp:     m.last_changed_xp || 0,
      ehp:          parseFloat(m.ehp || m.Ehp || 0),
      ehb:          parseFloat(m.ehb || m.Ehb || 0),
      last_updated: m.last_checked || m.Last_updated || null,
      rank:         m.rank || m.Rank || 'Member',
      cox:          parseInt(m.chambers_of_xeric || m.Chambers_of_Xeric || 0),
      tob:          parseInt(m.theatre_of_blood || m.Theatre_of_Blood || 0),
      toa:          parseInt(m.tombs_of_amascut || m.Tombs_of_Amascut || 0),
      nex:          parseInt(m.nex || m.Nex || 0),
      zulrah:       parseInt(m.zulrah || m.Zulrah || 0),
      vorkath:      parseInt(m.vorkath || m.Vorkath || 0),
    })).filter(m => m.name !== 'Unknown');

    cache = { data: members, timestamp: Date.now() };
    res.status(200).json(members);

  } catch (err) {
    console.error('Members API error:', err.message);
    if (cache.data) return res.status(200).json(cache.data);
    res.status(502).json({ error: 'Could not fetch data from TempleOSRS', detail: err.message });
  }
};
