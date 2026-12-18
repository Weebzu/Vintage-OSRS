const fs = require('fs');
const { execSync } = require('child_process');

const {
  DISCORD_TOKEN,
  BACKUP_CHANNEL_ID,
  SUPABASE_URL,
  SUPABASE_SERVICE_KEY,
  ARCHIVE_PASSWORD,
} = process.env;

async function main() {
  // 1. Find the newest .7z attachment in the backup channel
  console.log('Fetching recent messages...');
  const res = await fetch(
    `https://discord.com/api/v10/channels/${BACKUP_CHANNEL_ID}/messages?limit=10`,
    { headers: { Authorization: `Bot ${DISCORD_TOKEN}`, 'User-Agent': 'DiscordBot (https://vintageosrs.com, 1.0)' } }
  );

  if (!res.ok) {
    throw new Error(`Discord API ${res.status}: ${await res.text()}`);
  }

  const messages = await res.json();
  let attachment = null;
  for (const msg of messages) {
    const found = (msg.attachments || []).find(a =>
      a.filename.toLowerCase().endsWith('.7z')
    );
    if (found) {
      attachment = found;
      console.log(`Found: ${found.filename} (${(found.size / 1024 / 1024).toFixed(2)} MB) from ${msg.timestamp}`);
      break;
    }
  }
  if (!attachment) throw new Error('No .7z attachment found in the last 10 messages.');

  // 2. Download it
  console.log('Downloading...');
  const fileRes = await fetch(attachment.url);
  if (!fileRes.ok) throw new Error(`Download failed: ${fileRes.status}`);
  fs.writeFileSync('backup.7z', Buffer.from(await fileRes.arrayBuffer()));

  // 3. Extract
  console.log('Extracting...');
  fs.mkdirSync('extracted', { recursive: true });
    execSync(`7z x backup.7z -oextracted -y -p"${ARCHIVE_PASSWORD}"`, { stdio: 'pipe' });

  // 4. Locate the sqlite file
  const dbPath = findDb('extracted');
  if (!dbPath) throw new Error('No .sqlite/.db file found in the archive.');
  console.log(`Database: ${dbPath}`);

  // 5. Show what's actually inside
  const tables = execSync(`sqlite3 "${dbPath}" ".tables"`).toString().trim();
  console.log(`Tables: ${tables}`);

  const tableName = tables.split(/\s+/).find(t => t.toLowerCase() === 'members')
    || tables.split(/\s+/).find(t => t.toLowerCase().includes('member'));
  if (!tableName) throw new Error(`No members table found. Tables were: ${tables}`);

  console.log(execSync(`sqlite3 "${dbPath}" "PRAGMA table_info(${tableName});"`).toString());

  // 6. Read the rows
  const raw = execSync(
    `sqlite3 -json "${dbPath}" "SELECT * FROM ${tableName};"`,
    { maxBuffer: 256 * 1024 * 1024 }
  ).toString().trim();

  const rows = raw ? JSON.parse(raw) : [];
  console.log(`Read ${rows.length} members.`);
  if (rows.length === 0) throw new Error('Table is empty — aborting rather than wiping the site.');

  // 7. Map to our Supabase columns
  const now = new Date().toISOString();
  const mapped = rows.map(r => ({
    discord_user_id: String(r.discord_user_id),
    discord_username: r.discord_username ?? 'Unknown',
    points: Number(r.points) || 0,
    diary: r.diary ?? '',
    rank: r.rank ?? '',
    joined_at: r.joinedAt || null,
    bot_updated_at: r.updatedAt || null,
    synced_at: now,
  }));

  // 8. Write to Supabase in batches
  for (let i = 0; i < mapped.length; i += 500) {
    const batch = mapped.slice(i, i + 500);
    const up = await fetch(`${SUPABASE_URL}/rest/v1/members`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_SERVICE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify(batch),
    });
    if (!up.ok) throw new Error(`Supabase ${up.status}: ${await up.text()}`);
    console.log(`Synced ${i + batch.length}/${mapped.length}`);
  }

  console.log('Done.');
}

function findDb(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = `${dir}/${entry.name}`;
    if (entry.isDirectory()) {
      const nested = findDb(full);
      if (nested) return nested;
    } else if (/\.(sqlite3?|db)$/i.test(entry.name)) {
      return full;
    }
  }
  return null;
}

main().catch(err => {
  console.error(err.message);
  process.exit(1);
});
