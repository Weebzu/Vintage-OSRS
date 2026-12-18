const fetch = require('node-fetch');
const USER_AGENT = require('./_lib/user-agent');

const BASE = 'https://raw.githubusercontent.com/wise-old-man/wise-old-man/master/app/public/img';

const PATHS = {
  // Boss icons
  'chambers_of_xeric':                 'metrics_small/chambers_of_xeric.png',
  'chambers_of_xeric_challenge_mode':  'metrics_small/chambers_of_xeric_challenge_mode.png',
  'theatre_of_blood':                  'metrics_small/theatre_of_blood.png',
  'theatre_of_blood_hard_mode':        'metrics_small/theatre_of_blood_hard_mode.png',
  'tombs_of_amascut':                  'metrics_small/tombs_of_amascut.png',
  'tombs_of_amascut_expert':           'metrics_small/tombs_of_amascut_expert.png',
  'nex':                               'metrics_small/nex.png',
  'general_graardor':                  'metrics_small/general_graardor.png',
  'commander_zilyana':                 'metrics_small/commander_zilyana.png',
  'kril_tsutsaroth':                   'metrics_small/kril_tsutsaroth.png',
  'kreearra':                          'metrics_small/kreearra.png',
  'cerberus':                          'metrics_small/cerberus.png',
  'abyssal_sire':                      'metrics_small/abyssal_sire.png',
  'alchemical_hydra':                  'metrics_small/alchemical_hydra.png',
  'zulrah':                            'metrics_small/zulrah.png',
  'vorkath':                           'metrics_small/vorkath.png',
  'callisto':                          'metrics_small/callisto.png',
  'artio':                             'metrics_small/artio.png',
  'venenatis':                         'metrics_small/venenatis.png',
  'spindel':                           'metrics_small/spindel.png',
  'vetion':                            'metrics_small/vetion.png',
  'calvarion':                         'metrics_small/calvarion.png',
  'corporeal_beast':                   'metrics_small/corporeal_beast.png',
  'king_black_dragon':                 'metrics_small/king_black_dragon.png',
  'kraken':                            'metrics_small/kraken.png',
  'dagannoth_rex':                     'metrics_small/dagannoth_rex.png',
  'dagannoth_prime':                   'metrics_small/dagannoth_prime.png',
  'dagannoth_supreme':                 'metrics_small/dagannoth_supreme.png',
  'sarachnis':                         'metrics_small/sarachnis.png',
  'grotesque_guardians':               'metrics_small/grotesque_guardians.png',
  'phantom_muspah':                    'metrics_small/phantom_muspah.png',
  'duke_sucellus':                     'metrics_small/duke_sucellus.png',
  'the_leviathan':                     'metrics_small/the_leviathan.png',
  'the_whisperer':                     'metrics_small/the_whisperer.png',
  'vardorvis':                         'metrics_small/vardorvis.png',
  'araxxor':                           'metrics_small/araxxor.png',
  'scurrius':                          'metrics_small/scurrius.png',
  'chaos_elemental':                   'metrics_small/chaos_elemental.png',
  'chaos_fanatic':                     'metrics_small/chaos_fanatic.png',
  'crazy_archeologist':                'metrics_small/crazy_archaeologist.png',
  'crazy_archaeologist':               'metrics_small/crazy_archaeologist.png',
  'deranged_archeologist':             'metrics_small/deranged_archaeologist.png',
  'deranged_archaeologist':            'metrics_small/deranged_archaeologist.png',
  'scorpia':                           'metrics_small/scorpia.png',
  'thermonuclear_smoke_devil':         'metrics_small/thermonuclear_smoke_devil.png',
  'nightmare':                         'metrics_small/nightmare.png',
  'phosanis_nightmare':                'metrics_small/phosanis_nightmare.png',
  'skotizo':                           'metrics_small/skotizo.png',
  'barrows_chests':                    'metrics_small/barrows_chests.png',
  'amoxliatl':                         'metrics_small/amoxliatl.png',
  'bryophyta':                         'metrics_small/bryophyta.png',
  'brutus':                            'metrics_small/brutus.png',
  'doom_of_mokhaiotl':                 'metrics_small/doom_of_mokhaiotl.png',
  'giant_mole':                        'metrics_small/giant_mole.png',
  'hespori':                           'metrics_small/hespori.png',
  'kalphite_queen':                    'metrics_small/kalphite_queen.png',
  'lunar_chests':                      'metrics_small/lunar_chests.png',
  'mimic':                             'metrics_small/mimic.png',
  'obor':                              'metrics_small/obor.png',
  'shellbane_gryphon':                 'metrics_small/shellbane_gryphon.png',
  'sol_heredit':                       'metrics_small/sol_heredit.png',
  'tempoross':                         'metrics_small/tempoross.png',
  'the_gauntlet':                      'metrics_small/the_gauntlet.png',
  'the_corrupted_gauntlet':            'metrics_small/the_corrupted_gauntlet.png',
  'the_hueycoatl':                     'metrics_small/the_hueycoatl.png',
  'tzkal_zuk':                         'metrics_small/tzkal_zuk.png',
  'tztok_jad':                         'metrics_small/tztok_jad.png',
  'wintertodt':                        'metrics_small/wintertodt.png',
  'yama':                              'metrics_small/yama.png',
  'zalcano':                           'metrics_small/zalcano.png',
  // Rank icons
  'rank_owner':                        'group_roles/owner.png',
  'rank_deputy_owner':                 'group_roles/deputy_owner.png',
  'rank_administrator':                'group_roles/administrator.png',
  'rank_astral':                       'group_roles/astral.png',
  'rank_smiter':                       'group_roles/smiter.png',
  'rank_beast':                        'group_roles/beast.png',
  'rank_captain':                      'group_roles/captain.png',
  'rank_lieutenant':                   'group_roles/lieutenant.png',
  'rank_marshal':                      'group_roles/marshal.png',
  'rank_colonel':                      'group_roles/colonel.png',
  'rank_sergeant':                     'group_roles/sergeant.png',
  'rank_corporal':                     'group_roles/corporal.png',
  'rank_minion':                       'group_roles/minion.png',
  'rank_recruit':                      'group_roles/recruit.png',
  'rank_helper':                       'group_roles/helper.png',
  'rank_member':                       'group_roles/member.png',
};

const WIKI = 'https://oldschool.runescape.wiki/images/';
const TEMPLE = 'https://templeosrs.com';

function sourceUrl({ id, metric, wiki, temple }) {
  if (PATHS[id]) return `${BASE}/${PATHS[id]}`;
  if (metric && /^[a-z0-9_]{2,50}$/.test(metric)) return `${BASE}/metrics_small/${metric}.png`;
  if (wiki && wiki.length <= 100) return WIKI + encodeURIComponent(wiki.replace(/ /g, '_')) + '.png';
  if (temple && /^\/[\w\/. %-]{1,150}$/.test(temple)) return TEMPLE + encodeURI(temple);
  return null;
}

// Every icon is fetched once and then served from Vercel's CDN for a month,
// so the wiki, Temple and GitHub see a handful of requests instead of one per visitor.
module.exports = async (req, res) => {
  const url = sourceUrl(req.query);
  if (!url) return res.status(404).send('Not found');

  try {
    const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    const contentType = response.headers.get('content-type') || '';
    if (!response.ok || !contentType.startsWith('image/')) {
      res.setHeader('Cache-Control', 'public, s-maxage=86400');
      return res.status(404).send('Not found');
    }
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=2592000, stale-while-revalidate=2592000');
    res.send(await response.buffer());
  } catch (err) {
    res.status(502).send('Could not fetch icon');
  }
};
