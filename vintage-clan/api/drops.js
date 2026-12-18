const supabase = require('./_lib/supabase');

function dateRange(filter, year, month) {
  const y = Number(year);
  const m = filter === 'month' ? Number(month) : 1;
  if (!['year', 'month'].includes(filter) || !Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12) return null;
  const from = new Date(Date.UTC(y, m - 1, 1));
  const to = filter === 'year' ? new Date(Date.UTC(y + 1, 0, 1)) : new Date(Date.UTC(y, m, 1));
  return { from: from.toISOString(), to: to.toISOString() };
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  if (req.query.recent) {
    const { data, error } = await supabase
      .from('drops')
      .select('player, item, source, value, timestamp')
      .order('timestamp', { ascending: false })
      .limit(8);
    if (error) return res.status(500).json({ error: error.message });
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    return res.status(200).json(data);
  }

  const { filter, year, month } = req.query;
  const range = filter && filter !== 'all' ? dateRange(filter, year, month) : null;
  if (filter && filter !== 'all' && !range) return res.status(400).json({ error: 'Invalid year or month' });

  res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=3600');
  const { data, error } = await supabase.rpc('get_drop_summary', {
    date_filter: range ? `and timestamp >= '${range.from}' and timestamp < '${range.to}'` : ''
  });

  if (error) {
    console.error('RPC error, falling back:', error.message);
    let query = supabase
      .from('drops')
      .select('item, source, value')
      .order('timestamp', { ascending: false })
      .limit(100000);
    if (range) query = query.gte('timestamp', range.from).lt('timestamp', range.to);

    const { data: fallbackData, error: fallbackError } = await query;
    if (fallbackError) return res.status(500).json({ error: fallbackError.message });
    return res.status(200).json(fallbackData);
  }

  return res.status(200).json(data);
};
