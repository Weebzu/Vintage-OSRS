const { verifySession } = require('../_lib/auth');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  const session = verifySession(req);
  if (!session) return res.status(401).json({ error: 'Not authenticated' });

  res.status(200).json({
    discord_id: session.discord_id,
    username:   session.username,
    avatar:     session.avatar,
    is_staff:   session.is_staff,
  });
};
