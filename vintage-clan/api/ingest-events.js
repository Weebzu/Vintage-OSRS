const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);
const BOT_SECRET = process.env.BOT_SECRET;

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  if (req.headers['x-bot-secret'] !== BOT_SECRET) return res.status(401).json({ error: 'Unauthorized' });

  const events = req.body;
  if (!Array.isArray(events)) return res.status(400).json({ error: 'Expected array of events' });

  const { error } = await supabase.from('api_cache').upsert({
    key: 'events',
    data: events,
    cached_at: new Date().toISOString(),
  });

  if (error) {
    console.error('ingest-events write error:', error.message);
    return res.status(500).json({ error: error.message });
  }

  res.status(200).json({ ok: true, count: events.length });
};
