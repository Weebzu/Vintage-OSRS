const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

const ITEM_SOURCE_MAP = {
  // Theatre of Blood
  'scythe of vitur (uncharged)': 'tob',
  'scythe of vitur': 'tob',
  'ghrazi rapier': 'tob',
  'sanguinesti staff (uncharged)': 'tob',
  'sanguinesti staff': 'tob',
  'justiciar faceguard': 'tob',
  'justiciar chestguard': 'tob',
  'justiciar legguards': 'tob',
  'avernic defender hilt': 'tob',
  // Chambers of Xeric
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
  // Tombs of Amascut
  "tumeken's shadow (uncharged)": 'toa',
  "tumeken's shadow": 'toa',
  "elidinis' ward": 'toa',
  'masori mask': 'toa',
  'masori body': 'toa',
  'masori chaps': 'toa',
  "osmumten's fang": 'toa',
  'lightbearer': 'toa',
  'breach of the scarab': 'toa',
  'eye of the corruptor': 'toa',
  'jewel of the sun': 'toa',
  'cursed phalanx': 'toa',
  // Nex
  'zaryte crossbow': 'nex',
  'torva full helm (damaged)': 'nex',
  'torva platebody (damaged)': 'nex',
  'torva platelegs (damaged)': 'nex',
  'nihil horn': 'nex',
  'nihil vambraces': 'nex',
  'ancient hilt': 'nex',
  // Delve
  'eye of ayak (uncharged)': 'delve',
  'eye of ayak': 'delve',
  'avernic treads': 'delve',
  'mokhaiotl cloth': 'delve',
};

function parseDropMessage(content) {
  // Raids: "💰 Player received special loot from a raid: Item (value coins)."
  let m = content.match(/💰 (.+?) received special loot from a raid: (.+?) \(([\d,]+) coins\)\./);
  if (m) {
    const item = m[2].trim();
    const source = ITEM_SOURCE_MAP[item.toLowerCase()] || 'unknown';
    return { player: m[1].trim(), item, value: parseInt(m[3].replace(/,/g,'')), source };
  }
  // Nex/Delve with source: "💰 Player received a drop: Item (value coins) from Source."
  m = content.match(/💰 (.+?) received a drop: (.+?) \(([\d,]+) coins\) from (.+?)\./);
  if (m) {
    const item = m[2].trim();
    const source = ITEM_SOURCE_MAP[item.toLowerCase()] || 'unknown';
    return { player: m[1].trim(), item, value: parseInt(m[3].replace(/,/g,'')), source };
  }
  // Nex/Delve no source: "💰 Player received a drop: Item (value coins)."
  m = content.match(/💰 (.+?) received a drop: (.+?) \(([\d,]+) coins\)\./);
  if (m) {
    const item = m[2].trim();
    const source = ITEM_SOURCE_MAP[item.toLowerCase()] || 'unknown';
    return { player: m[1].trim(), item, value: parseInt(m[3].replace(/,/g,'')), source };
  }
  return null;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (req.headers['x-bot-secret'] !== process.env.BOT_SECRET) return res.status(401).json({ error: 'Unauthorized' });
  const { content } = req.body;
  if (!content) return res.status(400).json({ error: 'No content' });
  const drop = parseDropMessage(content);
  if (!drop || drop.source === 'unknown') return res.status(200).json({ skipped: true });
  const { error } = await supabase.from('drops').insert([drop]);
  if (error) return res.status(500).json({ error: error.message });
  return res.status(200).json({ success: true, drop });
};
