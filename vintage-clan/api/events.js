const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');
  res.setHeader('Cache-Control', 'public, s-maxage=300');

  try {
    const { data, error } = await supabase
      .from('api_cache')
      .select('data')
      .eq('key', 'events')
      .single();

    if (error || !data) return res.status(200).json([]);
    return res.status(200).json(data.data || []);
  } catch (err) {
    console.error('Events read error:', err.message);
    res.status(502).json({ error: 'Could not load events', detail: err.message });
  }
};
