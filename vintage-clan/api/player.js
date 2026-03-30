const fetch = require('node-fetch');

const playerCache = new Map();
const CACHE_TTL = 10 * 60 * 1000; // 10 minutes per player

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');

  const { player } = req.query;

  if (!player) {
    return res.status(400).json({ error: 'Missing player name' });
  }

  const key = player.toLowerCase();
  const cached = playerCache.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return res.status(200).json(cached.data);
  }

  try {
    const url = `https://templeosrs.com/api/player_stats.php?player=${encodeURIComponent(player)}&bosses=1`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'VintageClanWebsite/1.0' }
    });

    if (!response.ok) throw new Error(`TempleOSRS returned ${response.status}`);

    const raw = await response.json();
    const d = raw.data || {};

    // Clean up into a structured response
    const stats = {
      name: player,
      skills: {
        overall:    { level: d.Overall_level   || 0, xp: d.Overall_xp    || 0 },
        attack:     { level: d.Attack_level    || 0, xp: d.Attack_xp     || 0 },
        defence:    { level: d.Defence_level   || 0, xp: d.Defence_xp    || 0 },
        strength:   { level: d.Strength_level  || 0, xp: d.Strength_xp   || 0 },
        hitpoints:  { level: d.Hitpoints_level || 0, xp: d.Hitpoints_xp  || 0 },
        ranged:     { level: d.Ranged_level    || 0, xp: d.Ranged_xp     || 0 },
        prayer:     { level: d.Prayer_level    || 0, xp: d.Prayer_xp     || 0 },
        magic:      { level: d.Magic_level     || 0, xp: d.Magic_xp      || 0 },
        cooking:    { level: d.Cooking_level   || 0, xp: d.Cooking_xp    || 0 },
        woodcutting:{ level: d.Woodcutting_level||0, xp: d.Woodcutting_xp|| 0 },
        fletching:  { level: d.Fletching_level || 0, xp: d.Fletching_xp  || 0 },
        fishing:    { level: d.Fishing_level   || 0, xp: d.Fishing_xp    || 0 },
        firemaking: { level: d.Firemaking_level|| 0, xp: d.Firemaking_xp || 0 },
        crafting:   { level: d.Crafting_level  || 0, xp: d.Crafting_xp   || 0 },
        smithing:   { level: d.Smithing_level  || 0, xp: d.Smithing_xp   || 0 },
        mining:     { level: d.Mining_level    || 0, xp: d.Mining_xp     || 0 },
        herblore:   { level: d.Herblore_level  || 0, xp: d.Herblore_xp   || 0 },
        agility:    { level: d.Agility_level   || 0, xp: d.Agility_xp    || 0 },
        thieving:   { level: d.Thieving_level  || 0, xp: d.Thieving_xp   || 0 },
        slayer:     { level: d.Slayer_level    || 0, xp: d.Slayer_xp     || 0 },
        farming:    { level: d.Farming_level   || 0, xp: d.Farming_xp    || 0 },
        runecrafting:{ level: d.Runecrafting_level||0, xp: d.Runecrafting_xp||0 },
        hunter:     { level: d.Hunter_level    || 0, xp: d.Hunter_xp     || 0 },
        construction:{ level: d.Construction_level||0, xp: d.Construction_xp||0 },
      },
      ehp: parseFloat(d.Ehp || 0),
      ehb: parseFloat(d.Ehb || 0),
      bosses: {
        'Chambers of Xeric':        parseInt(d.Chambers_of_Xeric        || 0),
        'Theatre of Blood':         parseInt(d.Theatre_of_Blood         || 0),
        'Tombs of Amascut':         parseInt(d.Tombs_of_Amascut         || 0),
        'Nex':                      parseInt(d.Nex                      || 0),
        'General Graardor':         parseInt(d.General_Graardor         || 0),
        "Commander Zilyana":        parseInt(d.Commander_Zilyana        || 0),
        "K'ril Tsutsaroth":         parseInt(d.Kril_Tsutsaroth          || 0),
        "Kree'arra":                parseInt(d.Kreearra                 || 0),
        'Cerberus':                 parseInt(d.Cerberus                 || 0),
        'Abyssal Sire':             parseInt(d.Abyssal_Sire             || 0),
        'Alchemical Hydra':         parseInt(d.Alchemical_Hydra         || 0),
        'Zulrah':                   parseInt(d.Zulrah                   || 0),
        'Vorkath':                  parseInt(d.Vorkath                  || 0),
        'Corporeal Beast':          parseInt(d.Corporeal_Beast          || 0),
        'Callisto':                 parseInt(d.Callisto                 || 0),
        "Vet'ion":                  parseInt(d.Vetion                   || 0),
        'Venenatis':                parseInt(d.Venenatis                || 0),
        'Chaos Elemental':          parseInt(d.Chaos_Elemental          || 0),
        'Scorpia':                  parseInt(d.Scorpia                  || 0),
        'Kraken':                   parseInt(d.Kraken                   || 0),
        'Grotesque Guardians':      parseInt(d.Grotesque_Guardians      || 0),
        'Sarachnis':                parseInt(d.Sarachnis                || 0),
        'Zalcano':                  parseInt(d.Zalcano                  || 0),
        'Dagannoth Rex':            parseInt(d.Dagannoth_Rex            || 0),
        'Dagannoth Prime':          parseInt(d.Dagannoth_Prime          || 0),
        'Dagannoth Supreme':        parseInt(d.Dagannoth_Supreme        || 0),
      }
    };

    // Filter out zero KC bosses
    stats.bosses = Object.fromEntries(
      Object.entries(stats.bosses).filter(([, kc]) => kc > 0)
    );

    playerCache.set(key, { data: stats, timestamp: Date.now() });
    res.status(200).json(stats);

  } catch (err) {
    console.error('Player stats error:', err.message);
    res.status(502).json({ error: 'Could not fetch player stats', detail: err.message });
  }
};
