const fetch = require('node-fetch');
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

const GUILD_ID = process.env.DISCORD_GUILD_ID;
const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;
const CACHE_KEY = 'events';
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

let memCache = { data: null, timestamp: 0 };

const EVENT_STATUS = { 1: 'scheduled', 2: 'active', 3: 'completed', 4: 'cancelled' };
const EVENT_TYPE   = { 1: 'stage', 2: 'voice', 3: 'external' };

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

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');
  res.setHeader('Cache-Control', 'public, s-maxage=300');

  const cached = await readCache();
  if (cached) return res.status(200).json(cached);

  if (!BOT_TOKEN || !GUILD_ID) {
    return res.status(500).json({ error: 'Discord credentials not configured' });
  }

  try {
    const response = await fetch(
      `https://discord.com/api/v10/guilds/${GUILD_ID}/scheduled-events?with_user_count=true`,
      { headers: { Authorization: `Bot ${BOT_TOKEN}`, 'Content-Type': 'application/json' } }
    );

    if (!response.ok) throw new Error(`Discord API ${response.status}: ${await response.text()}`);

    const raw = await response.json();
    const events = raw
      .filter(e => e.status !== 3 && e.status !== 4)
      .map(e => ({
        id:          e.id,
        name:        e.name,
        description: e.description || '',
        status:      EVENT_STATUS[e.status] || 'scheduled',
        type:        EVENT_TYPE[e.entity_type] || 'event',
        start:       e.scheduled_start_time,
        end:         e.scheduled_end_time || null,
        location:    e.entity_metadata?.location || null,
        interested:  e.user_count || 0,
        image:       e.image ? `https://cdn.discordapp.com/guild-events/${e.id}/${e.image}.png` : null,
        creator:     e.creator?.username || null,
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
