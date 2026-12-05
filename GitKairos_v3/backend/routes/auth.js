const express = require('express');
const crypto = require('crypto');
const { rateLimit } = require('express-rate-limit');
const { setGithubAuth, getGithubToken } = require('../lib/session');
const { isTokenShape } = require('../lib/validate');

const router = express.Router();

/**
 * GitHub access (read-only), held server-side.
 *   1. OAuth 2.0 with scope read:user only (public repositories need no scope).
 *   2. Read-only personal access token for private repositories: the explicit opt-in path.
 * The browser only ever holds an HttpOnly session cookie. Tokens are never sent back.
 */
router.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many sign-in attempts. Try again later.' } }));

const READ_ONLY_SCOPES = new Set(['read:user', 'user:email', 'read:org']);
const UA = 'GitKairos-Habit-Analyzer/3.0';
const timeout = () => AbortSignal.timeout(8000);

const oauthConfigured = () => Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET);
const safeEqual = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

async function fetchGithubUser(token) {
  const resp = await fetch('https://api.github.com/user', {
    headers: { Authorization: `Bearer ${token}`, 'User-Agent': UA, Accept: 'application/vnd.github+json' },
    signal: timeout(),
  });
  if (!resp.ok) return null;
  const data = await resp.json();
  const header = resp.headers.get('x-oauth-scopes');
  return {
    login: data.login,
    avatar: typeof data.avatar_url === 'string' && data.avatar_url.startsWith('https://avatars.githubusercontent.com/') ? data.avatar_url : null,
    scopes: header === null ? ['fine-grained'] : header.split(',').map((s) => s.trim()).filter(Boolean),
  };
}

const writeScopes = (scopes) => scopes.filter((s) => s !== 'fine-grained' && !READ_ONLY_SCOPES.has(s));

// Step 1: send the user to GitHub. `state` is bound to this session and checked on return (CSRF protection).
router.get('/github', (req, res) => {
  if (!oauthConfigured()) return res.redirect('/?auth=unconfigured');
  const state = crypto.randomBytes(24).toString('hex');
  req.session.oauthState = { value: state, at: Date.now() };
  const params = new URLSearchParams({
    client_id: process.env.GITHUB_CLIENT_ID,
    redirect_uri: process.env.GITHUB_CALLBACK_URL || `${req.protocol}://${req.get('host')}/api/auth/callback`,
    scope: 'read:user',
    state,
    allow_signup: 'false',
  });
  res.redirect(`https://github.com/login/oauth/authorize?${params}`);
});

// Step 2: GitHub calls back. Verify state, swap the code for a token on the server, rotate the session id.
router.get('/callback', async (req, res) => {
  const { code, state } = req.query;
  const saved = req.session.oauthState;
  req.session.oauthState = null;
  const stateOk = saved && Date.now() - saved.at < 10 * 60 * 1000 && typeof state === 'string' && safeEqual(state, saved.value);
  if (!stateOk || typeof code !== 'string' || !oauthConfigured()) return res.redirect('/?auth=error');

  try {
    const tokenResp = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': UA },
      body: JSON.stringify({ client_id: process.env.GITHUB_CLIENT_ID, client_secret: process.env.GITHUB_CLIENT_SECRET, code }),
      signal: timeout(),
    });
    const { access_token: token } = await tokenResp.json();
    if (!token) return res.redirect('/?auth=denied');
    const user = await fetchGithubUser(token);
    if (!user || writeScopes(user.scopes).length) return res.redirect('/?auth=error');

    setGithubAuth(req.rotateSession(), { token, login: user.login, avatar: user.avatar, via: 'oauth', scopes: user.scopes });
    res.redirect('/?auth=success'); // no token, no session id in the URL
  } catch {
    res.redirect('/?auth=error');
  }
});

// Read-only personal access token (private repositories, explicit opt-in)
router.post('/token', async (req, res) => {
  const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
  if (!isTokenShape(token)) return res.status(400).json({ error: 'That does not look like a GitHub token.' });
  try {
    const user = await fetchGithubUser(token);
    if (!user) return res.status(401).json({ error: 'GitHub rejected this token.' });
    const bad = writeScopes(user.scopes);
    if (bad.length) {
      return res.status(400).json({ error: `This token can write to your account (${bad.join(', ')}). Create a read-only token instead.` });
    }
    setGithubAuth(req.rotateSession(), { token, login: user.login, avatar: user.avatar, via: 'token', scopes: user.scopes });
    res.json({ connected: true, login: user.login, avatar: user.avatar, via: 'token', scopes: user.scopes });
  } catch {
    res.status(502).json({ error: 'Could not reach GitHub. Try again.' });
  }
});

router.get('/status', (req, res) => {
  const gh = req.session.github;
  res.json({
    oauthConfigured: oauthConfigured(),
    connected: Boolean(gh),
    login: gh?.login || null,
    avatar: gh?.avatar || null,
    via: gh?.via || null,
    scopes: gh?.scopes || [],
  });
});

// Revoke: forget the token now and, for OAuth sessions, also revoke the grant at GitHub.
router.post('/revoke', async (req, res) => {
  const gh = req.session.github;
  const token = getGithubToken(req.session);
  let grantRevoked = false;
  if (gh?.via === 'oauth' && token && oauthConfigured()) {
    try {
      const basic = Buffer.from(`${process.env.GITHUB_CLIENT_ID}:${process.env.GITHUB_CLIENT_SECRET}`).toString('base64');
      const resp = await fetch(`https://api.github.com/applications/${encodeURIComponent(process.env.GITHUB_CLIENT_ID)}/grant`, {
        method: 'DELETE',
        headers: { Authorization: `Basic ${basic}`, 'User-Agent': UA, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ access_token: token }),
        signal: timeout(),
      });
      grantRevoked = resp.status === 204;
    } catch {
      // best effort: the server-side copy is removed below either way
    }
  }
  req.destroySession();
  res.json({ revoked: true, grantRevoked, note: gh?.via === 'token' ? 'Removed from GitKairos. Delete the token in GitHub settings to invalidate it completely.' : undefined });
});

module.exports = { router };
