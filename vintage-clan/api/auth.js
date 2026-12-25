const crypto = require('crypto');
const fetch = require('node-fetch');
const {
  parseCookies, getStaffRoleIds,
  buildSessionCookie, clearSessionCookie,
  buildStateCookie, clearStateCookie,
  verifySession,
} = require('./_lib/auth');
const { linkedAccounts, accountsOf } = require('./_lib/accounts');
const supabase = require('./_lib/supabase');

const CLIENT_ID     = process.env.EVENTS_CLIENT_ID;
const CLIENT_SECRET = process.env.EVENTS_CLIENT_SECRET;
const REDIRECT_URI  = process.env.DISCORD_OAUTH_REDIRECT_URI;
const BOT_TOKEN     = process.env.EVENTS_BOT_TOKEN;
const GUILD_ID      = process.env.DISCORD_GUILD_ID;

const RANKS = ['Trial', 'New Member', 'Full Member', 'Senior Member', 'Veteran', 'Elder', 'Champion'];

// Previews live on their own address, so Discord has to send people back there instead of the live site.
function redirectUri(req) {
  return process.env.VERCEL_ENV === 'preview' ? `https://${req.headers.host}/api/auth/callback` : REDIRECT_URI;
}

function safePath(path) {
  return typeof path === 'string' && path.startsWith('/') && !path.startsWith('//') ? path : '/';
}

function withParam(path, key, value) {
  return `${path}${path.includes('?') ? '&' : '?'}${key}=${value}`;
}

// Discord sometimes answers 503 or 429 for a moment, so give it a couple more tries before failing the sign-in
async function retry(request) {
  for (let attempt = 1; ; attempt++) {
    const res = await request();
    if (attempt === 3 || (res.status !== 429 && res.status < 500)) return res;
    const wait = Number(res.headers.get('retry-after')) || attempt * 0.5;
    await new Promise((r) => setTimeout(r, Math.min(wait, 2) * 1000));
  }
}

async function discord(path, auth) {
  const res = await retry(() => fetch(`https://discord.com/api/v10${path}`, { headers: { Authorization: auth } }));
  return res.ok ? res.json() : null;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const action = req.query.action;

  // GET /api/auth?action=login — redirect to Discord OAuth
  if (action === 'login') {
    if (!CLIENT_ID || !REDIRECT_URI) return res.status(500).send('OAuth not configured');
    const state = crypto.randomBytes(16).toString('hex');
    const params = new URLSearchParams({
      client_id:     CLIENT_ID,
      redirect_uri:  redirectUri(req),
      response_type: 'code',
      scope:         'identify',
      state,
    });
    res.setHeader('Set-Cookie', buildStateCookie(`${state}|${safePath(req.query.next)}`));
    return res.redirect(302, `https://discord.com/oauth2/authorize?${params}`);
  }

  // GET /api/auth?action=callback — OAuth2 code exchange
  if (action === 'callback') {
    const { code, state } = req.query;
    const [expected, next] = (parseCookies(req).oauth_state || '').split('|');
    const back = safePath(next);
    res.setHeader('Set-Cookie', clearStateCookie());
    if (!code || !state || state !== expected) return res.redirect(302, withParam(back, 'error', 'invalid_state'));
    try {
      const tokenRes = await retry(() => fetch('https://discord.com/api/v10/oauth2/token', {
        method:  'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id:     CLIENT_ID,
          client_secret: CLIENT_SECRET,
          grant_type:    'authorization_code',
          code,
          redirect_uri:  redirectUri(req),
        }),
      }));
      if (!tokenRes.ok) throw new Error(`Token exchange ${tokenRes.status}: ${await tokenRes.text()}`);
      const { access_token } = await tokenRes.json();

      const user = await discord('/users/@me', `Bearer ${access_token}`);
      if (!user) throw new Error('User fetch failed');

      const [member, guildRoles] = await Promise.all([
        discord(`/guilds/${GUILD_ID}/members/${user.id}`, `Bot ${BOT_TOKEN}`),
        discord(`/guilds/${GUILD_ID}/roles`, `Bot ${BOT_TOKEN}`),
      ]);
      if (!guildRoles) throw new Error('Guild roles fetch failed');
      const roleIds = member ? member.roles : [];
      const names = guildRoles.filter((r) => roleIds.includes(r.id)).map((r) => r.name.trim().toLowerCase());
      const rank = [...RANKS].reverse().find((r) => names.includes(r.toLowerCase()));
      if (!rank) return res.redirect(302, withParam(back, 'error', 'not_member'));

      res.setHeader('Set-Cookie', buildSessionCookie({
        discord_id: user.id,
        username:   user.username,
        name:       user.global_name || user.username,
        avatar:     user.avatar || null,
        rank,
        is_staff:   names.includes('staff') || roleIds.some((r) => getStaffRoleIds().includes(r)),
        is_events:  names.includes('events team'),
      }));
      return res.redirect(302, back);
    } catch (err) {
      console.error('[auth/callback]', err.message);
      return res.redirect(302, withParam(back, 'error', 'auth_failed'));
    }
  }

  // GET /api/auth?action=me — return current session info
  if (action === 'me') {
    const session = verifySession(req);
    if (!session) return res.status(401).json({ error: 'Not authenticated' });
    const { discord_id, username, name, avatar, rank, is_staff, is_events } = session;
    const [linked, { count: rejected }, ...counts] = await Promise.all([
      linkedAccounts(),
      supabase.from('diary_submissions').select('id', { count: 'exact', head: true }).eq('discord_user_id', discord_id).eq('status', 'rejected').eq('seen', false),
      ...(is_staff ? [
        supabase.from('diary_submissions').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
        supabase.from('member_alts').select('rsn', { count: 'exact', head: true }).eq('status', 'pending'),
      ] : []),
    ]);
    const main = accountsOf(linked, discord_id).find((a) => a.main);
    const waiting = counts.reduce((sum, c) => sum + (c.count || 0), 0);
    return res.status(200).json({ discord_id, username, name, avatar, rank, is_staff, is_events, rsn: main?.rsn || null, waiting, rejected: rejected || 0 });
  }

  // POST /api/auth?action=logout — clear session cookie
  if (action === 'logout') {
    res.setHeader('Set-Cookie', clearSessionCookie());
    return res.status(200).json({ ok: true });
  }

  return res.status(400).json({ error: 'Unknown action' });
};
