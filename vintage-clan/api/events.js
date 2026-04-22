const fetch = require('node-fetch');
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

const SESH_API_KEY = process.env.SESH_API_KEY;
const CACHE_KEY = 'events';
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

let memCache = { data: null, timestamp: 0 };

async function readCache() {
  if (memCache.data && Date.now() - memCache.timestamp < CACHE_TTL_MS) return memCache.data;
  const { data } = await supabase.from('api_cache').select('data, cached_at').eq('key', CACHE_KEY).single();
  if (data && Date.now() - new Date(data.cached_at).getTime() < CACHE_TTL_MS) {
    memCache = { data: data.data, timestamp: new Date(data.cached_at).getTime() };
    return data.data;
  }
  return null;
}

async function writeCache(payload) {
  memCache = { data: payload, timestamp: Date.now() };
  await supabase.from('api_cache').upsert({ key: CACHE_KEY, data: payload, cached_at: new Date().toISOString() });
}

function getRsvpCount(rsvpOptions) {
  if (!Array.isArray(rsvpOptions)) return 0;
  return rsvpOptions.reduce((sum, opt) => sum + (opt.count || opt.rsvp_count || opt.total || 0), 0);
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');
  res.setHeader('Cache-Control', 'public, s-maxage=300');

  const cached = await readCache();
  if (cached) return res.status(200).json(cached);

  if (!SESH_API_KEY) {
    return res.status(500).json({ error: 'Sesh API key not configured' });
  }

  try {
    // Fetch events from 60 days ago onwards so the calendar has history
    const startAfter = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString();
    const url = `https://sesh.fyi/api/v1/events?limit=100&start_after=${encodeURIComponent(startAfter)}`;

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${SESH_API_KEY}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) throw new Error(`Sesh API ${response.status}: ${await response.text()}`);

    const json = await response.json();
    const events = (json.data || [])
      .map(e => ({
        id:          e.id,
        name:        e.name,
        description: e.description || '',
        status:      'scheduled',
        type:        'event',
        start:       e.start_time,
        end:         e.end_time || null,
        location:    e.location || null,
        interested:  getRsvpCount(e.rsvp_options),
        image:       e.image_url || null,
        creator:     e.author_name || null,
      }))
      .sort((a, b) => new Date(a.start) - new Date(b.start));

    await writeCache(events);
    res.status(200).json(events);
  } catch (err) {
    console.error('Events API error:', err.message);
    const stale = await readCache().catch(() => null);
    if (stale) return res.status(200).json(stale);
    res.status(502).json({ error: 'Could not fetch events', detail: err.message });
  }
};
