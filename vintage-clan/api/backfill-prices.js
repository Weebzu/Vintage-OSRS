const supabase = require('./_lib/supabase');
const { getGePrice } = require('./_lib/prices');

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

    let updated = 0;
    let failed = 0;

    for (let i = 0; i < rows.length; i += 10) {
      const batch = rows.slice(i, i + 10);
      await Promise.all(batch.map(async (row) => {
        const price = await getGePrice(row.item);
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
    }

    return res.status(200).json({ message: 'Done', updated, failed, total: rows.length });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
};
