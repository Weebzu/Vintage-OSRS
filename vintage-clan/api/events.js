const { createClient } = require('@supabase/supabase-js');
const { requireStaff } = require('./_lib/auth');
const { refreshCache, imageUrlToDataUri, buildDiscordEventBody } = require('./_lib/events');
const fetch = require('node-fetch');

const supabase  = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);
const BOT_TOKEN = process.env.EVENTS_BOT_TOKEN;
const GUILD_ID  = process.env.DISCORD_GUILD_ID;
const BOT_SECRET = process.env.BOT_SECRET;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  // ── GET — public event list from Supabase cache ──────────────────────────
  if (req.method === 'GET') {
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
    const session = requireStaff(req, res);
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
    const session = requireStaff(req, res);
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
    const session = requireStaff(req, res);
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
