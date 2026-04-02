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
const API_BASE        = process.env.VERCEL_URL || 'https://vintage-chi.vercel.app';
const BOT_SECRET      = process.env.BOT_SECRET;

const BACKFILL_FROM = new Date('2024-01-01T00:00:00Z').getTime();

// Fast pre-filters — only process messages containing these strings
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
  console.log('[backfill] Starting — fetching history from Jan 1 2024...');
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

    // Collect only relevant messages from this batch
    const relevant = [];
    for (const msg of sorted) {
      if (msg.createdTimestamp < BACKFILL_FROM) {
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

    // Process relevant messages in parallel (max 5 at a time)
    for (let i = 0; i < relevant.length; i += 5) {
      const chunk = relevant.slice(i, i + 5);
      await Promise.all(chunk.map(msg => {
        const content = msg.content;
        if (isDropMessage(content)) {
          return postToApi('log-drop', content, msg.id, msg.createdAt.toISOString()).then(() => { totalLogged++; });
        } else {
          return postToApi('log-pet', content, msg.id, msg.createdAt.toISOString()).then(() => { totalLogged++; });
        }
      }));
    }

    lastId = sorted[0].id;
    if (sorted[0].createdTimestamp < BACKFILL_FROM) done = true;

    // Only delay between batches, not individual messages
    await new Promise(r => setTimeout(r, 500));
  }

  console.log(`[backfill] Complete. Logged ${totalLogged} messages across ${totalBatches} batches.`);
}

client.once('ready', async () => {
  console.log(`Vintage bot online as ${client.user.tag}`);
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
