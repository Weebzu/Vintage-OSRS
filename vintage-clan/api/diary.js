const crypto = require('crypto');
const fetch = require('node-fetch');
const supabase = require('./_lib/supabase');
const USER_AGENT = require('./_lib/user-agent');
const { verifySession, requireStaff } = require('./_lib/auth');
const { cleanRsn, rsnKey } = require('./_lib/rsn');
const { linkedAccounts, accountsOf } = require('./_lib/accounts');

const TIME = /^\d{1,2}(:\d{2}){0,2}(\.\d)?$/;
const IMAGE_HOSTS = ['imgur.com', 'i.imgur.com', 'gyazo.com', 'i.gyazo.com', 'prnt.sc', 'image.prntscr.com', 'vgy.me', 'i.vgy.me', 'cdn.discordapp.com', 'media.discordapp.net'];

const seconds = (t) => t.split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
const label = (a) => [a.boss, a.size].filter(Boolean).join(' ');

// Activities that already have submissions can't be removed, so the setup page greys out their remove button.
async function withUsage(diary) {
  const { data } = await supabase.from('diary_submissions').select('activity').in('activity', diary.activities.map((a) => a.id));
  const used = new Set((data || []).map((s) => s.activity));
  return { ...diary, activities: diary.activities.map((a) => ({ ...a, used: used.has(a.id) })) };
}

async function loadYear(year) {
  const query = supabase.from('diary_years').select('year, tiers');
  const { data: y } = await (year ? query.eq('year', year) : query.eq('active', true)).single();
  if (!y) return null;
  const [{ data: activities }, { data: achievements }] = await Promise.all([
    supabase.from('diary_activities').select('id, boss, size, solo, times').eq('year', y.year).order('sort'),
    supabase.from('diary_achievements').select('id, name, activities').eq('year', y.year).order('id'),
  ]);
  return { ...y, activities, achievements };
}

function reached(diary, activity, time) {
  let tier = null;
  activity.times.forEach((limit, i) => { if (limit && seconds(time) <= seconds(limit)) tier = diary.tiers[i]; });
  return tier;
}

// Each activity is worth one point per tier reached; the overall tier needs (activities × tier number) points.
function summarise(diary, submissions) {
  const rank = (tier) => diary.tiers.indexOf(tier);
  const rows = diary.activities.map((a) => {
    const mine = submissions.filter((s) => s.activity === a.id);
    const top = mine.filter((s) => s.status === 'approved').sort((x, y) => rank(y.tier) - rank(x.tier))[0];
    const best = top?.tier || null;
    const pending = mine.find((s) => s.status === 'pending')?.tier || null;
    const latest = [...mine].sort((x, y) => new Date(y.created_at) - new Date(x.created_at))[0];
    const rejected = latest?.status === 'rejected' && !latest.seen ? latest.decided_at : null;
    const reason = rejected ? latest.note || null : null;
    return { id: a.id, label: label(a), solo: a.solo, best, pending, rejected, reason, proof: top ? { time: top.time, image: top.image, at: top.decided_at } : null };
  });
  const group = (solo) => {
    const list = rows.filter((r) => r.solo === solo);
    const score = list.reduce((sum, r) => sum + rank(r.best) + 1, 0);
    const tier = [...diary.tiers].reverse().find((t) => score >= list.length * (rank(t) + 1)) || null;
    return { score, of: list.length * diary.tiers.length, tier };
  };
  const master = diary.tiers[diary.tiers.length - 1];
  const achievements = diary.achievements.map((s) => ({
    name: s.name,
    done: s.activities.filter((id) => rows.find((r) => r.id === id)?.best === master).length,
    of: s.activities.length,
  }));
  return { rows, team: group(false), solo: group(true), achievements };
}

