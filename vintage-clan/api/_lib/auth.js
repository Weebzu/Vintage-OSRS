const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;

// Bump to sign everyone out, e.g. after a permissions fix.
const SESSION_VERSION = 2;

function parseCookies(req) {
  const cookies = {};
  const header = req.headers.cookie || '';
  header.split(';').forEach(part => {
    const [key, ...val] = part.trim().split('=');
    if (key) cookies[key.trim()] = decodeURIComponent(val.join('='));
  });
  return cookies;
}

function cookieFlags() {
  const secure = process.env.VERCEL_ENV === 'production' ? '; Secure' : '';
  return `HttpOnly; SameSite=Lax${secure}; Path=/`;
}

function buildSessionCookie(payload) {
  const token = jwt.sign({ ...payload, v: SESSION_VERSION }, JWT_SECRET, { expiresIn: '24h' });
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
    const session = jwt.verify(token, JWT_SECRET);
    return session.v === SESSION_VERSION ? session : null;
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

module.exports = {
  parseCookies,
  buildSessionCookie,
  clearSessionCookie,
  buildStateCookie,
  clearStateCookie,
  verifySession,
  requireStaff,
};
