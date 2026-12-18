// Spell + rune data for the Rune Calculator page.
//
// Only rune TYPES matter to the calculator (quantities don't change which
// runes you need to carry), so each spell just lists the runes it uses.
// Rune requirements were checked against the OSRS Wiki spellbook pages.
//
// Some spells are shown (to keep the layout like the in-game one) but can't be
// selected: the home and minigame teleports cost no runes, and Enchant
// Crossbow Bolt's runes depend on which bolt you're enchanting.

// Spellbook ids match SPELLBOOKS in data.js:
//   0 Standard, 1 Ancient, 2 Lunar, 3 Arceuus

// Display order for runes in the results.
const RUNE_ORDER = [
  "air", "water", "earth", "fire",
  "mind", "body", "cosmic", "chaos", "nature", "law",
  "death", "blood", "soul", "astral", "wrath",
];

const RUNE_NAMES = {
  air: "Air", water: "Water", earth: "Earth", fire: "Fire",
  mind: "Mind", body: "Body", cosmic: "Cosmic", chaos: "Chaos",
  nature: "Nature", law: "Law", death: "Death", blood: "Blood",
  soul: "Soul", astral: "Astral", wrath: "Wrath",
};

// Combination runes: one rune that counts as both of its elemental runes.
const COMBINATION_RUNES = {
  dust: { name: "Dust", runes: ["air", "earth"] },
  mist: { name: "Mist", runes: ["air", "water"] },
  mud: { name: "Mud", runes: ["water", "earth"] },
  smoke: { name: "Smoke", runes: ["air", "fire"] },
  steam: { name: "Steam", runes: ["water", "fire"] },
  lava: { name: "Lava", runes: ["earth", "fire"] },
  aether: { name: "Aether", runes: ["soul", "cosmic"] },
};

// Item ids for each rune, used to show the local copy of its icon
// (<LOCAL_IMG_DIR>/<id>.png, saved by the image scraper). The wiki image is the
// backup if a local file is missing. Keys must match RUNE_NAMES / COMBINATION_RUNES.
const RUNE_ITEM_IDS = {
  air: 556, water: 555, earth: 557, fire: 554,
  mind: 558, body: 559, cosmic: 564, chaos: 562, nature: 561, law: 563,
  death: 560, blood: 565, soul: 566, astral: 9075, wrath: 21880,
  dust: 4696, mist: 4695, mud: 4698, smoke: 4697, steam: 4694, lava: 4699, aether: 30844,
};