// Public diary page: this year's times, how many members hold each tier, and overall tier counts.
async function overview(req, res) {
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  const diary = await loadYear();
  if (!diary) return res.status(200).json(null);
  const { data: subs } = await supabase.from('diary_submissions')
    .select('activity, discord_user_id, tier, status, created_at').eq('status', 'approved').in('activity', diary.activities.map((a) => a.id));
  const top = diary.tiers[diary.tiers.length - 1];
  const all = await linkedAccounts();
  // A member is shown by their main RSN (any linked account if they have no main)
  const nameOf = (m) => { const mine = accountsOf(all, m.id); return (mine.find((a) => a.main) || mine[0])?.rsn || 'Unlinked member'; };
  const byName = (x, y) => nameOf(x).localeCompare(nameOf(y), undefined, { sensitivity: 'base' });
  const members = [...new Set(subs.map((s) => s.discord_user_id))].map((id) => {
    const mine = subs.filter((s) => s.discord_user_id === id);
    const now = summarise(diary, mine);
    // Replay their submissions oldest first to find when they got to where they are now
    const steps = [...mine].sort((x, y) => new Date(x.created_at) - new Date(y.created_at))
      .map((s, n, sorted) => ({ at: Date.parse(s.created_at), sum: summarise(diary, sorted.slice(0, n + 1)) }));
    const first = (test) => steps.find((step) => test(step.sum))?.at ?? Infinity;
    return {
      id, ...now,
      at: {
        rows: now.rows.map((r, n) => first((sum) => sum.rows[n].best === r.best)),
        team: first((sum) => sum.team.tier === now.team.tier),
        solo: first((sum) => sum.solo.tier === now.solo.tier),
        both: first((sum) => sum.team.tier === top && sum.solo.tier === top),
      },
    };
  });
  // Lists of names run from whoever got there first to whoever got there last
  const who = (list, when) => list.sort((x, y) => (when(x) - when(y)) || byName(x, y)).map(nameOf);
  // Each member counts once, under their best tier only
  const tally = (pick) => diary.tiers.map((t) => members.filter((m) => pick(m) === t).length);
  const tierNames = (pick, when) => diary.tiers.map((t) => who(members.filter((m) => pick(m) === t), when));
  const masters = who(members.filter((m) => m.team.tier === top && m.solo.tier === top), (m) => m.at.both);
  return res.status(200).json({
    year: diary.year,
    tiers: diary.tiers,
    activities: diary.activities.map((a, n) => ({
      label: label(a), boss: a.boss, solo: a.solo, times: a.times,
      holders: diary.tiers.map((t) => members.filter((m) => m.rows[n].best === t).length),
      names: tierNames((m) => m.rows[n].best, (m) => m.at.rows[n]),
    })),
    team: tally((m) => m.team.tier),
    solo: tally((m) => m.solo.tier),
    teamNames: tierNames((m) => m.team.tier, (m) => m.at.team),
    soloNames: tierNames((m) => m.solo.tier, (m) => m.at.solo),
    masters,
    achievements: diary.achievements.map((s, n) => ({ name: s.name, holders: members.filter((m) => m.achievements[n].of && m.achievements[n].done === m.achievements[n].of).length })),
  });
}

async function ownerOf(rsn) {
  const all = await linkedAccounts();
  const owner = all.find((a) => rsnKey(a.rsn) === rsnKey(rsn))?.discord_user_id;
  return { all, owner };
}


// Hand-given profile badges, e.g. "2026 Master" for diaries finished before the site had one
async function listBadges(req, res) {
  if (!requireStaff(req, res)) return;
  const [{ data }, all] = await Promise.all([
    supabase.from('member_badges').select('discord_user_id, badge, icon').order('badge').order('discord_user_id'),
    linkedAccounts(),
  ]);
  const mainOf = (id) => accountsOf(all, id).find((a) => a.main)?.rsn || null;
  // Every member's main RSN, so the page can suggest names as Staff type
  const members = [...new Set(all.map((a) => a.discord_user_id))].map(mainOf).filter(Boolean).sort((a, b) => a.localeCompare(b));
  return res.status(200).json({ rows: (data || []).map((b) => ({ ...b, rsn: mainOf(b.discord_user_id) })), members });
}

async function giveBadge(req, res) {
  if (!requireStaff(req, res)) return;
  const { rsn, badge, icon, remove, discord_user_id } = req.body || {};
  if (remove) {
    await supabase.from('member_badges').delete().eq('discord_user_id', discord_user_id).eq('badge', badge);
    return res.status(200).json({ ok: true });
  }
  const { owner } = await ownerOf(cleanRsn(rsn));
  if (!owner) return res.status(404).json({ error: 'no_member' });
  if (!badge?.trim()) return res.status(400).json({ error: 'invalid' });
  const { error } = await supabase.from('member_badges').upsert({ discord_user_id: owner, badge: badge.trim().slice(0, 40), icon: icon || null });
  if (error) return res.status(500).json({ error: error.message });
  return res.status(200).json({ ok: true });
}

