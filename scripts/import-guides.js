// Copies guide forums from Discord into the guide library. Never deletes:
// posts that are gone from Discord stay in the library, marked inDiscord: false.
const fs = require('fs');
const path = require('path');

const { DISCORD_TOKEN, GUIDE_FORUMS, ONLY } = process.env;
const API = 'https://discord.com/api/v10';
const LIBRARY = path.join(__dirname, '../vintage-clan/public/guides/library');
const HEADERS = { Authorization: `Bot ${DISCORD_TOKEN}`, 'User-Agent': 'DiscordBot (https://vintageosrs.com, 1.0)' };

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function discord(route) {
  for (;;) {
    const res = await fetch(API + route, { headers: HEADERS });
    if (res.status === 429) { await sleep((await res.json()).retry_after * 1000 + 250); continue; }
    if (!res.ok) throw new Error(`${route}: ${res.status} ${await res.text()}`);
    await sleep(300);
    return res.json();
  }
}

async function threadsOf(forum) {
  const active = (await discord(`/guilds/${forum.guild_id}/threads/active`)).threads.filter(t => t.parent_id === forum.id);
  const archived = [];
  for (let before = ''; ;) {
    const page = await discord(`/channels/${forum.id}/threads/archived/public?limit=100${before && `&before=${before}`}`);
    archived.push(...page.threads);
    if (!page.has_more) break;
    before = page.threads.at(-1).thread_metadata.archive_timestamp;
  }
  return [...active, ...archived];
}

async function messagesOf(thread) {
  const all = [];
  for (let after = '0'; ;) {
    const page = await discord(`/channels/${thread.id}/messages?limit=100&after=${after}`);
    if (!page.length) break;
    all.push(...page.reverse());
    after = all.at(-1).id;
  }
  return all;
}

async function saveImage(attachment, dir) {
  const file = `${attachment.id}${path.extname(attachment.filename).toLowerCase()}`;
  const target = path.join(dir, file);
  if (!fs.existsSync(target)) {
    const res = await fetch(attachment.url);
    if (!res.ok) return null;
    fs.writeFileSync(target, Buffer.from(await res.arrayBuffer()));
  }
  return file;
}

async function saveEmojis(content) {
  const dir = path.join(LIBRARY, 'emojis');
  fs.mkdirSync(dir, { recursive: true });
  for (const [, animated, , id] of content.matchAll(/<(a?):(\w+):(\d+)>/g)) {
    const file = path.join(dir, `${id}.${animated ? 'gif' : 'png'}`);
    if (fs.existsSync(file)) continue;
    const res = await fetch(`https://cdn.discordapp.com/emojis/${id}.${animated ? 'gif' : 'png'}?size=48`);
    if (res.ok) fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
}

// A plain text channel is one guide, so it becomes a single post
const TEXT_CHANNELS = [0, 5];

async function importForum(id, folder, summary) {
  const forum = await discord(`/channels/${id}`);
  const dir = path.join(LIBRARY, folder || slug(forum.name));
  const images = path.join(dir, 'images');
  fs.mkdirSync(images, { recursive: true });

  const indexFile = path.join(dir, 'index.json');
  const previous = fs.existsSync(indexFile) ? JSON.parse(fs.readFileSync(indexFile)) : { posts: [] };
  const tagNames = Object.fromEntries((forum.available_tags || []).map(t => [t.id, t.name]));
  const posts = [];

  const threads = TEXT_CHANNELS.includes(forum.type) ? [forum] : await threadsOf(forum);
  for (const thread of threads) {
    const messages = await messagesOf(thread);
    const post = {
      id: thread.id,
      title: thread.name,
      tags: (thread.applied_tags || []).map(t => tagNames[t]).filter(Boolean),
      messages: [],
    };
    for (const m of messages) {
      const files = [];
      for (const a of m.attachments) if ((a.content_type || '').startsWith('image/')) files.push(await saveImage(a, images));
      await saveEmojis(m.content);
      post.messages.push({ id: m.id, author: m.author.global_name || m.author.username, posted: m.timestamp, edited: m.edited_timestamp, content: m.content, images: files.filter(Boolean) });
    }
    const postFile = path.join(dir, `${thread.id}.json`);
    const before = fs.existsSync(postFile) ? fs.readFileSync(postFile, 'utf8') : null;
    const after = JSON.stringify(post, null, 2) + '\n';
    if (before === null) summary.added.push(`${forum.name} / ${post.title}`);
    else if (before !== after) summary.edited.push(`${forum.name} / ${post.title}`);
    fs.writeFileSync(postFile, after);
    posts.push({ id: post.id, title: post.title, tags: post.tags, inDiscord: true });
    if (messages.some(m => !m.content && !m.attachments.length && !m.embeds.length)) summary.empty.push(`${forum.name} / ${post.title}`);
  }

  for (const old of previous.posts) {
    if (posts.some(p => p.id === old.id)) continue;
    if (old.inDiscord) summary.removed.push(`${forum.name} / ${old.title}`);
    posts.push({ ...old, inDiscord: false });
  }

  fs.writeFileSync(indexFile, JSON.stringify({ id: forum.id, name: forum.name, tags: Object.values(tagNames), posts }, null, 2) + '\n');
}

async function main() {
  const summary = { added: [], edited: [], removed: [], empty: [] };
  const only = (ONLY || '').split(',').map((f) => f.trim()).filter(Boolean);
  for (const entry of GUIDE_FORUMS.split(',')) {
    const [id, folder] = entry.trim().split(':');
    if (only.length && !only.includes(folder)) continue;
    await importForum(id, folder, summary);
  }

  const lines = [
    `${summary.added.length} new, ${summary.edited.length} edited, ${summary.removed.length} no longer in Discord`,
    ...summary.added.map(p => `New: ${p}`),
    ...summary.edited.map(p => `Edited: ${p}`),
    ...summary.removed.map(p => `No longer in Discord: ${p}`),
    ...summary.empty.map(p => `Has messages with no text (check the bot's Message Content setting): ${p}`),
  ];
  console.log(lines.join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.map(l => `- ${l}`).join('\n') + '\n');
}

main().catch(err => { console.error(err.message); process.exit(1); });
