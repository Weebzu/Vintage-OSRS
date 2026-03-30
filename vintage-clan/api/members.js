const fetch = require('node-fetch');

const GROUP_ID = 778;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

let cache = { data: null, timestamp: 0 };

module.exports = async (req, res) => {
  // CORS headers — allow your site to call this
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');
  res.setHeader('Cache-Control', 'public, s-maxage=300');

  // Return cached data if fresh
  if (cache.data && Date.now() - cache.timestamp < CACHE_TTL) {
    return res.status(200).json(cache.data);
  }

  try {
    const url = `https://templeosrs.com/api/group_member_info.php?id=${GROUP_ID}&limit=500`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'VintageClanWebsite/1.0' }
    });

    if (!response.ok) {
      throw new Error(`TempleOSRS returned ${response.status}`);
    }

    const data = await response.json();

    // Normalise the member list into a clean array
    const members = Object.values(data.data || {}).map(m => ({
      name:          m.username    || m.Username    || 'Unknown',
      total_level:   m.Overall_level               || 0,
      total_xp:      m.Overall_xp                  || 0,
      ehp:           parseFloat(m.Ehp  || m.ehp  || 0),
      ehb:           parseFloat(m.Ehb  || m.ehb  || 0),
      last_updated:  m.Last_updated                || null,
      rank:          m.Rank                        || 'Member',
      // Boss KCs we want to surface on the roster
      cox:    parseInt(m.Chambers_of_Xeric        || 0),
      tob:    parseInt(m.Theatre_of_Blood         || 0),
      toa:    parseInt(m.Tombs_of_Amascut         || 0),
      nex:    parseInt(m.Nex                      || 0),
      graardor: parseInt(m.General_Graardor       || 0),
      zulrah:   parseInt(m.Zulrah                 || 0),
      vorkath:  parseInt(m.Vorkath                || 0),
    }));

    cache = { data: members, timestamp: Date.now() };
    res.status(200).json(members);

  } catch (err) {
    console.error('Members API error:', err.message);
    // Return stale cache rather than an error if we have it
    if (cache.data) return res.status(200).json(cache.data);
    res.status(502).json({ error: 'Could not fetch data from TempleOSRS', detail: err.message });
  }
};
