const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

async function getItemMapping() {
  const res = await fetch('https://prices.runescape.wiki/api/v1/osrs/mapping', {
    headers: { 'User-Agent': 'Vintage OSRS Clan Website - contact via discord.gg/vintageosrs' }
  });
  const data = await res.json();
  const map = {};
  for (const item of data) {
    map[item.name.toLowerCase()] = item.id;
  }
  return map;
}

async function getGePrice(itemName, mapping) {
  const cleanName = itemName.toLowerCase().replace(' (uncharged)', '').replace(' (damaged)', '');
  const id = mapping[itemName.toLowerCase()] || mapping[cleanName];
  if (!id) return 0;
  const res = await fetch(`https://prices.runescape.wiki/api/v1/osrs/latest?id=${id}`, {
    headers: { 'User-Agent': 'Vintage OSRS Clan Website - contact via discord.gg/vintageosrs' }
  });
  const data = await res.json();
  return data.data?.[id]?.high || data.data?.[id]?.low || 0;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (req.headers['x-bot-secret'] !== process.env.BOT_SECRET) return res.status(401).json({ error: 'Unauthorized' });

  try {
    // Fetch all rows with value = 0
    const { data: rows, error } = await supabase
      .from('drops')
      .select('id, item')
      .eq('value', 0);

    if (error) return res.status(500).json({ error: error.message });
    if (!rows.length) return res.status(200).json({ message: 'No rows to update', updated: 0 });

    console.log(`[backfill-prices] Found ${rows.length} rows with value=0`);

    const mapping = await getItemMapping();
    let updated = 0;
    let failed = 0;

    // Process in batches of 10 to avoid rate limiting
    for (let i = 0; i < rows.length; i += 10) {
      const batch = rows.slice(i, i + 10);
      await Promise.all(batch.map(async (row) => {
        const price = await getGePrice(row.item, mapping);
        if (price > 0) {
          const { error: updateError } = await supabase
            .from('drops')
            .update({ value: price })
            .eq('id', row.id);
          if (updateError) { failed++; console.error(`Failed to update ${row.id}:`, updateError.message); }
          else updated++;
        } else {
          failed++;
          console.log(`No price found for: ${row.item}`);
        }
      }));
      // Small delay between batches
      await new Promise(r => setTimeout(r, 200));
    }

    return res.status(200).json({ message: 'Done', updated, failed, total: rows.length });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
};
