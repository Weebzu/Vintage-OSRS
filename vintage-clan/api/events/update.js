const fetch = require('node-fetch');
const { requireStaff } = require('../_lib/auth');
const { refreshCache, imageUrlToDataUri, buildDiscordEventBody } = require('../_lib/events');

const BOT_TOKEN = process.env.EVENTS_BOT_TOKEN;
const GUILD_ID  = process.env.DISCORD_GUILD_ID;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'PATCH') return res.status(405).end();

  const session = requireStaff(req, res);
  if (!session) return;

  const { event_id, name, description, start, end, location, image_url } = req.body || {};
  if (!event_id) return res.status(400).json({ error: 'event_id is required' });

  try {
    // Only send fields that were provided
    const patch = {};
    if (name)        patch.name = name;
    if (description !== undefined) patch.description = description;
    if (start)       patch.scheduled_start_time = new Date(start).toISOString();
    if (end)         patch.scheduled_end_time   = new Date(end).toISOString();
    if (location !== undefined) patch.entity_metadata = { location: location || 'In-Game' };
    if (image_url) {
      const dataUri = await imageUrlToDataUri(image_url);
      if (dataUri) patch.image = dataUri;
    }

    const discordRes = await fetch(
      `https://discord.com/api/v10/guilds/${GUILD_ID}/scheduled-events/${event_id}`,
      {
        method:  'PATCH',
        headers: { Authorization: `Bot ${BOT_TOKEN}`, 'Content-Type': 'application/json' },
        body:    JSON.stringify(patch),
      }
    );

    if (!discordRes.ok) {
      const detail = await discordRes.text();
      return res.status(discordRes.status).json({ error: 'Discord API error', detail });
    }

    const events = await refreshCache();
    res.status(200).json({ ok: true, events });
  } catch (err) {
    console.error('[events/update]', err.message);
    res.status(500).json({ error: err.message });
  }
};
