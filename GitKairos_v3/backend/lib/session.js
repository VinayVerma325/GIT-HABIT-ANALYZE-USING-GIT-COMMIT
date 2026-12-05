/**
 * Server-side sessions.
 *  - Browser only ever holds an opaque, random, HttpOnly cookie.
 *  - GitHub tokens live in server memory, AES-256-GCM encrypted (never plain text, never sent to the browser).
 *  - Sessions expire after 2h idle / 12h absolute and the store is size-capped.
 */
const crypto = require('crypto');

const COOKIE_NAME = 'kairos_sid';
const IDLE_MS = 2 * 60 * 60 * 1000;
const MAX_AGE_MS = 12 * 60 * 60 * 1000;
const MAX_SESSIONS = 5000;
const SID_RE = /^[a-f0-9]{64}$/;

const secret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.SESSION_SECRET) {
  console.warn('[security] SESSION_SECRET not set: using a random key. Sessions reset on every restart.');
}
const KEY = crypto.createHash('sha256').update(secret).digest();
const sessions = new Map();

function encrypt(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', KEY, iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), enc].map((b) => b.toString('base64')).join('.');
}

function decrypt(payload) {
  try {
    const [iv, tag, enc] = payload.split('.').map((p) => Buffer.from(p, 'base64'));
    const decipher = crypto.createDecipheriv('aes-256-gcm', KEY, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

function parseCookies(header = '') {
  const out = {};
  header.split(';').forEach((part) => {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}

function isExpired(s, now = Date.now()) {
  return now - s.lastSeen > IDLE_MS || now - s.createdAt > MAX_AGE_MS;
}

function sweep() {
  const now = Date.now();
  for (const [sid, s] of sessions) if (isExpired(s, now)) sessions.delete(sid);
  // Hard cap: drop the oldest sessions first
  while (sessions.size > MAX_SESSIONS) sessions.delete(sessions.keys().next().value);
}
setInterval(sweep, 10 * 60 * 1000).unref();

function setCookie(req, res, sid) {
  const secure = process.env.NODE_ENV === 'production' || req.secure;
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${sid}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE_MS / 1000}${secure ? '; Secure' : ''}`
  );
}

function create(req, res) {
  const sid = crypto.randomBytes(32).toString('hex');
  const session = { sid, createdAt: Date.now(), lastSeen: Date.now(), github: null, oauthState: null, lastAnalysis: null };
  sessions.set(sid, session);
  setCookie(req, res, sid);
  return session;
}

/** Express middleware: attaches req.session (creates one when missing or expired). */
function sessionMiddleware(req, res, next) {
  const sid = parseCookies(req.headers.cookie)[COOKIE_NAME];
  let session = SID_RE.test(sid || '') ? sessions.get(sid) : null;
  if (session && isExpired(session)) {
    sessions.delete(sid);
    session = null;
  }
  if (!session) session = create(req, res);
  session.lastSeen = Date.now();
  req.session = session;
  req.rotateSession = () => {
    // New session id on every login: prevents session fixation
    sessions.delete(session.sid);
    req.session = create(req, res);
    return req.session;
  };
  req.destroySession = () => {
    sessions.delete(session.sid);
    res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
  };
  next();
}

function setGithubAuth(session, { token, login, avatar, via, scopes }) {
  session.github = { enc: encrypt(token), login, avatar, via, scopes, connectedAt: new Date().toISOString() };
}

function getGithubToken(session) {
  return session?.github ? decrypt(session.github.enc) : null;
}

module.exports = { sessionMiddleware, setGithubAuth, getGithubToken, parseCookies, encrypt, decrypt, COOKIE_NAME };
