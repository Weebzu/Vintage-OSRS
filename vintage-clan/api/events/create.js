const fetch = require('node-fetch');
const { requireStaff } = require('../_lib/auth');
const { refreshCache, imageUrlToDataUri, buildDiscordEventBody } = require('../_lib/events');

const BOT_TOKEN = process.env.EVENTS_BOT_TOKEN;
const GUILD_ID  = process.env.DISCORD_GUILD_ID;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();

  const session = requireStaff(req, res);
  if (!session) return;

  const { name, description, start, end, location, image_url } = req.body || {};
  if (!name || !start) return res.status(400).json({ error: 'name and start are required' });

  try {
    const image = image_url ? await imageUrlToDataUri(image_url) : null;
    const body  = buildDiscordEventBody({ name, description, start, end, location, image });

    const discordRes = await fetch(
      `https://discord.com/api/v10/guilds/${GUILD_ID}/scheduled-events`,
      {
        method:  'POST',
        headers: { Authorization: `Bot ${BOT_TOKEN}`, 'Content-Type': 'application/json' },
        body:    JSON.stringify(body),
      }
    );

    if (!discordRes.ok) {
      const detail = await discordRes.text();
      return res.status(discordRes.status).json({ error: 'Discord API error', detail });
    }

    // Sync the full events list back to Supabase immediately
    const events = await refreshCache();
    res.status(201).json({ ok: true, events });
  } catch (err) {
    console.error('[events/create]', err.message);
    res.status(500).json({ error: err.message });
  }
};
