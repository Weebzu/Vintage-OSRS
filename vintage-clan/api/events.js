const { requireEvents } = require('./_lib/auth');
const { refreshCache, imageUrlToDataUri, buildDiscordEventBody } = require('./_lib/events');
const fetch = require('node-fetch');

const supabase  = require('./_lib/supabase');
const BOT_TOKEN = process.env.EVENTS_BOT_TOKEN;
const GUILD_ID  = process.env.DISCORD_GUILD_ID;
const BOT_SECRET       = process.env.BOT_SECRET;
const NOTIFY_CHANNEL   = process.env.EVENTS_NOTIFY_CHANNEL_ID;
const PING_ROLE_ID     = process.env.EVENTS_PING_ROLE_ID;   // optional — role to ping on announce
const SITE_URL         = process.env.SITE_URL || 'https://vintageosrs.com';

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  // ── GET — public event list from Supabase cache ──────────────────────────
  if (req.method === 'GET') {
    if (!req.query.admin) res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    res.setHeader('Access-Control-Allow-Origin', '*');
    try {
      const { data, error } = await supabase
        .from('api_cache')
        .select('data')
        .eq('key', 'events')
        .single();
      if (error || !data) return res.status(200).json([]);
      return res.status(200).json(data.data || []);
    } catch (err) {
      console.error('[events/GET]', err.message);
      return res.status(502).json({ error: 'Could not load events', detail: err.message });
    }
  }

  // ── POST ?action=notify — post event announcement embed to Discord channel ──
  if (req.method === 'POST' && req.query.action === 'notify') {
    const session = requireEvents(req, res);
    if (!session) return;
    if (!NOTIFY_CHANNEL) return res.status(500).json({ error: 'EVENTS_NOTIFY_CHANNEL_ID is not configured' });

    const { event_id } = req.body || {};
    if (!event_id) return res.status(400).json({ error: 'event_id is required' });

    try {
      const { data } = await supabase.from('api_cache').select('data').eq('key', 'events').single();
      const event = (data?.data || []).find(e => e.id === event_id);
      if (!event) return res.status(404).json({ error: 'Event not found in cache' });

      const start = new Date(event.start);
      const end   = event.end ? new Date(event.end) : null;
      const dateStr = start.toLocaleDateString('en-GB', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
      const timeStr = start.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
                    + (end ? ' – ' + end.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '');

      const embed = {
        author:      { name: 'Vintage — Event Announcement' },
        title:       event.name,
        url:         `${SITE_URL}/events`,
        description: event.description || '',
        color:       0xC8922A,
        fields: [
          { name: '🗓️  Date',     value: dateStr,                     inline: false },
          { name: '⏰  Time',     value: timeStr,                     inline: true  },
          { name: '📍  Location', value: event.location || 'In-Game', inline: true  },
        ],
        footer:    { text: `View the full events calendar at vintageosrs.com` },
        timestamp: start.toISOString(),
      };
      if (event.image) embed.image = { url: event.image };

      const content = PING_ROLE_ID ? `<@&${PING_ROLE_ID}>` : '';
      const msgRes = await fetch(
        `https://discord.com/api/v10/channels/${NOTIFY_CHANNEL}/messages`,
        { method: 'POST', headers: { Authorization: `Bot ${BOT_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ content, embeds: [embed] }) }
      );
      if (!msgRes.ok) {
        const detail = await msgRes.text();
        return res.status(msgRes.status).json({ error: 'Discord API error', detail });
      }
      return res.status(200).json({ ok: true });
    } catch (err) {
      console.error('[events/notify]', err.message);
      return res.status(500).json({ error: err.message });
    }
  }

  // ── POST — create event (staff) OR bot ingest (x-bot-secret) ─────────────
  if (req.method === 'POST') {
    // Bot sync path
    if (req.headers['x-bot-secret']) {
      if (req.headers['x-bot-secret'] !== BOT_SECRET)
        return res.status(401).json({ error: 'Unauthorized' });
      const events = req.body;
      if (!Array.isArray(events))
        return res.status(400).json({ error: 'Expected array of events' });
      const { error } = await supabase.from('api_cache').upsert({
        key: 'events', data: events, cached_at: new Date().toISOString(),
      });
      if (error) {
        console.error('[events/ingest]', error.message);
        return res.status(500).json({ error: error.message });
      }
      return res.status(200).json({ ok: true, count: events.length });
    }

    // Staff create path
    const session = requireEvents(req, res);
    if (!session) return;

    const { name, description, start, end, location, image_url } = req.body || {};
    if (!name || !start) return res.status(400).json({ error: 'name and start are required' });

    try {
      const image = image_url ? await imageUrlToDataUri(image_url) : null;
      const body  = buildDiscordEventBody({ name, description, start, end, location, image });
      const discordRes = await fetch(
        `https://discord.com/api/v10/guilds/${GUILD_ID}/scheduled-events`,
        { method: 'POST', headers: { Authorization: `Bot ${BOT_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      );
      if (!discordRes.ok) {
        const detail = await discordRes.text();
        return res.status(discordRes.status).json({ error: 'Discord API error', detail });
      }
      const events = await refreshCache();
      return res.status(201).json({ ok: true, events });
    } catch (err) {
      console.error('[events/create]', err.message);
      return res.status(500).json({ error: err.message });
    }
  }

  // ── PATCH — update event (staff) ─────────────────────────────────────────
  if (req.method === 'PATCH') {
    const session = requireEvents(req, res);
    if (!session) return;

    const { event_id, name, description, start, end, location, image_url } = req.body || {};
    if (!event_id) return res.status(400).json({ error: 'event_id is required' });

    try {
      const patch = {};
      if (name)                    patch.name = name;
      if (description !== undefined) patch.description = description;
      if (start)                   patch.scheduled_start_time = new Date(start).toISOString();
      if (end)                     patch.scheduled_end_time   = new Date(end).toISOString();
      if (location !== undefined)  patch.entity_metadata = { location: location || 'In-Game' };
      if (image_url) {
        const dataUri = await imageUrlToDataUri(image_url);
        if (dataUri) patch.image = dataUri;
      }
      const discordRes = await fetch(
        `https://discord.com/api/v10/guilds/${GUILD_ID}/scheduled-events/${event_id}`,
        { method: 'PATCH', headers: { Authorization: `Bot ${BOT_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(patch) }
      );
      if (!discordRes.ok) {
        const detail = await discordRes.text();
        return res.status(discordRes.status).json({ error: 'Discord API error', detail });
      }
      const events = await refreshCache();
      return res.status(200).json({ ok: true, events });
    } catch (err) {
      console.error('[events/update]', err.message);
      return res.status(500).json({ error: err.message });
    }
  }

  // ── DELETE — cancel event (staff) ─────────────────────────────────────────
  if (req.method === 'DELETE') {
    const session = requireEvents(req, res);
    if (!session) return;

    const { event_id } = req.body || {};
    if (!event_id) return res.status(400).json({ error: 'event_id is required' });

    try {
      const discordRes = await fetch(
        `https://discord.com/api/v10/guilds/${GUILD_ID}/scheduled-events/${event_id}`,
        { method: 'DELETE', headers: { Authorization: `Bot ${BOT_TOKEN}` } }
      );
      if (!discordRes.ok && discordRes.status !== 204) {
        const detail = await discordRes.text();
        return res.status(discordRes.status).json({ error: 'Discord API error', detail });
      }
      const events = await refreshCache();
      return res.status(200).json({ ok: true, events });
    } catch (err) {
      console.error('[events/cancel]', err.message);
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).end();
};
