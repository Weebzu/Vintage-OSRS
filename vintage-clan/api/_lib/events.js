const fetch = require('node-fetch');
const { createClient } = require('@supabase/supabase-js');

const supabase  = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);
const BOT_TOKEN = process.env.EVENTS_BOT_TOKEN;
const GUILD_ID  = process.env.DISCORD_GUILD_ID;

const EVENT_STATUS = { 1: 'scheduled', 2: 'active', 3: 'completed', 4: 'cancelled' };

function mapEvent(e) {
  return {
    id:          e.id,
    name:        e.name,
    description: e.description || '',
    status:      EVENT_STATUS[e.status] || 'scheduled',
    type:        'event',
    start:       e.scheduled_start_time,
    end:         e.scheduled_end_time || null,
    location:    e.entity_metadata?.location || null,
    interested:  e.user_count || 0,
    image:       e.image ? `https://cdn.discordapp.com/guild-events/${e.id}/${e.image}.png` : null,
    creator:     e.creator?.username || null,
  };
}

async function fetchAllDiscordEvents() {
  const res = await fetch(
    `https://discord.com/api/v10/guilds/${GUILD_ID}/scheduled-events?with_user_count=true`,
    { headers: { Authorization: `Bot ${BOT_TOKEN}` } }
  );
  if (!res.ok) throw new Error(`Discord API ${res.status}: ${await res.text()}`);
  const raw = await res.json();
  return raw
    .filter(e => e.status !== 3 && e.status !== 4)
    .map(mapEvent)
    .sort((a, b) => new Date(a.start) - new Date(b.start));
}

async function refreshCache() {
  const events = await fetchAllDiscordEvents();
  await supabase.from('api_cache').upsert({
    key:       'events',
    data:      events,
    cached_at: new Date().toISOString(),
  });
  return events;
}

// Encode an image URL as a base64 data URI for Discord's image field
async function imageUrlToDataUri(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buffer = await res.buffer();
    const ct = res.headers.get('content-type') || 'image/jpeg';
    return `data:${ct};base64,${buffer.toString('base64')}`;
  } catch {
    return null;
  }
}

function buildDiscordEventBody(fields) {
  const body = {
    name:                 fields.name,
    privacy_level:        2,      // GUILD_ONLY — only valid value
    entity_type:          3,      // EXTERNAL
    scheduled_start_time: new Date(fields.start).toISOString(),
    scheduled_end_time:   new Date(fields.end || new Date(fields.start).getTime() + 2 * 3600000).toISOString(),
    entity_metadata:      { location: fields.location || 'In-Game' },
  };
  if (fields.description) body.description = fields.description;
  if (fields.image)       body.image = fields.image; // expects data URI
  return body;
}

module.exports = { refreshCache, imageUrlToDataUri, buildDiscordEventBody, mapEvent };
