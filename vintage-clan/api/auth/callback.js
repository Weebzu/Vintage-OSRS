const fetch = require('node-fetch');
const { parseCookies, getStaffRoleIds, buildSessionCookie, clearStateCookie } = require('../_lib/auth');

const CLIENT_ID     = process.env.EVENTS_CLIENT_ID;
const CLIENT_SECRET = process.env.EVENTS_CLIENT_SECRET;
const REDIRECT_URI  = process.env.DISCORD_OAUTH_REDIRECT_URI;
const BOT_TOKEN     = process.env.EVENTS_BOT_TOKEN;
const GUILD_ID      = process.env.DISCORD_GUILD_ID;

module.exports = async (req, res) => {
  const { code, state } = req.query;
  const cookies = parseCookies(req);

  // CSRF check
  if (!code || !state || state !== cookies.oauth_state) {
    res.setHeader('Set-Cookie', clearStateCookie());
    return res.redirect(302, '/events-admin.html?error=invalid_state');
  }

  res.setHeader('Set-Cookie', clearStateCookie());

  try {
    // Exchange code for Discord access token
    const tokenRes = await fetch('https://discord.com/api/v10/oauth2/token', {
      method: 'POST',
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

    // Get the user's Discord identity
    const userRes = await fetch('https://discord.com/api/v10/users/@me', {
      headers: { Authorization: `Bearer ${access_token}` },
    });
    if (!userRes.ok) throw new Error(`User fetch ${userRes.status}`);
    const user = await userRes.json();

    // Use the bot token to get the user's guild roles (avoids guilds.members.read scope)
    const memberRes = await fetch(
      `https://discord.com/api/v10/guilds/${GUILD_ID}/members/${user.id}`,
      { headers: { Authorization: `Bot ${BOT_TOKEN}` } }
    );
    const roles = memberRes.ok ? (await memberRes.json()).roles || [] : [];

    const staffRoleIds = getStaffRoleIds();
    const is_staff = roles.some(r => staffRoleIds.includes(r));

    const session = {
      discord_id: user.id,
      username:   user.username,
      avatar:     user.avatar || null,
      roles,
      is_staff,
    };

    res.setHeader('Set-Cookie', buildSessionCookie(session));
    res.redirect(302, '/events-admin.html');
  } catch (err) {
    console.error('[auth/callback]', err.message);
    res.redirect(302, '/events-admin.html?error=auth_failed');
  }
};
