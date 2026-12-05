const express = require('express');
const crypto = require('crypto');
const { rateLimit } = require('express-rate-limit');
const cacheStore = require('../db/cacheStore');
const { getGithubToken } = require('../lib/session');
const { isUsername, isRepoName, clampNumber, cleanText } = require('../lib/validate');

const router = express.Router();
router.use(rateLimit({ windowMs: 10 * 60 * 1000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many GitHub requests. Try again shortly.' } }));

const API = process.env.GITHUB_API_URL || 'https://api.github.com'; // override only in tests
const UA = 'GitKairos-Habit-Analyzer/3.0';
const MIN_REMAINING = 20; // stop early and keep a buffer under GitHub's hourly limit
const rateState = new Map(); // rate key -> { remaining, resetAt }

class HttpError extends Error {
  constructor(status, publicMessage, extra = {}) {
    super(publicMessage);
    this.status = status;
    this.extra = extra;
  }
}

/** Which token to use, and which cache partition it belongs to (private data is never shared across users). */
function authContext(req) {
  const userToken = getGithubToken(req.session);
  const token = userToken || process.env.GITHUB_TOKEN || null;
  const scopeKey = userToken ? `u:${crypto.createHash('sha256').update(userToken).digest('hex').slice(0, 12)}` : 'public';
  return { token, scopeKey, isUser: Boolean(userToken), rateKey: token ? scopeKey : 'anon' };
}

async function ghFetch(path, ctx) {
  const state = rateState.get(ctx.rateKey);
  if (state && state.remaining < MIN_REMAINING && Date.now() < state.resetAt) {
    throw new HttpError(429, 'GitHub rate limit almost reached. Cached data will be used until it resets.', { resetAt: new Date(state.resetAt).toISOString() });
  }
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': UA };
  if (ctx.token) headers.Authorization = `Bearer ${ctx.token}`;
  const resp = await fetch(`${API}${path}`, { headers, signal: AbortSignal.timeout(10000) });

  const remaining = Number(resp.headers.get('x-ratelimit-remaining'));
  const reset = Number(resp.headers.get('x-ratelimit-reset'));
  if (Number.isFinite(remaining) && Number.isFinite(reset)) rateState.set(ctx.rateKey, { remaining, resetAt: reset * 1000 });

  if (resp.status === 404) throw new HttpError(404, 'Not found. It may not exist, or it is private and not shared with GitKairos.');
  if (resp.status === 401) throw new HttpError(401, 'GitHub rejected the stored token. Reconnect on the Connect page.');
  if (resp.status === 403 || resp.status === 429) throw new HttpError(429, 'GitHub rate limit reached. Try again after it resets.', { resetAt: reset ? new Date(reset * 1000).toISOString() : undefined });
  if (resp.status === 409) return { empty: true, rateRemaining: remaining };
  if (!resp.ok) throw new HttpError(502, 'GitHub request failed.');
  return { data: await resp.json(), rateRemaining: remaining };
}

async function mapLimit(items, limit, fn) {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(limit, queue.length) }, async () => {
    while (queue.length) await fn(queue.shift());
  }));
}

const fail = (res, err) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, ...err.extra });
  if (err?.name === 'TimeoutError' || err?.name === 'AbortError') return res.status(504).json({ error: 'GitHub took too long to respond.' });
  return res.status(502).json({ error: 'GitHub request failed.' });
};

/** GET /api/github/user/:username - profile and repositories. Own private repos appear only after an explicit token grant. */
router.get('/user/:username', async (req, res) => {
  const { username } = req.params;
  if (!isUsername(username)) return res.status(400).json({ error: 'Invalid GitHub username.' });
  const ctx = authContext(req);
  const key = `${ctx.scopeKey}:user:${username.toLowerCase()}`;
  const cached = cacheStore.get(key);
  if (cached?.fresh && req.query.refresh !== 'true') return res.json({ ...cached.data, fromCache: true });

  try {
    const { data: user } = await ghFetch(`/users/${encodeURIComponent(username)}`, ctx);
    const own = ctx.isUser && req.session.github?.login?.toLowerCase() === username.toLowerCase();
    const reposPath = own
      ? '/user/repos?affiliation=owner&sort=updated&per_page=30'
      : `/users/${encodeURIComponent(username)}/repos?type=owner&sort=updated&per_page=30`;
    const { data: repos } = await ghFetch(reposPath, ctx);

    const result = {
      username: user.login,
      name: cleanText(user.name || user.login, 80),
      avatar_url: String(user.avatar_url || '').startsWith('https://avatars.githubusercontent.com/') ? user.avatar_url : null,
      public_repos: user.public_repos,
      includesPrivate: own,
      repos: (Array.isArray(repos) ? repos : []).map((r) => ({
        name: r.name, full_name: r.full_name, language: r.language || 'Other', stars: r.stargazers_count, updated_at: r.updated_at, private: Boolean(r.private),
      })),
    };
    cacheStore.set(key, result, { persist: ctx.scopeKey === 'public' });
    res.json({ ...result, fromCache: false });
  } catch (err) {
    if (cached) return res.json({ ...cached.data, fromCache: true, stale: true });
    fail(res, err);
  }
});

