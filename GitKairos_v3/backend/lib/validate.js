/**
 * Input validation helpers.
 * Every value that reaches GitHub, Gemini or a file name passes through here first.
 */
const USERNAME_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const REPO_RE = /^[A-Za-z0-9._-]{1,100}$/;
const TOKEN_RE = /^(?:gh[pousr]_[A-Za-z0-9]{20,255}|github_pat_[A-Za-z0-9_]{20,255}|[a-f0-9]{40})$/;
const EXT_RE = /^(?:\.[a-z0-9]{1,10}|other)$/;

const isUsername = (v) => typeof v === 'string' && USERNAME_RE.test(v);
const isRepoName = (v) => typeof v === 'string' && REPO_RE.test(v) && v !== '.' && v !== '..';
const isTokenShape = (v) => typeof v === 'string' && TOKEN_RE.test(v.trim());

function clampNumber(value, min, max, fallback = min) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/** Trim, strip control characters, cap length. */
function cleanText(value, max = 200) {
  if (typeof value !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
}

const AVATAR_PREFIX = 'https://avatars.githubusercontent.com/';
const COMMIT_URL_PREFIX = 'https://github.com/';

/**
 * Normalises commits coming from the browser. Unknown fields are dropped,
 * so a client can never smuggle extra data (or source code) into the pipeline.
 */
function sanitizeCommits(raw, limit = 1000) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const c of raw.slice(0, limit)) {
    if (!c || typeof c !== 'object') continue;
    const date = new Date(c.author?.date);
    if (Number.isNaN(date.getTime())) continue;

    let stats = null;
    if (c.stats && typeof c.stats === 'object') {
      stats = {
        additions: Math.round(clampNumber(c.stats.additions, 0, 1e6, 0)),
        deletions: Math.round(clampNumber(c.stats.deletions, 0, 1e6, 0)),
        filesChanged: Math.round(clampNumber(c.stats.filesChanged, 0, 1e5, 0)),
        extensions: Array.isArray(c.stats.extensions)
          ? c.stats.extensions.filter((e) => typeof e === 'string' && EXT_RE.test(e)).slice(0, 50)
          : [],
      };
    }

    const avatar = typeof c.author?.avatar_url === 'string' && c.author.avatar_url.startsWith(AVATAR_PREFIX);
    const url = typeof c.url === 'string' && c.url.startsWith(COMMIT_URL_PREFIX);
    out.push({
      sha: cleanText(String(c.sha ?? ''), 40).replace(/[^a-f0-9]/gi, '').slice(0, 40),
      author: {
        name: cleanText(c.author?.name, 80) || 'Unknown',
        login: cleanText(c.author?.login, 40) || null,
        avatar_url: avatar ? c.author.avatar_url : null,
        date: date.toISOString(),
      },
      message: cleanText(c.message, 500),
      url: url ? c.url : null,
      stats,
    });
  }
  return out;
}

module.exports = { isUsername, isRepoName, isTokenShape, clampNumber, cleanText, sanitizeCommits };
