const fetch = require('node-fetch');
const { requireStaff } = require('../_lib/auth');
const { refreshCache } = require('../_lib/events');

const BOT_TOKEN = process.env.EVENTS_BOT_TOKEN;
const GUILD_ID  = process.env.DISCORD_GUILD_ID;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'DELETE') return res.status(405).end();

  const session = requireStaff(req, res);
  if (!session) return;

  const { event_id } = req.body || {};
  if (!event_id) return res.status(400).json({ error: 'event_id is required' });

  try {
    const discordRes = await fetch(
      `https://discord.com/api/v10/guilds/${GUILD_ID}/scheduled-events/${event_id}`,
      { method: 'DELETE', headers: { Authorization: `Bot ${BOT_TOKEN}` } }
    );

    // 204 No Content is the success response for DELETE
    if (!discordRes.ok && discordRes.status !== 204) {
      const detail = await discordRes.text();
      return res.status(discordRes.status).json({ error: 'Discord API error', detail });
    }

    const events = await refreshCache();
    res.status(200).json({ ok: true, events });
  } catch (err) {
    console.error('[events/cancel]', err.message);
    res.status(500).json({ error: err.message });
  }
};
