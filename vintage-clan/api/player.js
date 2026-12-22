const fetch = require('node-fetch');
const supabase = require('./_lib/supabase');
const USER_AGENT = require('./_lib/user-agent');
const { verifySession } = require('./_lib/auth');
const { cleanRsn, rsnKey } = require('./_lib/rsn');
const { linkedAccounts, accountsOf } = require('./_lib/accounts');

async function onTemple(rsn) {
  const r = await fetch(`https://templeosrs.com/api/player_info.php?player=${encodeURIComponent(rsn)}`, { headers: { 'User-Agent': USER_AGENT } });
  if (!r.ok) return false;
  const json = await r.json();
  return Boolean(json?.data) && !json?.error;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const session = verifySession(req);

  if (req.method === 'GET') {
    const rsn = cleanRsn(req.query.rsn);
    if (!rsn) return res.status(400).json({ error: 'Missing RSN' });
    const all = await linkedAccounts();
    const owner = all.find((a) => rsnKey(a.rsn) === rsnKey(rsn))?.discord_user_id;
    const accounts = owner ? accountsOf(all, owner) : [{ rsn, main: true, added: false }];
    return res.status(200).json({ accounts, own: Boolean(session && owner && session.discord_id === owner) });
  }

  if (!session) return res.status(401).json({ error: 'Not authenticated' });
  const rsn = cleanRsn(req.body?.rsn);
  if (!rsn) return res.status(400).json({ error: 'Missing RSN' });

  if (req.method === 'POST') {
    const all = await linkedAccounts();
    if (all.some((a) => rsnKey(a.rsn) === rsnKey(rsn))) return res.status(409).json({ error: 'taken' });
    if (!(await onTemple(rsn))) return res.status(404).json({ error: 'not_on_temple' });
    const { error } = await supabase.from('member_alts').insert({ rsn, discord_user_id: session.discord_id });
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ accounts: accountsOf(await linkedAccounts(), session.discord_id) });
  }

  if (req.method === 'DELETE') {
    const { error } = await supabase.from('member_alts').delete().eq('discord_user_id', session.discord_id).eq('rsn', rsn);
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ accounts: accountsOf(await linkedAccounts(), session.discord_id) });
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