async function member(req, res) {
  const rsn = cleanRsn(req.query.rsn);
  const [{ owner }, diary] = await Promise.all([ownerOf(rsn), loadYear()]);
  if (!owner || !diary) return res.status(200).json({ tags: [], badges: [] });

  const { data: subs } = await supabase.from('diary_submissions')
    .select('activity, tier, status, time, image, note, seen, decided_at, created_at, diary_activities!inner(year)').eq('discord_user_id', owner);
  const current = summarise(diary, subs.filter((s) => s.diary_activities.year === diary.year));

  const tags = [['Team diary', current.team.tier], ['Solo diary', current.solo.tier]]
    .filter(([, tier]) => tier).map(([name, tier]) => ({ text: `${name} · ${tier}`, top: tier === diary.tiers[diary.tiers.length - 1] }))
    .concat(current.achievements.filter((a) => a.of && a.done === a.of).map((a) => ({ text: a.name, top: false })));

  const pastYears = [...new Set(subs.map((s) => s.diary_activities.year))].filter((y) => y !== diary.year).sort((a, b) => b - a);
  const paths = current.rows.map((row) => row.proof?.image).filter(Boolean);
  const [pastDiaries, { data: signed }, { data: given }] = await Promise.all([
    Promise.all(pastYears.map((year) => loadYear(year))),
    paths.length ? supabase.storage.from('diary').createSignedUrls(paths, 3600) : { data: [] },
    supabase.from('member_badges').select('badge, icon').eq('discord_user_id', owner).order('badge', { ascending: false }),
  ]);
  // Badges Staff gave by hand (diaries from before the site) come first, then ones earned in past site years
  const badges = (given || []).map((b) => ({ label: b.badge, icon: b.icon }));
  pastYears.forEach((year, n) => {
    const past = summarise(pastDiaries[n], subs.filter((s) => s.diary_activities.year === year && s.status === 'approved'));
    [['Team diary', past.team.tier], ['Solo diary', past.solo.tier]].forEach(([name, tier]) => tier && badges.push({ label: `${year} · ${name} ${tier}` }));
  });

  // Everyone sees the times. A rejection, and its reason, is only shown to the member who submitted it.
  const session = verifySession(req);
  const own = session?.discord_id === owner;
  current.rows.forEach((row) => {
    if (!own) { row.rejected = null; row.reason = null; }
    if (!own && !session?.is_staff) row.pending = null;
  });
  const urls = Object.fromEntries((signed || []).map((u) => [u.path, u.signedUrl]));
  current.rows.forEach((row) => { if (row.proof) row.proof.image = urls[row.proof.image] || null; });
  return res.status(200).json({
    tags, badges, year: diary.year, tiers: diary.tiers, ...current,
    activities: diary.activities.map((a) => ({ id: a.id, label: label(a), boss: a.boss, times: a.times })),
    canSubmit: own && session.rank !== 'Trial',
  });
}

async function submit(req, res) {
  const session = verifySession(req);
  if (!session) return res.status(401).json({ error: 'Not authenticated' });
  if (session.rank === 'Trial') return res.status(403).json({ error: 'trial' });
  const { activity: id, time, image } = req.body || {};
  const diary = await loadYear();
  const activity = diary?.activities.find((a) => a.id === Number(id));
  if (!activity || !TIME.test(time || '')) return res.status(400).json({ error: 'invalid' });
  const tier = reached(diary, activity, time);
  if (!tier) return res.status(400).json({ error: 'no_tier' });
  const match = /^data:image\/(webp|jpeg);base64,(.+)$/.exec(image || '');
  if (!match || match[2].length > 2_000_000) return res.status(400).json({ error: 'image' });

  const path = `${diary.year}/${crypto.randomUUID()}.${match[1] === 'jpeg' ? 'jpg' : 'webp'}`;
  const { error: upload } = await supabase.storage.from('diary').upload(path, Buffer.from(match[2], 'base64'), { contentType: `image/${match[1]}` });
  if (upload) return res.status(500).json({ error: upload.message });
  const main = accountsOf(await linkedAccounts(), session.discord_id).find((a) => a.main);
  const { error } = await supabase.from('diary_submissions').insert({
    activity: activity.id, discord_user_id: session.discord_id, rsn: main?.rsn || session.name, time, tier, image: path,
  });
  if (error) return res.status(500).json({ error: error.message });
  return res.status(200).json({ ok: true, tier });
}

// Screenshot links are fetched here so the browser can shrink them before upload; page links resolve to their preview image.
async function fetchImage(req, res) {
  if (!verifySession(req)) return res.status(401).json({ error: 'Not authenticated' });
  let url;
  try { url = new URL(req.query.url); } catch { return res.status(400).json({ error: 'link' }); }
  if (url.protocol !== 'https:' || !IMAGE_HOSTS.includes(url.hostname)) return res.status(400).json({ error: 'link' });
  let r = await fetch(url.href, { headers: { 'User-Agent': USER_AGENT } });
  if (r.ok && (r.headers.get('content-type') || '').includes('text/html')) {
    const preview = /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)/i.exec(await r.text())?.[1];
    const next = preview && new URL(preview, url);
    if (!next || !IMAGE_HOSTS.includes(next.hostname)) return res.status(400).json({ error: 'link' });
    r = await fetch(next.href, { headers: { 'User-Agent': USER_AGENT } });
  }
  const type = r.headers.get('content-type') || '';
  if (!r.ok || !type.startsWith('image/') || Number(r.headers.get('content-length') || 0) > 10_000_000) return res.status(400).json({ error: 'link' });
  res.setHeader('Content-Type', type);
  return res.status(200).send(await r.buffer());
}

