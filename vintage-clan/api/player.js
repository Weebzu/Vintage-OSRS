const fetch = require('node-fetch');
const supabase = require('./_lib/supabase');
const USER_AGENT = require('./_lib/user-agent');
const { verifySession, requireStaff } = require('./_lib/auth');
const { cleanRsn, rsnKey } = require('./_lib/rsn');
const { linkedAccounts, accountsOf } = require('./_lib/accounts');

const STATS_TTL_MS = 6 * 60 * 60 * 1000;

async function onTemple(rsn) {
  const r = await fetch(`https://templeosrs.com/api/player_info.php?player=${encodeURIComponent(rsn)}`, { headers: { 'User-Agent': USER_AGENT } });
  if (!r.ok) return false;
  const json = await r.json().catch(() => null);
  return Boolean(json?.data) && !json?.error;
}

const log = (rsn, discordId, action, by) => supabase.from('alt_log').insert({ rsn, discord_user_id: discordId, action, by });

// An RSN is free if nobody has it linked, approved or waiting
async function isTaken(rsn) {
  const all = await linkedAccounts();
  if (all.some((a) => rsnKey(a.rsn) === rsnKey(rsn))) return true;
  const { data } = await supabase.from('member_alts').select('rsn').ilike('rsn', rsn.replace(/[_%]/g, '\\$&'));
  return Boolean(data?.length);
}

async function myAccounts(discordId, linked) {
  const [all, { data: pending }] = await Promise.all([
    linked || linkedAccounts(),
    supabase.from('member_alts').select('rsn').eq('discord_user_id', discordId).eq('status', 'pending'),
  ]);
  return [...accountsOf(all, discordId), ...(pending || []).map((a) => ({ rsn: a.rsn, main: false, added: true, pending: true }))];
}

// Hiscores are only asked when someone opens an account's stats, and each answer is kept for 6 hours.
async function stats(req, res) {
  const rsn = cleanRsn(req.query.rsn);
  if (!rsn) return res.status(400).json({ error: 'Missing RSN' });
  const key = `stats:${rsnKey(rsn)}`;
  const { data: hit } = await supabase.from('api_cache').select('data, cached_at').eq('key', key).single();
  if (hit && Date.now() - new Date(hit.cached_at).getTime() < STATS_TTL_MS) return res.status(200).json(hit.data);
  const r = await fetch(`https://secure.runescape.com/m=hiscore_oldschool/index_lite.json?player=${encodeURIComponent(rsn)}`, { headers: { 'User-Agent': USER_AGENT } });
  if (r.status === 404) return res.status(404).json({ error: 'not_ranked' });
  if (!r.ok) return hit ? res.status(200).json(hit.data) : res.status(502).json({ error: 'hiscores' });
  const json = await r.json();
  const data = Object.fromEntries(json.skills.map((s) => [s.name.toLowerCase(), Math.max(s.level, 1)]));
  await supabase.from('api_cache').upsert({ key, data, cached_at: new Date().toISOString() });
  return res.status(200).json(data);
}