// [name, magic level, "runes used", optional wiki icon name if it differs,
//  optional note - spells with a note are shown but not selectable]
const SPELL_DEFS = {
  0: [
    ["Confuse", 3, "earth water body"],
    ["Enchant Crossbow Bolt", 4, "", null, "runes depend on the bolt, so it can't be selected"],
    ["Weaken", 11, "earth water body"],
    ["Curse", 19, "earth water body"],
    ["Bind", 20, "earth water nature"],
    ["Snare", 50, "earth water nature"],
    ["Vulnerability", 66, "earth water soul"],
    ["Enfeeble", 73, "earth water soul"],
    ["Entangle", 79, "earth water nature"],
    ["Stun", 80, "earth water soul"],
    ["Tele Block", 85, "chaos death law"],

    ["Wind Strike", 1, "air mind"],
    ["Water Strike", 5, "air water mind"],
    ["Earth Strike", 9, "air earth mind"],
    ["Fire Strike", 13, "air fire mind"],
    ["Wind Bolt", 17, "air chaos"],
    ["Water Bolt", 23, "air water chaos"],
    ["Earth Bolt", 29, "air earth chaos"],
    ["Fire Bolt", 35, "air fire chaos"],
    ["Crumble Undead", 39, "air earth chaos"],
    ["Wind Blast", 41, "air death"],
    ["Water Blast", 47, "air water death"],
    ["Iban Blast", 50, "fire death"],
    ["Magic Dart", 50, "death mind"],
    ["Earth Blast", 53, "air earth death"],
    ["Fire Blast", 59, "air fire death"],
    ["Saradomin Strike", 60, "air fire blood"],
    ["Claws of Guthix", 60, "air fire blood"],
    ["Flames of Zamorak", 60, "air fire blood"],
    ["Wind Wave", 62, "air blood"],
    ["Water Wave", 65, "air water blood"],
    ["Earth Wave", 70, "air earth blood"],
    ["Fire Wave", 75, "air fire blood"],
    ["Charge", 80, "air fire blood"],
    ["Wind Surge", 81, "air wrath"],
    ["Water Surge", 85, "air water wrath"],
    ["Earth Surge", 90, "air earth wrath"],
    ["Fire Surge", 95, "air fire wrath"],

    ["Bones to Bananas", 15, "earth water nature"],
    ["Low Level Alchemy", 21, "fire nature"],
    ["Superheat Item", 43, "fire nature"],
    ["High Level Alchemy", 55, "fire nature"],
    ["Bones to Peaches", 60, "earth water nature"],

    ["Lvl-1 Enchant", 7, "water cosmic"],
    ["Lvl-2 Enchant", 27, "air cosmic"],
    ["Lvl-3 Enchant", 49, "fire cosmic"],
    ["Lvl-4 Enchant", 57, "earth cosmic"],
    ["Lvl-5 Enchant", 68, "earth water cosmic"],
    ["Lvl-6 Enchant", 87, "earth fire cosmic"],
    ["Lvl-7 Enchant", 93, "blood cosmic soul"],
    ["Charge Water Orb", 56, "water cosmic"],
    ["Charge Earth Orb", 60, "earth cosmic"],
    ["Charge Fire Orb", 63, "fire cosmic"],
    ["Charge Air Orb", 66, "air cosmic"],

    ["Telekinetic Grab", 33, "air law"],
    ["Varrock Teleport", 25, "air fire law"],
    ["Lumbridge Teleport", 31, "air earth law"],
    ["Falador Teleport", 37, "air water law"],
    ["Teleport to House", 40, "air earth law"],
    ["Camelot Teleport", 45, "air law"],
    ["Kourend Castle Teleport", 48, "fire water law"],
    ["Ardougne Teleport", 51, "water law"],
    ["Civitas illa Fortis Teleport", 54, "earth fire law"],
    ["Watchtower Teleport", 58, "earth law"],
    ["Trollheim Teleport", 61, "fire law"],
    ["Ape Atoll Teleport", 64, "fire water law", "Ape Atoll Teleport (standard)"],
    ["Teleport to Boat", 67, "earth water law"],
    ["Teleother Lumbridge", 74, "earth law soul"],
    ["Teleother Falador", 82, "water law soul"],
    ["Teleport to Target", 85, "chaos death law"],
    ["Teleother Camelot", 90, "law soul"],
  ],
  1: [
    ["Smoke Rush", 50, "air fire chaos death"],
    ["Shadow Rush", 52, "air chaos death soul"],
    ["Paddewwa Teleport", 54, "air fire law"],
    ["Blood Rush", 56, "blood chaos death"],
    ["Ice Rush", 58, "water chaos death"],
    ["Senntisten Teleport", 60, "law soul"],
    ["Smoke Burst", 62, "air fire chaos death"],
    ["Shadow Burst", 64, "air chaos death soul"],
    ["Kharyrll Teleport", 66, "blood law"],
    ["Blood Burst", 68, "blood chaos death"],
    ["Ice Burst", 70, "water chaos death"],
    ["Lassar Teleport", 72, "water law"],
    ["Smoke Blitz", 74, "air fire blood death"],
    ["Shadow Blitz", 76, "air blood death soul"],
    ["Dareeyak Teleport", 78, "air fire law"],
    ["Blood Blitz", 80, "blood death"],
    ["Ice Blitz", 82, "water blood death"],
    ["Carrallanger Teleport", 84, "law soul"],
    ["Teleport to Target", 85, "chaos death law"],
    ["Smoke Barrage", 86, "air fire blood death"],
    ["Shadow Barrage", 88, "air blood death soul"],
    ["Annakarl Teleport", 90, "blood law"],
    ["Blood Barrage", 92, "blood death soul"],
    ["Ice Barrage", 94, "water blood death"],
    ["Ghorrock Teleport", 96, "water law"],
  ],
  2: [
    ["Bake Pie", 65, "fire water astral"],
    ["Geomancy", 65, "earth astral nature"],
    ["Cure Plant", 66, "earth astral"],
    ["Monster Examine", 66, "astral cosmic mind"],
    ["Astral Contact", 67, "air astral cosmic"],
    ["Cure Other", 68, "earth astral law"],
    ["Humidify", 68, "fire water astral"],
    ["Moonclan Teleport", 69, "earth astral law"],
    ["Tele Group Moonclan", 70, "earth astral law"],
    ["Cure Me", 71, "astral cosmic law"],
    ["Hunter Kit", 71, "earth astral"],
    ["Ourania Teleport", 71, "earth astral law"],
    ["Waterbirth Teleport", 72, "water astral law"],
    ["Tele Group Waterbirth", 73, "water astral law"],
    ["Cure Group", 74, "astral cosmic law"],
    ["Stat Spy", 75, "astral body cosmic"],
    ["Barbarian Teleport", 75, "fire astral law"],
    ["Tele Group Barbarian", 76, "fire astral law"],
    ["Spin Flax", 76, "air astral nature"],
    ["Superglass Make", 77, "air fire astral"],
    ["Tan Leather", 78, "fire astral nature"],
    ["Khazard Teleport", 78, "water astral law"],
    ["Dream", 79, "astral body cosmic"],
    ["Tele Group Khazard", 79, "water astral law"],
    ["String Jewellery", 80, "earth water astral"],
    ["Stat Restore Pot Share", 81, "earth water astral"],
    ["Magic Imbue", 82, "fire water astral"],
    ["Fertile Soil", 83, "earth astral nature"],
    ["Boost Potion Share", 84, "earth water astral"],
    ["Fishing Guild Teleport", 85, "water astral law"],
    ["Teleport to Target", 85, "chaos death law"],
    ["Plank Make", 86, "earth astral nature"],
    ["Tele Group Fishing Guild", 86, "water astral law"],
    ["Catherby Teleport", 87, "water astral law"],
    ["Tele Group Catherby", 88, "water astral law"],
    ["Recharge Dragonstone", 89, "water astral soul"],
    ["Ice Plateau Teleport", 89, "water astral law"],
    ["Tele Group Ice Plateau", 90, "water astral law"],
    ["Energy Transfer", 91, "astral law nature"],
    ["Heal Other", 92, "astral blood law"],
    ["Vengeance Other", 93, "earth astral death"],
    ["Vengeance", 94, "earth astral death"],
    ["Heal Group", 95, "astral blood law"],
    ["Spellbook Swap", 96, "astral cosmic law"],
  ],
  3: [
    ["Arceuus Library Teleport", 6, "earth law"],
    ["Basic Reanimation", 16, "body nature"],
    ["Draynor Manor Teleport", 17, "earth water law"],
    ["Battlefront Teleport", 23, "earth fire law"],
    ["Mind Altar Teleport", 28, "law mind"],
    ["Respawn Teleport", 34, "law soul"],
    ["Ghostly Grasp", 35, "air chaos"],
    ["Resurrect Lesser Ghost", 38, "air cosmic mind"],
    ["Resurrect Lesser Skeleton", 38, "air cosmic mind"],
    ["Resurrect Lesser Zombie", 38, "air cosmic mind"],
    ["Salve Graveyard Teleport", 40, "law soul"],
    ["Adept Reanimation", 41, "body nature soul"],
    ["Inferior Demonbane", 44, "fire chaos"],
    ["Shadow Veil", 47, "earth fire cosmic"],
    ["Fenkenstrain's Castle Teleport", 48, "earth law soul"],
    ["Dark Lure", 50, "death nature"],
    ["Skeletal Grasp", 56, "earth death"],
    ["Resurrect Superior Ghost", 57, "earth cosmic death"],
    ["Resurrect Superior Skeleton", 57, "earth cosmic death"],
    ["Resurrect Superior Zombie", 57, "earth cosmic death"],
    ["Mark of Darkness", 59, "cosmic soul"],
    ["West Ardougne Teleport", 61, "law soul"],
    ["Superior Demonbane", 62, "fire soul"],
    ["Lesser Corruption", 64, "death soul"],
    ["Harmony Island Teleport", 65, "law nature soul"],
    ["Vile Vigour", 66, "air soul"],
    ["Degrime", 70, "earth nature"],
    ["Cemetery Teleport", 71, "blood law soul"],
    ["Expert Reanimation", 72, "blood nature soul"],
    ["Ward of Arceuus", 73, "cosmic nature soul"],
    ["Resurrect Greater Ghost", 76, "fire blood cosmic"],
    ["Resurrect Greater Skeleton", 76, "fire blood cosmic"],
    ["Resurrect Greater Zombie", 76, "fire blood cosmic"],
    ["Resurrect Crops", 78, "earth blood nature soul"],
    ["Undead Grasp", 79, "fire blood"],
    ["Death Charge", 80, "blood death soul"],
    ["Dark Demonbane", 82, "fire soul"],
    ["Barrows Teleport", 83, "blood law soul"],
    ["Demonic Offering", 84, "soul wrath"],
    ["Greater Corruption", 85, "blood soul"],
    ["Teleport to Target", 85, "chaos death law"],
    ["Master Reanimation", 90, "blood nature soul"],
    ["Ape Atoll Teleport", 90, "blood law soul", "Ape Atoll Teleport (Arceuus)"],
    ["Sinister Offering", 92, "blood wrath"],
  ],
};

