const crypto = require('crypto');
const { buildStateCookie } = require('../_lib/auth');

const CLIENT_ID    = process.env.EVENTS_CLIENT_ID;
const REDIRECT_URI = process.env.DISCORD_OAUTH_REDIRECT_URI;

module.exports = async (req, res) => {
  if (!CLIENT_ID || !REDIRECT_URI) {
    return res.status(500).send('OAuth not configured');
  }

  const state = crypto.randomBytes(16).toString('hex');

  const params = new URLSearchParams({
    client_id:     CLIENT_ID,
    redirect_uri:  REDIRECT_URI,
    response_type: 'code',
    scope:         'identify',
    state,
  });

  res.setHeader('Set-Cookie', buildStateCookie(state));
  res.redirect(302, `https://discord.com/oauth2/authorize?${params}`);
};
