const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

function parsePetMessage(content) {
  // "Player has a funny feeling like he/she/they is/are being followed: Pet at 1,234 killcount from Source."
  // "Player has a funny feeling like he/she/they would have been followed: Pet at 1,234 killcount from Source."
  const m = content.match(
    /(.+?) has a funny feeling like \w+ (?:would have been|(?:is|are) being) followed: (.+?) at ([\d,]+) killcount from (.+?)\./
  );
  if (!m) return null;
  return {
    player: m[1].trim(),
    pet: m[2].trim(),
    kc: parseInt(m[3].replace(/,/g, '')),
    source: m[4].trim(),
    duplicate: content.includes('would have been'),
  };
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (req.headers['x-bot-secret'] !== process.env.BOT_SECRET) return res.status(401).json({ error: 'Unauthorized' });
  const { content } = req.body;
  if (!content) return res.status(400).json({ error: 'No content' });
  const pet = parsePetMessage(content);
  if (!pet) return res.status(200).json({ skipped: true });
  const { error } = await supabase.from('pets').insert([pet]);
  if (error) return res.status(500).json({ error: error.message });
  return res.status(200).json({ success: true, pet });
};
