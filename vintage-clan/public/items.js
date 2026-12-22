// In-game names the wiki has no single image for. Chompy bird hats all share one name, so they use the first hat's icon.
const ICON_NAMES = {
  'scythe of vitur': 'Scythe of Vitur (uncharged)',
  'eye of ayak': 'Eye of Ayak (uncharged)',
  'chompy bird hat': 'Chompy bird hat (ogre bowman)',
};

// 7-column grid. null = empty spacer cell
const GEAR = [
  ['Torva full helm', 'Torva full helm'],
  ['Masori mask (f)', 'Masori mask (f)'],
  ['Ancestral hat', 'Ancestral hat'],
  ["Inquisitor's great helm", "Inquisitor's great helm"],
  ['Oathplate chest', 'Oathplate chest'],
  ['Void ranger helm', 'Void ranger helm'],
  ['Elite void top', 'Elite void top'],

  ['Torva platebody', 'Torva platebody'],
  ['Masori body (f)', 'Masori body (f)'],
  ['Ancestral robe top', 'Ancestral robe top'],
  ["Inquisitor's hauberk", "Inquisitor's hauberk"],
  ['Oathplate legs', 'Oathplate legs'],
  ['Void knight gloves', 'Void knight gloves'],
  ['Elite void robe', 'Elite void robe'],

  ['Torva platelegs', 'Torva platelegs'],
  ['Masori chaps (f)', 'Masori chaps (f)'],
  ['Ancestral robe bottom', 'Ancestral robe bottom'],
  ["Inquisitor's plateskirt", "Inquisitor's plateskirt"],
  ['Avernic treads (max)', 'Avernic treads (max)'],
  ['Ultor ring', 'Ultor ring'],
  ['Lightbearer', 'Lightbearer'],

  ['Scythe of Vitur', 'Scythe of Vitur (uncharged)'],
  ['Twisted bow', 'Twisted bow'],
  ["Tumeken's shadow", "Tumeken's shadow (uncharged)"],
  ['Obligator', 'Obligator'],
  ['Amulet of rancour', 'Amulet of rancour'],
  ['Necklace of rupture', 'Necklace of rupture'],
  ['Occult necklace', 'Occult necklace'],

  ['Infernal cape', 'Infernal cape'],
  ["Dizana's quiver", "Dizana's quiver"],
  ['Imbued Saradomin cape', 'Imbued Saradomin cape'],
  ['Elder maul', 'Elder maul'],
  ['Bandos godsword', 'Bandos godsword'],
  ['Tonalztics of Ralos', 'Tonalztics of Ralos'],

  null,
  ['Ferocious gloves', 'Ferocious gloves'],
  ['Zaryte vambraces', 'Zaryte vambraces'],
  ['Confliction gauntlets', 'Confliction gauntlets'],
  ["Osmumten's fang", "Osmumten's fang"],
  ['Avernic defender', 'Avernic defender'],
  ['Ascension crossbows', 'Ascension crossbows'],

  null,
  ['Dragon claws', 'Dragon claws'],
  ['Zaryte crossbow', 'Zaryte crossbow'],
  ["Zorya's tome", "Zorya's tome"],
  ['Crimson kisten', 'Crimson kisten'],
  ['Voidwaker', 'Voidwaker'],
  ['Eye of Ayak', 'Eye of Ayak (uncharged)'],

  null,
];

function itemName(name) {
  return name.replace(' (uncharged)', '').replace(' (damaged)', '');
}

function iconFile(name) {
  return ICON_NAMES[itemName(name).toLowerCase()] || name;
}

function iconSlug(file) {
  return file.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

// Icons are stored in /icons/items; anything not saved yet comes through the cached wiki proxy.
function itemIcon(file) {
  const node = document.createElement('img');
  node.src = '/icons/items/' + iconSlug(file) + '.png';
  node.alt = '';
  node.loading = 'lazy';
  node.onerror = () => {
    if (node.dataset.fallback) return void (node.style.visibility = 'hidden');
    node.dataset.fallback = '1';
    node.src = '/api/icons?v=2&wiki=' + encodeURIComponent(file);
  };
  return node;
}

if (typeof module !== 'undefined') module.exports = { GEAR, iconFile, iconSlug };
