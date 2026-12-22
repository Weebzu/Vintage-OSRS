const supabase = require('./_lib/supabase');

// The bot posts the Discord server's upcoming events here; the home page reads them back.
module.exports = async (req, res) => {
  if (req.method === 'GET') {
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    res.setHeader('Access-Control-Allow-Origin', '*');
    const { data } = await supabase.from('api_cache').select('data').eq('key', 'events').single();
    return res.status(200).json(data?.data || []);
  }

  if (req.method === 'POST') {
    if (req.headers['x-bot-secret'] !== process.env.BOT_SECRET) return res.status(401).json({ error: 'Unauthorized' });
    if (!Array.isArray(req.body)) return res.status(400).json({ error: 'Expected array of events' });
    const { error } = await supabase.from('api_cache').upsert({ key: 'events', data: req.body, cached_at: new Date().toISOString() });
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ ok: true, count: req.body.length });
  }

  return res.status(405).end();
};
