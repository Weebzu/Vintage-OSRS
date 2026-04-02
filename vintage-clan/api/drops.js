const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const { filter, year, month } = req.query;

  // Build date filter
  let dateFilter = '';
  if (filter === 'year' && year) {
    dateFilter = `and timestamp >= '${year}-01-01T00:00:00Z' and timestamp < '${parseInt(year) + 1}-01-01T00:00:00Z'`;
  } else if (filter === 'month' && year && month) {
    const paddedMonth = String(month).padStart(2, '0');
    const nextMonth = parseInt(month) === 12
      ? `${parseInt(year) + 1}-01`
      : `${year}-${String(parseInt(month) + 1).padStart(2, '0')}`;
    dateFilter = `and timestamp >= '${year}-${paddedMonth}-01T00:00:00Z' and timestamp < '${nextMonth}-01T00:00:00Z'`;
  }

  // Use Supabase RPC to run aggregation SQL
  const { data, error } = await supabase.rpc('get_drop_summary', {
    date_filter: dateFilter || ''
  });

  if (error) {
    // Fallback: if RPC doesn't exist yet, use direct query with high limit
    console.error('RPC error, falling back:', error.message);
    let query = supabase
      .from('drops')
      .select('item, source, value')
      .order('timestamp', { ascending: false })
      .limit(100000);

    if (filter === 'year' && year) {
      query = query
        .gte('timestamp', `${year}-01-01T00:00:00Z`)
        .lt('timestamp', `${parseInt(year) + 1}-01-01T00:00:00Z`);
    } else if (filter === 'month' && year && month) {
      const paddedMonth = String(month).padStart(2, '0');
      const nextMonth = parseInt(month) === 12
        ? `${parseInt(year) + 1}-01`
        : `${year}-${String(parseInt(month) + 1).padStart(2, '0')}`;
      query = query
        .gte('timestamp', `${year}-${paddedMonth}-01T00:00:00Z`)
        .lt('timestamp', `${nextMonth}-01T00:00:00Z`);
    }

    const { data: fallbackData, error: fallbackError } = await query;
    if (fallbackError) return res.status(500).json({ error: fallbackError.message });
    return res.status(200).json(fallbackData);
  }

  return res.status(200).json(data);
};