async function staffList(req, res) {
  if (!requireStaff(req, res)) return;
  const [all, { data: alts }, { data: history }, { data: roster }] = await Promise.all([
    linkedAccounts(),
    supabase.from('member_alts').select('rsn, discord_user_id, status, added_at').order('added_at', { ascending: false }),
    supabase.from('alt_log').select('rsn, discord_user_id, action, by, at').order('at', { ascending: false }).limit(100),
    supabase.from('api_cache').select('data').eq('key', 'members').single(),
  ]);
  const mainOf = (id) => accountsOf(all, id).find((a) => a.main)?.rsn || null;
  const mains = new Set((roster?.data || []).map((m) => rsnKey(m.name)));
  const row = (a) => ({ rsn: a.rsn, member: mainOf(a.discord_user_id), added: a.added_at, onRoster: mains.has(rsnKey(a.rsn)) });
  return res.status(200).json({
    requests: alts.filter((a) => a.status === 'pending').map(row),
    current: alts.filter((a) => a.status === 'approved').map(row),
    log: history.map((h) => ({ ...h, member: mainOf(h.discord_user_id) })),
  });
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const action = req.query.action;
  if (req.method === 'GET' && action === 'stats') return stats(req, res);
  if (req.method === 'GET' && action === 'alts') return staffList(req, res);

  const session = verifySession(req);
  if (req.method === 'GET') {
    const rsn = cleanRsn(req.query.rsn);
    if (!rsn) return res.status(400).json({ error: 'Missing RSN' });
    const all = await linkedAccounts();
    const owner = all.find((a) => rsnKey(a.rsn) === rsnKey(rsn))?.discord_user_id;
    const own = Boolean(session && owner && session.discord_id === owner);
    const accounts = own ? await myAccounts(owner, all) : owner ? accountsOf(all, owner) : [{ rsn, main: true, added: false }];
    return res.status(200).json({ accounts, own });
  }

  if (!session) return res.status(401).json({ error: 'Not authenticated' });
  const rsn = cleanRsn(req.body?.rsn);

  if (action === 'decide') {
    if (!requireStaff(req, res)) return;
    const { data: alt } = await supabase.from('member_alts').select('rsn, discord_user_id').eq('rsn', rsn).eq('status', 'pending').single();
    if (!alt) return res.status(404).json({ error: 'gone' });
    if (req.body.approve) await supabase.from('member_alts').update({ status: 'approved' }).eq('rsn', rsn);
    else await supabase.from('member_alts').delete().eq('rsn', rsn);
    await log(rsn, alt.discord_user_id, req.body.approve ? 'approved' : 'rejected', session.name);
    return res.status(200).json({ ok: true });
  }

  if (action === 'link') {
    if (!requireStaff(req, res)) return;
    const owner = (await linkedAccounts()).find((a) => rsnKey(a.rsn) === rsnKey(cleanRsn(req.body.member)))?.discord_user_id;
    if (!owner) return res.status(404).json({ error: 'no_member' });
    if (!rsn || await isTaken(rsn)) return res.status(409).json({ error: 'taken' });
    const { error } = await supabase.from('member_alts').insert({ rsn, discord_user_id: owner, status: 'approved' });
    if (error) return res.status(500).json({ error: error.message });
    await log(rsn, owner, 'added', session.name);
    return res.status(200).json({ ok: true });
  }

  if (action === 'unlink') {
    if (!requireStaff(req, res)) return;
    const { data: alt } = await supabase.from('member_alts').select('discord_user_id').eq('rsn', rsn).single();
    if (!alt) return res.status(404).json({ error: 'gone' });
    await supabase.from('member_alts').delete().eq('rsn', rsn);
    await log(rsn, alt.discord_user_id, 'removed', session.name);
    return res.status(200).json({ ok: true });
  }

  if (!rsn) return res.status(400).json({ error: 'Missing RSN' });

  if (req.method === 'POST') {
    if (await isTaken(rsn)) return res.status(409).json({ error: 'taken' });
    if (!(await onTemple(rsn))) return res.status(404).json({ error: 'not_on_temple' });
    const { error } = await supabase.from('member_alts').insert({ rsn, discord_user_id: session.discord_id, status: 'pending' });
    if (error) return res.status(500).json({ error: error.message });
    await log(rsn, session.discord_id, 'requested', session.name);
    return res.status(200).json({ accounts: await myAccounts(session.discord_id) });
  }

  if (req.method === 'DELETE') {
    const { error } = await supabase.from('member_alts').delete().eq('discord_user_id', session.discord_id).eq('rsn', rsn);
    if (error) return res.status(500).json({ error: error.message });
    await log(rsn, session.discord_id, 'removed', session.name);
    return res.status(200).json({ accounts: await myAccounts(session.discord_id) });
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