// Decided submissions, newest first, 50 at a time; `before` is the oldest decision already shown.
async function log(req, res) {
  if (!requireStaff(req, res)) return;
  let query = supabase.from('diary_submissions')
    .select('id, rsn, time, tier, image, status, note, decided_by, decided_at, created_at, diary_activities(boss, size)')
    .neq('status', 'pending').order('decided_at', { ascending: false }).limit(50);
  if (req.query.before) query = query.lt('decided_at', req.query.before);
  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  const paths = data.map((s) => s.image).filter(Boolean);
  const { data: signed } = paths.length ? await supabase.storage.from('diary').createSignedUrls(paths, 3600) : { data: [] };
  const urls = Object.fromEntries((signed || []).map((u) => [u.path, u.signedUrl]));
  return res.status(200).json(data.map(({ diary_activities: a, image, ...s }) => ({ ...s, activity: label(a), image: urls[image] || null })));
}

async function queue(req, res) {
  if (!requireStaff(req, res)) return;
  const { data, error } = await supabase.from('diary_submissions')
    .select('id, rsn, time, tier, image, created_at, diary_activities(boss, size)')
    .eq('status', 'pending').order('created_at').limit(50);
  if (error) return res.status(500).json({ error: error.message });
  const paths = data.map((s) => s.image).filter(Boolean);
  const { data: signed } = paths.length ? await supabase.storage.from('diary').createSignedUrls(paths, 3600) : { data: [] };
  const urls = Object.fromEntries((signed || []).map((s) => [s.path, s.signedUrl]));
  return res.status(200).json(data.map(({ diary_activities: a, image, ...s }) => ({ ...s, activity: label(a), image: urls[image] || null })));
}

// A rejection shows on the member's diary until they've looked at it once
async function seen(req, res) {
  const session = verifySession(req);
  if (!session) return res.status(401).json({ error: 'Not authenticated' });
  await supabase.from('diary_submissions').update({ seen: true }).eq('discord_user_id', session.discord_id).eq('status', 'rejected').eq('seen', false);
  return res.status(200).json({ ok: true });
}

async function decide(req, res) {
  const session = requireStaff(req, res);
  if (!session) return;
  const { id, approve, reason } = req.body || {};
  const { error } = await supabase.from('diary_submissions').update({
    status: approve ? 'approved' : 'rejected', decided_by: session.name, decided_at: new Date().toISOString(),
    note: !approve && typeof reason === 'string' && reason.trim() ? reason.trim().slice(0, 200) : null,
  }).eq('id', id).eq('status', 'pending');
  if (error) return res.status(500).json({ error: error.message });
  return res.status(200).json({ ok: true });
}

