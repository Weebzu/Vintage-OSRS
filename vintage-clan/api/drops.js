const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const { filter, year, month } = req.query;

  let query = supabase
    .from('drops')
    .select('*')
    .order('timestamp', { ascending: false });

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

  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  return res.status(200).json(data);
};
