const crypto = require('crypto');
const fetch = require('node-fetch');
const {
  parseCookies, getStaffRoleIds,
  buildSessionCookie, clearSessionCookie,
  buildStateCookie, clearStateCookie,
  verifySession,
} = require('./_lib/auth');

const CLIENT_ID     = process.env.EVENTS_CLIENT_ID;
const CLIENT_SECRET = process.env.EVENTS_CLIENT_SECRET;
const REDIRECT_URI  = process.env.DISCORD_OAUTH_REDIRECT_URI;
const BOT_TOKEN     = process.env.EVENTS_BOT_TOKEN;
const GUILD_ID      = process.env.DISCORD_GUILD_ID;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const action = req.query.action;

  // GET /api/auth?action=login — redirect to Discord OAuth
  if (action === 'login') {
    if (!CLIENT_ID || !REDIRECT_URI) return res.status(500).send('OAuth not configured');
    const state = crypto.randomBytes(16).toString('hex');
    const params = new URLSearchParams({
      client_id:     CLIENT_ID,
      redirect_uri:  REDIRECT_URI,
      response_type: 'code',
      scope:         'identify',
      state,
    });
    res.setHeader('Set-Cookie', buildStateCookie(state));
    return res.redirect(302, `https://discord.com/oauth2/authorize?${params}`);
  }

  // GET /api/auth?action=callback — OAuth2 code exchange
  if (action === 'callback') {
    const { code, state } = req.query;
    const cookies = parseCookies(req);
    if (!code || !state || state !== cookies.oauth_state) {
      res.setHeader('Set-Cookie', clearStateCookie());
      return res.redirect(302, '/events-admin.html?error=invalid_state');
    }
    res.setHeader('Set-Cookie', clearStateCookie());
    try {
      const tokenRes = await fetch('https://discord.com/api/v10/oauth2/token', {
        method:  'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id:     CLIENT_ID,
          client_secret: CLIENT_SECRET,
          grant_type:    'authorization_code',
          code,
          redirect_uri:  REDIRECT_URI,
        }),
      });
      if (!tokenRes.ok) throw new Error(`Token exchange ${tokenRes.status}: ${await tokenRes.text()}`);
      const { access_token } = await tokenRes.json();

      const userRes = await fetch('https://discord.com/api/v10/users/@me', {
        headers: { Authorization: `Bearer ${access_token}` },
      });
      if (!userRes.ok) throw new Error(`User fetch ${userRes.status}`);
      const user = await userRes.json();

      const memberRes = await fetch(
        `https://discord.com/api/v10/guilds/${GUILD_ID}/members/${user.id}`,
        { headers: { Authorization: `Bot ${BOT_TOKEN}` } }
      );
      const memberBody = await memberRes.json();
      console.log('[auth/callback] member fetch status:', memberRes.status, 'roles:', memberBody.roles, 'staffIds:', getStaffRoleIds());
      const roles = memberRes.ok ? (memberBody.roles || []) : [];
      const is_staff = roles.some(r => getStaffRoleIds().includes(r));

      res.setHeader('Set-Cookie', buildSessionCookie({ discord_id: user.id, username: user.username, avatar: user.avatar || null, roles, is_staff }));
      return res.redirect(302, '/events-admin.html');
    } catch (err) {
      console.error('[auth/callback]', err.message);
      return res.redirect(302, '/events-admin.html?error=auth_failed');
    }
  }

  // GET /api/auth?action=me — return current session info
  if (action === 'me') {
    const session = verifySession(req);
    if (!session) return res.status(401).json({ error: 'Not authenticated' });
    return res.status(200).json({
      discord_id: session.discord_id,
      username:   session.username,
      avatar:     session.avatar,
      is_staff:   session.is_staff,
    });
  }

  // POST /api/auth?action=logout — clear session cookie
  if (action === 'logout') {
    res.setHeader('Set-Cookie', clearSessionCookie());
    return res.status(200).json({ ok: true });
  }

  return res.status(400).json({ error: 'Unknown action' });
};
