const fetch = require('node-fetch');

const GUILD_ID = process.env.DISCORD_GUILD_ID;
const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;

let cache = { data: null, timestamp: 0 };
const CACHE_TTL = 2 * 60 * 1000; // 2 minutes

const EVENT_STATUS = { 1: 'scheduled', 2: 'active', 3: 'completed', 4: 'cancelled' };
const EVENT_TYPE   = { 1: 'stage', 2: 'voice', 3: 'external' };

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');
  res.setHeader('Cache-Control', 'public, s-maxage=120');

  if (cache.data && Date.now() - cache.timestamp < CACHE_TTL) {
    return res.status(200).json(cache.data);
  }

  if (!BOT_TOKEN || !GUILD_ID) {
    return res.status(500).json({ error: 'Discord credentials not configured' });
  }

  try {
    const response = await fetch(
      `https://discord.com/api/v10/guilds/${GUILD_ID}/scheduled-events?with_user_count=true`,
      {
        headers: {
          Authorization: `Bot ${BOT_TOKEN}`,
          'Content-Type': 'application/json',
        }
      }
    );

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Discord API ${response.status}: ${text}`);
    }

    const raw = await response.json();

    // Normalise events into a clean structure
    const events = raw
      .filter(e => e.status !== 3 && e.status !== 4) // hide completed/cancelled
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
        image:       e.image
          ? `https://cdn.discordapp.com/guild-events/${e.id}/${e.image}.png`
          : null,
        creator:     e.creator?.username || null,
      }))
      .sort((a, b) => new Date(a.start) - new Date(b.start));

    cache = { data: events, timestamp: Date.now() };
    res.status(200).json(events);

  } catch (err) {
    console.error('Events API error:', err.message);
    if (cache.data) return res.status(200).json(cache.data);
    res.status(502).json({ error: 'Could not fetch events from Discord', detail: err.message });
  }
};
