const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;

function parseCookies(req) {
  const cookies = {};
  const header = req.headers.cookie || '';
  header.split(';').forEach(part => {
    const [key, ...val] = part.trim().split('=');
    if (key) cookies[key.trim()] = decodeURIComponent(val.join('='));
  });
  return cookies;
}

function getStaffRoleIds() {
  return (process.env.STAFF_ROLE_IDS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
}

function cookieFlags() {
  const secure = process.env.VERCEL_ENV === 'production' ? '; Secure' : '';
  return `HttpOnly; SameSite=Lax${secure}; Path=/`;
}

function buildSessionCookie(payload) {
  const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '24h' });
  return `vsession=${token}; ${cookieFlags()}; Max-Age=86400`;
}

function clearSessionCookie() {
  return `vsession=; ${cookieFlags()}; Max-Age=0`;
}

function buildStateCookie(state) {
  return `oauth_state=${state}; ${cookieFlags()}; Max-Age=600`;
}

function clearStateCookie() {
  return `oauth_state=; ${cookieFlags()}; Max-Age=0`;
}

function verifySession(req) {
  const cookies = parseCookies(req);
  const token = cookies.vsession;
  if (!token) return null;
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

function requireSession(req, res, allowed) {
  const session = verifySession(req);
  if (!session) {
    res.status(401).json({ error: 'Not authenticated' });
    return null;
  }
  if (!allowed(session)) {
    res.status(403).json({ error: 'Insufficient permissions' });
    return null;
  }
  return session;
}

const requireStaff = (req, res) => requireSession(req, res, (s) => s.is_staff);
const requireEvents = (req, res) => requireSession(req, res, (s) => s.is_staff || s.is_events);

module.exports = {
  parseCookies,
  getStaffRoleIds,
  buildSessionCookie,
  clearSessionCookie,
  buildStateCookie,
  clearStateCookie,
  verifySession,
  requireStaff,
  requireEvents,
};
