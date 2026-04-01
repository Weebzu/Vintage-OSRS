const { Client, GatewayIntentBits } = require('discord.js');
const fetch = require('node-fetch');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ]
});

const DISCORD_TOKEN    = process.env.DISCORD_TOKEN;
const CLAN_CHANNEL_ID  = process.env.CLAN_CHANNEL_ID;
const API_BASE         = process.env.VERCEL_URL || 'https://vintage-chi.vercel.app';
const BOT_SECRET       = process.env.BOT_SECRET;

async function postToApi(endpoint, content) {
  try {
    const res = await fetch(`${API_BASE}/api/${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-bot-secret': BOT_SECRET,
      },
      body: JSON.stringify({ content }),
    });
    const data = await res.json();
    if (data.success) console.log(`[${endpoint}] Logged:`, data.drop || data.pet);
    else if (data.skipped) console.log(`[${endpoint}] Skipped: not a tracked message`);
    else console.warn(`[${endpoint}] Error:`, data.error);
  } catch (err) {
    console.error(`[${endpoint}] Request failed:`, err.message);
  }
}

client.once('ready', () => {
  console.log(`Vintage bot online as ${client.user.tag}`);
});

client.on('messageCreate', async (message) => {
  if (message.channelId !== CLAN_CHANNEL_ID) return;
  if (!message.author.bot && !message.webhookId) return;

  const content = message.content;
  if (!content) return;

  if (
    content.includes('received special loot from a raid') ||
    content.includes('received a drop')
  ) {
    await postToApi('log-drop', content);
    return;
  }

  if (content.includes('funny feeling like')) {
    await postToApi('log-pet', content);
    return;
  }
});

client.login(DISCORD_TOKEN);