// Wiki file name for a spell/rune image, e.g. "Wind Strike" -> "Wind_Strike.png".
function wikiImageFile(name) {
  return (
    encodeURIComponent(name.replace(/ /g, "_"))
      .replace(/'/g, "%27")
      .replace(/\(/g, "%28")
      .replace(/\)/g, "%29") + ".png"
  );
}

// Columns in each spellbook's in-game layout.
const SPELLBOOK_COLUMNS = { 0: 7, 1: 4, 2: 6, 3: 6 };

const HOME_TELEPORTS = {
  0: "Lumbridge Home Teleport",
  1: "Edgeville Home Teleport",
  2: "Lunar Home Teleport",
  3: "Arceuus Home Teleport",
};

// Non-rune items a spell needs, shown alongside the runes in the results.
const SPELL_EXTRA_ITEMS = {
  "0:Ape Atoll Teleport": [{ name: "Banana", icon: "Banana.png" }],
};

// Spellbook id -> spells in on-screen order (lowest magic level first, with
// the home and minigame teleports at the start):
//   { key, name, level, runes: [...], icon, inert, note, items }
const SPELLBOOK_SPELLS = {};
Object.keys(SPELL_DEFS).forEach((sb) => {
  const spells = SPELL_DEFS[sb]
    .map(([name, level, runes, iconName, note]) => {
      const key = `${sb}:${name}`;
      return {
        key,
        name,
        level,
        runes: runes ? runes.split(" ") : [],
        icon: wikiImageFile(iconName || name),
        inert: Boolean(note),
        note: note || "",
        items: SPELL_EXTRA_ITEMS[key] || [],
      };
    })
    .sort((a, b) => a.level - b.level);

  const free = [HOME_TELEPORTS[sb], "Minigame Teleport"].map((name) => ({
    key: `${sb}:${name}`,
    name,
    level: 0,
    runes: [],
    icon: wikiImageFile(name),
    inert: true,
    note: "no runes needed",
    items: [],
  }));

  SPELLBOOK_SPELLS[sb] = [...free, ...spells];
});