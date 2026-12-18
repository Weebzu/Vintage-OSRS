const { Client, GatewayIntentBits } = require('discord.js');
const fetch = require('node-fetch');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ]
});

const DISCORD_TOKEN   = process.env.DISCORD_TOKEN;
const CLAN_CHANNEL_ID = process.env.CLAN_CHANNEL_ID;
const API_BASE        = process.env.VERCEL_URL || 'https://vintageosrs.com';
const BOT_SECRET      = process.env.BOT_SECRET;

const BACKFILL_FROM = process.env.BACKFILL_FROM
  ? new Date(process.env.BACKFILL_FROM).getTime()
  : Date.now() - 3 * 24 * 60 * 60 * 1000;

function isDropMessage(content) {
  return content.includes('received special loot from a raid') || content.includes('received a drop');
}

function isPetMessage(content) {
  return content.includes('funny feeling like');
}

async function postToApi(endpoint, content, messageId, timestamp) {
  try {
    const res = await fetch(`${API_BASE}/api/${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-bot-secret': BOT_SECRET },
      body: JSON.stringify({ content, message_id: messageId, timestamp }),
    });
    const data = await res.json();
    if (data.success) console.log(`[${endpoint}] Logged: ${messageId}`);
    else if (data.skipped) console.log(`[${endpoint}] Skipped: ${data.reason || 'not tracked'}`);
    else console.warn(`[${endpoint}] Error:`, data.error);
  } catch (err) {
    console.error(`[${endpoint}] Request failed:`, err.message);
  }
}

async function backfill(channel) {
  console.log(`[backfill] Reading history back to ${new Date(BACKFILL_FROM).toISOString()}`);
  let lastId = null;
  let totalLogged = 0;
  let totalBatches = 0;
  let done = false;

  while (!done) {
    const options = { limit: 100 };
    if (lastId) options.before = lastId;

    const messages = await channel.messages.fetch(options);
    if (messages.size === 0) break;

    totalBatches++;
    const sorted = [...messages.values()].sort((a, b) => a.createdTimestamp - b.createdTimestamp);

    const relevant = [];
    for (const msg of sorted) {
      if (msg.createdTimestamp < BACKFILL_FROM) {
        console.log('[backfill] Reached cutoff, stopping.');
        done = true;
        break;
      }
      const content = msg.content;
      if (!content) continue;
      if (isDropMessage(content) || isPetMessage(content)) {
        relevant.push(msg);
      }
    }

    console.log(`[backfill] Batch ${totalBatches}: ${messages.size} messages, ${relevant.length} relevant`);

    for (let i = 0; i < relevant.length; i += 5) {
      const chunk = relevant.slice(i, i + 5);
      await Promise.all(chunk.map(msg => {
        const content = msg.content;
        const endpoint = isDropMessage(content) ? 'log-drop' : 'log-pet';
        return postToApi(endpoint, content, msg.id, msg.createdAt.toISOString()).then(() => { totalLogged++; });
      }));
    }

    lastId = sorted[0].id;
    if (sorted[0].createdTimestamp < BACKFILL_FROM) done = true;

    await new Promise(r => setTimeout(r, 500));
  }

  console.log(`[backfill] Complete. Logged ${totalLogged} messages across ${totalBatches} batches.`);
}

let lastEvents = '';

async function syncEvents() {
  try {
    const guild = client.guilds.cache.first();
    if (!guild) { console.warn('[events] No guild in cache, skipping sync'); return; }

    const res = await fetch(
      `https://discord.com/api/v10/guilds/${guild.id}/scheduled-events?with_user_count=true`,
      { headers: { Authorization: `Bot ${DISCORD_TOKEN}` } }
    );
    if (!res.ok) { console.error('[events] Discord API error:', res.status); return; }

    const raw = await res.json();
    const events = raw
      .filter(e => e.status !== 3 && e.status !== 4)
      .map(e => ({
        id:          e.id,
        name:        e.name,
        description: e.description || '',
        status:      e.status === 2 ? 'active' : 'scheduled',
        type:        'event',
        start:       e.scheduled_start_time,
        end:         e.scheduled_end_time || null,
        location:    e.entity_metadata?.location || null,
        interested:  e.user_count || 0,
        image:       e.image ? `https://cdn.discordapp.com/guild-events/${e.id}/${e.image}.png` : null,
        creator:     e.creator?.username || null,
      }))
      .sort((a, b) => new Date(a.start) - new Date(b.start));

    const body = JSON.stringify(events);
    if (body === lastEvents) return;

    const push = await fetch(`${API_BASE}/api/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-bot-secret': BOT_SECRET },
      body,
    });
    const result = await push.json();
    if (push.ok) lastEvents = body;
    console.log(`[events] Synced ${result.count ?? 0} events`);
  } catch (err) {
    console.error('[events] Sync failed:', err.message);
  }
}

client.once('ready', async () => {
  console.log(`Vintage bot online as ${client.user.tag}`);

  // Sync events immediately, then every 5 minutes
  await syncEvents();
  setInterval(syncEvents, 5 * 60 * 1000);

  try {
    const channel = await client.channels.fetch(CLAN_CHANNEL_ID);
    await backfill(channel);
  } catch (err) {
    console.error('[backfill] Failed:', err.message);
  }
});

client.on('messageCreate', async (message) => {
  if (message.channelId !== CLAN_CHANNEL_ID) return;
  const content = message.content;
  if (!content) return;

  if (isDropMessage(content)) {
    await postToApi('log-drop', content, message.id, message.createdAt.toISOString());
  } else if (isPetMessage(content)) {
    await postToApi('log-pet', content, message.id, message.createdAt.toISOString());
  }
});

client.login(DISCORD_TOKEN);
