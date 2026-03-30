const fetch = require('node-fetch');

// Map of boss names to their Wise Old Man image paths
const BOSS_PATHS = {
  'chambers_of_xeric': 'chambers_of_xeric',
  'chambers_of_xeric_challenge_mode': 'chambers_of_xeric_challenge_mode',
  'theatre_of_blood': 'theatre_of_blood',
  'theatre_of_blood_hard_mode': 'theatre_of_blood_hard_mode',
  'tombs_of_amascut': 'tombs_of_amascut',
  'tombs_of_amascut_expert_mode': 'tombs_of_amascut_expert_mode',
  'nex': 'nex',
  'general_graardor': 'general_graardor',
  'commander_zilyana': 'commander_zilyana',
  'kril_tsutsaroth': 'kril_tsutsaroth',
  'kreearra': 'kreearra',
  'cerberus': 'cerberus',
  'abyssal_sire': 'abyssal_sire',
  'alchemical_hydra': 'alchemical_hydra',
  'zulrah': 'zulrah',
  'vorkath': 'vorkath',
  'callisto': 'callisto',
  'artio': 'artio',
  'venenatis': 'venenatis',
  'spindel': 'spindel',
  'vetion': 'vetion',
  'calvarion': 'calvarion',
  'corporeal_beast': 'corporeal_beast',
  'king_black_dragon': 'king_black_dragon',
  'kraken': 'kraken',
  'dagannoth_rex': 'dagannoth_rex',
  'dagannoth_prime': 'dagannoth_prime',
  'dagannoth_supreme': 'dagannoth_supreme',
  'sarachnis': 'sarachnis',
  'grotesque_guardians': 'grotesque_guardians',
  'phantom_muspah': 'phantom_muspah',
  'duke_sucellus': 'duke_sucellus',
  'the_leviathan': 'the_leviathan',
  'the_whisperer': 'the_whisperer',
  'vardorvis': 'vardorvis',
  'araxxor': 'araxxor',
  'scurrius': 'scurrius',
  'chaos_elemental': 'chaos_elemental',
  'scorpia': 'scorpia',
  'thermonuclear_smoke_devil': 'thermonuclear_smoke_devil',
  'the_nightmare': 'the_nightmare',
  'phosanis_nightmare': 'phosanis_nightmare',
  'skotizo': 'skotizo',
  'barrows_chests': 'barrows_chests',
};

const imageCache = new Map();

module.exports = async (req, res) => {
  const { boss } = req.query;

  if (!boss || !BOSS_PATHS[boss]) {
    return res.status(404).send('Not found');
  }

  // Return cached image
  if (imageCache.has(boss)) {
    const { buffer, contentType } = imageCache.get(boss);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Access-Control-Allow-Origin', '*');
    return res.send(buffer);
  }

  try {
    const url = `https://raw.githubusercontent.com/wise-old-man/wise-old-man/master/app/public/img/bosses/${BOSS_PATHS[boss]}.png`;
    const response = await fetch(url);

    if (!response.ok) throw new Error(`Failed: ${response.status}`);

    const buffer = await response.buffer();
    const contentType = response.headers.get('content-type') || 'image/png';

    imageCache.set(boss, { buffer, contentType });

    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.send(buffer);

  } catch (err) {
    console.error('Icon fetch error:', err.message);
    res.status(502).send('Could not fetch icon');
  }
};
