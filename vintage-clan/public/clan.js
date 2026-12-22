// Ranks not listed above are ones an event winner picked in game for the week; they keep their icon.
function rankInfo(rank) {
  const key = (rank || 'member').toLowerCase().replace(/ /g, '_');
  return RANK_MAP[key] || { label: 'Event Winner', icon: `/icons/ranks/${key}.png` };
}

const BOSS_ICONS = {"Abyssal Sire":"/icons/metrics/abyssal_sire.png","Alchemical Hydra":"/icons/metrics/alchemical_hydra.png","Amoxliatl":"/icons/metrics/amoxliatl.png","Araxxor":"/icons/metrics/araxxor.png","Artio":"/icons/metrics/artio.png","Barrows Chests":"/icons/metrics/barrows_chests.png","Bryophyta":"/icons/metrics/bryophyta.png","Brutus":"/icons/metrics/brutus.png","Callisto":"/icons/metrics/callisto.png","Calvarion":"/icons/metrics/calvarion.png","Cerberus":"/icons/metrics/cerberus.png","Chambers of Xeric":"/icons/metrics/chambers_of_xeric.png","Chambers of Xeric Challenge Mode":"/icons/metrics/chambers_of_xeric_challenge_mode.png","Chaos Elemental":"/icons/metrics/chaos_elemental.png","Chaos Fanatic":"/icons/metrics/chaos_fanatic.png","Commander Zilyana":"/icons/metrics/commander_zilyana.png","Corporeal Beast":"/icons/metrics/corporeal_beast.png","Crazy Archaeologist":"/icons/metrics/crazy_archaeologist.png","Dagannoth Prime":"/icons/metrics/dagannoth_prime.png","Dagannoth Rex":"/icons/metrics/dagannoth_rex.png","Dagannoth Supreme":"/icons/metrics/dagannoth_supreme.png","Deranged Archaeologist":"/icons/metrics/deranged_archaeologist.png","Doom of Mokhaiotl":"/icons/metrics/doom_of_mokhaiotl.png","Duke Sucellus":"/icons/metrics/duke_sucellus.png","General Graardor":"/icons/metrics/general_graardor.png","Giant Mole":"/icons/metrics/giant_mole.png","Grotesque Guardians":"/icons/metrics/grotesque_guardians.png","Hespori":"/icons/metrics/hespori.png","Kalphite Queen":"/icons/metrics/kalphite_queen.png","King Black Dragon":"/icons/metrics/king_black_dragon.png","Kraken":"/icons/metrics/kraken.png","KreeArra":"/icons/metrics/kreearra.png","Kril Tsutsaroth":"/icons/metrics/kril_tsutsaroth.png","Lunar Chests":"/icons/metrics/lunar_chests.png","Mimic":"/icons/metrics/mimic.png","Nex":"/icons/metrics/nex.png","The Nightmare":"/icons/metrics/nightmare.png","Phosanis Nightmare":"/icons/metrics/phosanis_nightmare.png","Obor":"/icons/metrics/obor.png","Phantom Muspah":"/icons/metrics/phantom_muspah.png","Sarachnis":"/icons/metrics/sarachnis.png","Scorpia":"/icons/metrics/scorpia.png","Scurrius":"/icons/metrics/scurrius.png","Shellbane Gryphon":"/icons/metrics/shellbane_gryphon.png","Skotizo":"/icons/metrics/skotizo.png","Sol Heredit":"/icons/metrics/sol_heredit.png","Spindel":"/icons/metrics/spindel.png","Tempoross":"/icons/metrics/tempoross.png","The Gauntlet":"/icons/metrics/the_gauntlet.png","The Corrupted Gauntlet":"/icons/metrics/the_corrupted_gauntlet.png","The Hueycoatl":"/icons/metrics/the_hueycoatl.png","The Leviathan":"/icons/metrics/the_leviathan.png","The Whisperer":"/icons/metrics/the_whisperer.png","Theatre of Blood":"/icons/metrics/theatre_of_blood.png","Theatre of Blood Challenge Mode":"/icons/metrics/theatre_of_blood_hard_mode.png","Thermonuclear Smoke Devil":"/icons/metrics/thermonuclear_smoke_devil.png","Tombs of Amascut":"/icons/metrics/tombs_of_amascut.png","Tombs of Amascut Expert":"/icons/metrics/tombs_of_amascut_expert.png","TzKal-Zuk":"/icons/metrics/tzkal_zuk.png","TzTok-Jad":"/icons/metrics/tztok_jad.png","Vardorvis":"/icons/metrics/vardorvis.png","Venenatis":"/icons/metrics/venenatis.png","Vetion":"/icons/metrics/vetion.png","Vorkath":"/icons/metrics/vorkath.png","Wintertodt":"/icons/metrics/wintertodt.png","Yama":"/icons/metrics/yama.png","Zalcano":"/icons/metrics/zalcano.png","Zulrah":"/icons/metrics/zulrah.png"};
const bossIconPath = (name) => BOSS_ICONS[name] || `/icons/metrics/${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.png`;
const RANK_MAP = {
  owner:        {label:'Leader',        icon:'/icons/ranks/owner.png'},
  deputy_owner: {label:'Senior Staff',  icon:'/icons/ranks/deputy_owner.png'},
  administrator:{label:'Staff',         icon:'/icons/ranks/administrator.png'},
  soul:         {label:'Events Team',   icon:'/icons/ranks/soul.png'},
  astral:       {label:'Coach',         icon:'/icons/ranks/astral.png'},
  smiter:       {label:'Event Winner',  icon:'/icons/ranks/smiter.png'},
  beast:        {label:'Master',        icon:'/icons/ranks/beast.png'},
  captain:      {label:'Champion',      icon:'/icons/ranks/captain.png'},
  lieutenant:   {label:'Elder',         icon:'/icons/ranks/lieutenant.png'},
  marshal:      {label:'Veteran',       icon:'/icons/ranks/marshal.png'},
  colonel:      {label:'Senior Member', icon:'/icons/ranks/colonel.png'},
  sergeant:     {label:'Full Member',   icon:'/icons/ranks/sergeant.png'},
  corporal:     {label:'New Member',    icon:'/icons/ranks/corporal.png'},
  minion:       {label:'Minion',        icon:'/icons/ranks/minion.png'},
  recruit:      {label:'Trial Member',  icon:'/icons/ranks/recruit.png'},
  helper:       {label:'Helper',        icon:'/icons/ranks/helper.png'},
  member:       {label:'Member',        icon:''},
};

// Diary bosses: their icon and usual team sizes
const DIARY_BOSSES = {
  ToB: { icon: 'theatre_of_blood', sizes: ['Duo', 'Trio', '4s', '5s'] },
  CM: { icon: 'chambers_of_xeric_challenge_mode', sizes: ['Solo', 'Trio', '5s'] },
  ToA: { icon: 'tombs_of_amascut_expert', sizes: ['300 Solo'] },
  TFA: { icon: 'the_fractured_archive', sizes: ['Duo', 'Trio'] },
  'Fight Caves': { icon: 'tztok_jad', sizes: [''] },
  Inferno: { icon: 'tzkal_zuk', sizes: [''] },
  Colosseum: { icon: 'sol_heredit', sizes: [''] },
};