async function saveSetup(req, res) {
  if (!requireStaff(req, res)) return;
  const { tiers, activities, achievements, force } = req.body || {};
  const diary = await loadYear();
  if (!diary || !Array.isArray(tiers) || !tiers.length || !Array.isArray(activities) || !Array.isArray(achievements)) return res.status(400).json({ error: 'invalid' });
  activities.forEach((a) => { a.times = tiers.map((_, i) => String(a.times?.[i] || '').trim()); });
  const bad = activities.find((a) => !a.boss || a.times.some((t) => t && !TIME.test(t)));
  if (bad) {
    console.error('[diary/setup] rejected', JSON.stringify({ boss: bad.boss, size: bad.size, times: bad.times }));
    return res.status(400).json({ error: 'invalid' });
  }

  const kept = activities.filter((a) => a.id).map((a) => a.id);
  const removed = diary.activities.filter((a) => !kept.includes(a.id)).map((a) => a.id);
  if (removed.length) {
    // Staff can remove an activity members have times on after confirming; its times and screenshots go with it
    const { data: gone } = await supabase.from('diary_submissions').select('id, image').in('activity', removed);
    if (gone?.length && !force) return res.status(409).json({ error: 'in_use' });
    if (gone?.length) {
      const images = gone.map((s) => s.image).filter(Boolean);
      if (images.length) await supabase.storage.from('diary').remove(images);
      await supabase.from('diary_submissions').delete().in('activity', removed);
    }
    await supabase.from('diary_activities').delete().in('id', removed);
  }

  const ids = {};
  for (const [sort, a] of activities.entries()) {
    const row = { year: diary.year, boss: a.boss, size: a.size || '', solo: Boolean(a.solo), times: a.times, sort };
    const { data, error } = a.id
      ? await supabase.from('diary_activities').update(row).eq('id', a.id).select('id').single()
      : await supabase.from('diary_activities').insert(row).select('id').single();
    if (error) {
      console.error('[diary/setup]', error.message);
      return res.status(500).json({ error: error.message });
    }
    ids[a.key] = data.id;
  }
  await supabase.from('diary_years').update({ tiers }).eq('year', diary.year);
  await supabase.from('diary_achievements').delete().eq('year', diary.year);
  const rows = achievements.filter((s) => s.name).map((s) => ({ year: diary.year, name: s.name, activities: s.activities.map((k) => ids[k]).filter(Boolean) }));
  if (rows.length) await supabase.from('diary_achievements').insert(rows);

  // Every submission this year is graded again against the new times, so tiers can go up or down.
  // A time that no longer reaches any tier keeps its record with an empty tier.
  const updated = await loadYear();
  const { data: subs } = await supabase.from('diary_submissions').select('id, activity, time, tier').in('activity', updated.activities.map((a) => a.id));
  for (const s of subs || []) {
    const tier = reached(updated, updated.activities.find((a) => a.id === s.activity), s.time) || '';
    if (tier !== s.tier) await supabase.from('diary_submissions').update({ tier }).eq('id', s.id);
  }
  return res.status(200).json(await withUsage(updated));
}

// Copies this year's setup into the next year, makes it active, and deletes last year's screenshots. Results are kept.
async function newYear(req, res) {
  if (!requireStaff(req, res)) return;
  const diary = await loadYear();
  if (!diary) return res.status(400).json({ error: 'invalid' });
  const year = Number(req.body?.year);
  if (!Number.isInteger(year) || year < 2020 || year > 2100) return res.status(400).json({ error: 'invalid' });
  const { data: taken } = await supabase.from('diary_years').select('year').eq('year', year).maybeSingle();
  if (taken) return res.status(409).json({ error: 'exists' });
  const { error } = await supabase.from('diary_years').insert({ year, tiers: diary.tiers });
  if (error) return res.status(500).json({ error: error.message });
  const ids = {};
  for (const [sort, a] of diary.activities.entries()) {
    const { data } = await supabase.from('diary_activities').insert({ year, boss: a.boss, size: a.size, solo: a.solo, times: a.times, sort }).select('id').single();
    ids[a.id] = data.id;
  }
  const sets = diary.achievements.map((s) => ({ year, name: s.name, activities: s.activities.map((id) => ids[id]).filter(Boolean) }));
  if (sets.length) await supabase.from('diary_achievements').insert(sets);
  await supabase.from('diary_years').update({ active: false }).eq('year', diary.year);
  await supabase.from('diary_years').update({ active: true }).eq('year', year);

  const { data: files } = await supabase.storage.from('diary').list(String(diary.year), { limit: 10000 });
  if (files?.length) await supabase.storage.from('diary').remove(files.map((f) => `${diary.year}/${f.name}`));
  await supabase.from('diary_submissions').update({ image: null }).in('activity', diary.activities.map((a) => a.id));
  return res.status(200).json(await loadYear());
}

module.exports = async (req, res) => {
  if (req.query.action !== 'overview') res.setHeader('Cache-Control', 'no-store');
  const action = req.query.action;
  if (req.method === 'GET' && action === 'setup') return res.status(200).json(await withUsage(await loadYear()));
  if (req.method === 'GET' && action === 'member') return member(req, res);
  if (req.method === 'GET' && action === 'overview') return overview(req, res);
  if (req.method === 'GET' && action === 'image') return fetchImage(req, res);
  if (req.method === 'GET' && action === 'queue') return queue(req, res);
  if (req.method === 'GET' && action === 'log') return log(req, res);
  if (req.method === 'POST' && action === 'submit') return submit(req, res);
  if (req.method === 'POST' && action === 'decide') return decide(req, res);
  if (req.method === 'POST' && action === 'seen') return seen(req, res);
  if (req.method === 'POST' && action === 'setup') return saveSetup(req, res);
  if (req.method === 'POST' && action === 'new-year') return newYear(req, res);
  if (req.method === 'GET' && action === 'badges') return listBadges(req, res);
  if (req.method === 'POST' && action === 'badge') return giveBadge(req, res);
  return res.status(400).json({ error: 'Unknown action' });
};