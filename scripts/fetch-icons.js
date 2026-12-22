// Saves item icons from the OSRS Wiki into the site, so visitors never load them from the wiki.
// Only downloads icons that aren't saved yet, one per second.
const fs = require('fs');
const path = require('path');
const { GEAR, iconFile, iconSlug } = require('../vintage-clan/public/items.js');
const USER_AGENT = require('../vintage-clan/api/_lib/user-agent');

const { SUPABASE_URL, SUPABASE_SERVICE_KEY } = process.env;
const DIR = path.join(__dirname, '../vintage-clan/public/icons/items');

async function droppedItems() {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_drop_summary`, {
    method: 'POST',
    headers: { apikey: SUPABASE_SERVICE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ date_filter: '' }),
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  return (await res.json()).map(d => iconFile(d.item));
}

// Recent collection log slots, from the cached Temple feed the home page shows.
async function collectionItems() {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/api_cache?key=eq.collections&select=data`, {
    headers: { apikey: SUPABASE_SERVICE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_KEY}` },
  });
  if (!res.ok) return [];
  const [row] = await res.json();
  return (row?.data || []).map(c => iconFile(c.name));
}

async function main() {
  const files = [...new Set([...GEAR.filter(Boolean).map(([, file]) => file), ...await droppedItems(), ...await collectionItems()])];
  const missing = files.filter(file => !fs.existsSync(path.join(DIR, iconSlug(file) + '.png')));
  console.log(`${files.length} icons listed, ${missing.length} to download`);

  for (const file of missing) {
    const res = await fetch('https://oldschool.runescape.wiki/w/Special:FilePath/' + encodeURIComponent(file.replace(/ /g, '_')) + '.png', { headers: { 'User-Agent': USER_AGENT } });
    if (res.ok && (res.headers.get('content-type') || '').startsWith('image/')) {
      fs.writeFileSync(path.join(DIR, iconSlug(file) + '.png'), Buffer.from(await res.arrayBuffer()));
      console.log(`Saved ${file}`);
    } else {
      console.log(`Not found on the wiki: ${file} (${res.status})`);
    }
    await new Promise(r => setTimeout(r, 1000));
  }
}

main().catch(err => { console.error(err.message); process.exit(1); });
