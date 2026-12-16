const supabase = require('./_lib/supabase');

const ITEM_SOURCE_MAP = {
  'scythe of vitur (uncharged)': 'tob',
  'scythe of vitur': 'tob',
  'ghrazi rapier': 'tob',
  'sanguinesti staff (uncharged)': 'tob',
  'sanguinesti staff': 'tob',
  'justiciar faceguard': 'tob',
  'justiciar chestguard': 'tob',
  'justiciar legguards': 'tob',
  'avernic defender hilt': 'tob',
  'twisted bow': 'cox',
  'kodai insignia': 'cox',
  'elder maul': 'cox',
  'dragon claws': 'cox',
  'ancestral hat': 'cox',
  'ancestral robe top': 'cox',
  'ancestral robe bottom': 'cox',
  'dexterous prayer scroll': 'cox',
  'arcane prayer scroll': 'cox',
  "dinh's bulwark": 'cox',
  'dragon hunter crossbow': 'cox',
  'twisted buckler': 'cox',
  "tumeken's shadow (uncharged)": 'toa',
  "tumeken's shadow": 'toa',
  "elidinis' ward": 'toa',
  'masori mask': 'toa',
  'masori body': 'toa',
  'masori chaps': 'toa',
  "osmumten's fang": 'toa',
  'lightbearer': 'toa',
  'cursed phalanx': 'toa',
  'zaryte crossbow': 'nex',
  'torva full helm (damaged)': 'nex',
  'torva platebody (damaged)': 'nex',
  'torva platelegs (damaged)': 'nex',
  'nihil horn': 'nex',
  'nihil vambraces': 'nex',
  'ancient hilt': 'nex',
  'eye of ayak (uncharged)': 'delve',
  'eye of ayak': 'delve',
  'avernic treads': 'delve',
  'mokhaiotl cloth': 'delve',
  'rondache': 'tfa',
  "zorya's tome (uncharged)": 'tfa',
  "zorya's tome": 'tfa',
  'horn of bran': 'tfa',
  'ascension crossbows': 'tfa',
  'obligator (uncharged)': 'tfa',
  'obligator': 'tfa',
  'nightmare staff': 'nightmare',
  "inquisitor's mace": 'nightmare',
  "inquisitor's great helm": 'nightmare',
  "inquisitor's hauberk": 'nightmare',
  "inquisitor's plateskirt": 'nightmare',
  'eldritch orb': 'nightmare',
  'harmonised orb': 'nightmare',
  'volatile orb': 'nightmare',
  'oathplate helm': 'yama',
  'oathplate chest': 'yama',
  'oathplate legs': 'yama',
  'soulflame horn': 'yama',
};

// Cache item mapping for the lifetime of the function instance
let itemMappingCache = null;

async function getItemMapping() {
  if (itemMappingCache) return itemMappingCache;
  try {
    const res = await fetch('https://prices.runescape.wiki/api/v1/osrs/mapping', {
      headers: { 'User-Agent': 'Vintage OSRS Clan Website - contact via discord.gg/vintageosrs' }
    });
    const data = await res.json();
    // Build name -> id map (lowercase)
    const map = {};
    for (const item of data) {
      map[item.name.toLowerCase()] = item.id;
    }
    itemMappingCache = map;
    return map;
  } catch (e) {
    console.error('Failed to fetch item mapping:', e.message);
    return {};
  }
}

async function getGePrice(itemName) {
  try {
    const mapping = await getItemMapping();
    // Try exact name first, then without (uncharged)/(damaged) suffix
    const cleanName = itemName.toLowerCase().replace(' (uncharged)', '').replace(' (damaged)', '');
    const id = mapping[itemName.toLowerCase()] || mapping[cleanName];
    if (!id) return 0;

    const res = await fetch(`https://prices.runescape.wiki/api/v1/osrs/latest?id=${id}`, {
      headers: { 'User-Agent': 'Vintage OSRS Clan Website - contact via discord.gg/vintageosrs' }
    });
    const data = await res.json();
    const price = data.data?.[id]?.high || data.data?.[id]?.low || 0;
    return price;
  } catch (e) {
    console.error('Failed to fetch GE price:', e.message);
    return 0;
  }
}

function stripEscapes(str) {
  str = str.replace(/^<:[^:]+:\d+>/, '').trim();
  return str.replace(/\\([:()\[\].*_~`>|])/g, '$1');
}

function parseDropMessage(raw) {
  const content = stripEscapes(raw);

  // With value
  let m = content.match(/(.+?) received special loot from a raid: (.+?) \(([\d,]+) coins\)\./);
  if (m) {
    const item = m[2].trim();
    const source = ITEM_SOURCE_MAP[item.toLowerCase()] || 'unknown';
    return { player: m[1].trim(), item, value: parseInt(m[3].replace(/,/g, '')), source };
  }
  m = content.match(/(.+?) received a drop: (.+?) \(([\d,]+) coins\) from (.+?)\./);
  if (m) {
    const item = m[2].trim();
    const source = ITEM_SOURCE_MAP[item.toLowerCase()] || 'unknown';
    return { player: m[1].trim(), item, value: parseInt(m[3].replace(/,/g, '')), source };
  }
  m = content.match(/(.+?) received a drop: (.+?) \(([\d,]+) coins\)\./);
  if (m) {
    const item = m[2].trim();
    const source = ITEM_SOURCE_MAP[item.toLowerCase()] || 'unknown';
    return { player: m[1].trim(), item, value: parseInt(m[3].replace(/,/g, '')), source };
  }

  // Without value
  m = content.match(/(.+?) received special loot from a raid: (.+?)\./);
  if (m) {
    const item = m[2].trim();
    const source = ITEM_SOURCE_MAP[item.toLowerCase()] || 'unknown';
    return { player: m[1].trim(), item, value: 0, source };
  }
  m = content.match(/(.+?) received a drop: (.+?) from (.+?)\./);
  if (m) {
    const item = m[2].trim();
    const source = ITEM_SOURCE_MAP[item.toLowerCase()] || 'unknown';
    return { player: m[1].trim(), item, value: 0, source };
  }
  m = content.match(/(.+?) received a drop: (.+?)\./);
  if (m) {
    const item = m[2].trim();
    const source = ITEM_SOURCE_MAP[item.toLowerCase()] || 'unknown';
    return { player: m[1].trim(), item, value: 0, source };
  }

  return null;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (req.headers['x-bot-secret'] !== process.env.BOT_SECRET) return res.status(401).json({ error: 'Unauthorized' });

  const { content, message_id, timestamp } = req.body;
  if (!content) return res.status(400).json({ error: 'No content' });

  const drop = parseDropMessage(content);
  if (!drop || drop.source === 'unknown') return res.status(200).json({ skipped: true, reason: 'not a tracked item' });

  // Fetch GE price if value is 0
  if (drop.value === 0) {
    drop.value = await getGePrice(drop.item);
  }

  const record = { ...drop };
  if (message_id) record.message_id = message_id;
  if (timestamp) record.timestamp = timestamp;

  const { error } = await supabase.from('drops').insert([record]);

  if (error) {
    if (error.code === '23505') return res.status(200).json({ skipped: true, reason: 'duplicate' });
    return res.status(500).json({ error: error.message });
  }

  return res.status(200).json({ success: true, drop: record });
};