/** Pulls commit metadata only. File names, patches and contents are discarded here. */
async function fetchCommitPages(owner, repo, since, maxCommits, ctx) {
  const rows = [];
  let remaining = null;
  for (let page = 1; page <= Math.ceil(maxCommits / 100); page++) {
    const q = new URLSearchParams({ per_page: '100', page: String(page), since });
    const { data, empty, rateRemaining } = await ghFetch(`/repos/${owner}/${repo}/commits?${q}`, ctx);
    remaining = rateRemaining;
    if (empty || !Array.isArray(data)) break;
    rows.push(...data);
    if (data.length < 100) break;
  }
  return { rows: rows.slice(0, maxCommits), remaining };
}

async function addDiffStats(commits, limit, owner, repo, ctx) {
  const targets = commits.filter((c) => !c.stats).slice(0, limit);
  await mapLimit(targets, 6, async (c) => {
    try {
      const { data } = await ghFetch(`/repos/${owner}/${repo}/commits/${c.full_sha}`, ctx);
      const files = Array.isArray(data.files) ? data.files : [];
      c.stats = {
        additions: data.stats?.additions ?? 0,
        deletions: data.stats?.deletions ?? 0,
        filesChanged: files.length,
        // extensions only: no file names, no patches, no contents
        extensions: files.map((f) => {
          const parts = String(f.filename || '').split('.');
          return parts.length > 1 ? `.${parts.pop().toLowerCase().slice(0, 10)}` : 'other';
        }),
      };
    } catch {
      // a single failed detail request must not fail the whole sync
    }
  });
}

/**
 * GET /api/github/repos/:owner/:repo/commits?months=12&max=300&refresh=true
 * First call downloads up to `max` commits from the last `months`. Later refreshes only ask GitHub
 * for commits newer than the newest one cached (incremental sync).
 */
router.get('/repos/:owner/:repo/commits', async (req, res) => {
  const { owner, repo } = req.params;
  if (!isUsername(owner) || !isRepoName(repo)) return res.status(400).json({ error: 'Invalid repository name.' });
  const months = Math.round(clampNumber(req.query.months, 1, 12, 12));
  const max = Math.round(clampNumber(req.query.max, 20, 500, 300));
  const ctx = authContext(req);
  const key = `${ctx.scopeKey}:commits:${owner.toLowerCase()}/${repo.toLowerCase()}:m${months}`;
  const cached = cacheStore.get(key);
  if (cached?.fresh && req.query.refresh !== 'true') return res.json({ ...cached.data, fromCache: true });

  try {
    const windowStart = new Date(Date.now() - months * 30 * 86400000).toISOString();
    const previous = cached?.data?.commits || [];
    const since = previous.length ? new Date(Date.parse(previous[0].author.date) + 1000).toISOString() : windowStart;
    const { rows, remaining } = await fetchCommitPages(owner, repo, since, max, ctx);

    const fresh = rows.map((c) => ({
      sha: c.sha.slice(0, 7),
      full_sha: c.sha,
      author: {
        name: cleanText(c.commit?.author?.name, 80) || 'Unknown',
        login: c.author?.login || null,
        avatar_url: String(c.author?.avatar_url || '').startsWith('https://avatars.githubusercontent.com/') ? c.author.avatar_url : null,
        date: c.commit?.author?.date || null,
      },
      message: cleanText(c.commit?.message, 500),
      url: c.html_url,
      stats: null,
    })).filter((c) => c.author.date);

    const seen = new Set(fresh.map((c) => c.full_sha));
    const commits = [...fresh, ...previous.filter((c) => !seen.has(c.full_sha) && c.author.date >= windowStart)].slice(0, max);
    await addDiffStats(commits, ctx.token ? 40 : 10, owner, repo, ctx);

    const result = { repository: `${owner}/${repo}`, count: commits.length, commits, incremental: previous.length > 0, newCommits: fresh.length, rateRemaining: remaining };
    cacheStore.set(key, result, { persist: ctx.scopeKey === 'public' });
    res.json({ ...result, fromCache: false });
  } catch (err) {
    if (cached) return res.json({ ...cached.data, fromCache: true, stale: true });
    fail(res, err);
  }
});

module.exports = router;
