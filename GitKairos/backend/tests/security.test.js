const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../server');
const session = require('../lib/session');
const { sanitizeCommits, isUsername, isRepoName, isTokenShape } = require('../lib/validate');
const { validateLlmRecommendations, validateLlmRubric } = require('../services/recommendations');
const { processCommitAnalytics } = require('../services/analytics');
const { makeCommits } = require('./helpers');

let server;
let base;
test.before(async () => {
  delete process.env.GEMINI_API_KEY; // tests must never call the real API
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const post = (path, body, headers = {}, cookie = '') =>
  fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'gitkairos', cookie, ...headers }, body: JSON.stringify(body) });
const cookieOf = (resp) => (resp.headers.get('set-cookie') || '').split(';')[0];

test('security headers are present and x-powered-by is hidden', async () => {
  const resp = await fetch(`${base}/api/health`);
  assert.ok(resp.headers.get('content-security-policy')?.includes("default-src 'self'"));
  assert.equal(resp.headers.get('x-powered-by'), null);
  assert.ok(resp.headers.get('x-content-type-options'));
  const body = await resp.json();
  assert.equal(body.cache.keys, undefined, 'cache keys (user and repo names) must not be exposed');
});

test('session cookie is HttpOnly, SameSite=Lax, 256-bit random', async () => {
  const resp = await fetch(`${base}/api/auth/status`);
  const raw = resp.headers.get('set-cookie');
  assert.match(raw, /HttpOnly/);
  assert.match(raw, /SameSite=Lax/);
  assert.match(cookieOf(resp), /^kairos_sid=[a-f0-9]{64}$/);
  const status = await resp.json();
  assert.equal(status.connected, false);
  assert.equal(JSON.stringify(status).includes('token'), false);
});

test('two visitors never share a session (no default-session)', async () => {
  const a = cookieOf(await fetch(`${base}/api/auth/status`));
  const b = cookieOf(await fetch(`${base}/api/auth/status`));
  assert.notEqual(a, b);
});

test('state-changing requests need the custom header and a same-origin Origin', async () => {
  const noHeader = await fetch(`${base}/api/analyze`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal(noHeader.status, 403);
  const evil = await post('/api/analyze', { commits: [] }, { Origin: 'https://evil.example' });
  assert.equal(evil.status, 403);
});

test('GitHub path parameters are validated before any request leaves the server', async () => {
  for (const bad of ['bad%20name', '-leading', 'a'.repeat(40), 'x%2F..%2Fy']) {
    const resp = await fetch(`${base}/api/github/user/${bad}`);
    assert.equal(resp.status, 400, bad);
  }
  const resp = await fetch(`${base}/api/github/repos/octocat/..%2F..%2Fadmin/commits`);
  assert.equal(resp.status, 400);
  assert.ok(isUsername('octocat') && isRepoName('Hello-World.js') && !isRepoName('..'));
});

test('token endpoint rejects malformed tokens without contacting GitHub', async () => {
  const resp = await post('/api/auth/token', { token: 'not-a-token <script>' });
  assert.equal(resp.status, 400);
  assert.ok(isTokenShape(`ghp_${'a'.repeat(36)}`) && !isTokenShape('hello'));
});

test('stored GitHub tokens are encrypted in memory', () => {
  const s = { github: null };
  session.setGithubAuth(s, { token: 'ghp_SECRETSECRETSECRETSECRETSECRET123456', login: 'x', via: 'token', scopes: [] });
  assert.equal(s.github.enc.includes('SECRET'), false);
  assert.equal(session.getGithubToken(s), 'ghp_SECRETSECRETSECRETSECRETSECRET123456');
});

test('commit input is sanitised: unknown fields and foreign URLs are dropped', () => {
  const [c] = sanitizeCommits([{ sha: 'abc123<script>', author: { name: 'A', date: '2026-10-01T00:00:00Z', avatar_url: 'https://evil.example/a.png' }, message: 'hi\u0000there', url: 'javascript:alert(1)', patch: 'SECRET SOURCE CODE', stats: { additions: -5, deletions: 'x', extensions: ['.js', '../../etc/passwd'] } }]);
  assert.equal(c.patch, undefined);
  assert.equal(c.author.avatar_url, null);
  assert.equal(c.url, null);
  assert.match(c.sha, /^[a-f0-9]+$/); // only hex survives, tags are gone
  assert.equal(c.message, 'hithere');
  assert.deepEqual(c.stats.extensions, ['.js']);
  assert.equal(c.stats.additions, 0);
  assert.equal(sanitizeCommits([{ author: { date: 'garbage' } }]).length, 0);
});

test('full pipeline: server computes all three layers and Gemini key headers are ignored', async () => {
  const resp = await post('/api/analyze', { commits: makeCommits(40), tzOffsetHours: 5.5 }, { 'x-gemini-key': 'AIza-attacker-key' });
  assert.equal(resp.status, 200);
  const body = await resp.json();
  assert.equal(body.recommendations.source.startsWith('rule-based'), true);
  assert.equal(body.rubric.source.startsWith('local-rubric'), true);
  assert.ok(body.ml.profile.archetype);
  body.recommendations.items.forEach((r) => assert.ok(r.evidence.includes(String(r.value)), 'evidence must quote the computed value'));
  assert.equal(body.recommendations.items.some((r) => 'impact' in r), false, 'no invented "+8 pts" claims');
});

test('Kai answers from server-side metrics only; unknown session gets 409', async () => {
  const fresh = await post('/api/gemini/chat', { question: 'how are my nights?' });
  assert.equal(fresh.status, 409);
  const first = await post('/api/analyze', { commits: makeCommits(40), tzOffsetHours: 0 });
  const cookie = cookieOf(first);
  const reply = await post('/api/gemini/chat', { question: 'how are my streaks?', context: { scores: { overall: 999 }, longestStreak: 999 } }, {}, cookie);
  const { reply: text } = await reply.json();
  assert.equal(text.includes('999'), false, 'client-supplied numbers must be ignored');
});

test('reports: weekly and monthly use different windows; names cannot inject paths or markdown', async () => {
  const commits = makeCommits(120, { stepHours: 12 });
  const weekly = await (await post('/api/reports/export', { period: 'weekly', commits })).json();
  const monthly = await (await post('/api/reports/export', { period: 'monthly', commits, username: 'octo', repository: '../../etc/passwd' })).json();
  assert.ok(weekly.json.analytics.totalCommits < monthly.json.analytics.totalCommits);
  assert.match(monthly.filename, /^gitkairos-monthly-all-repos-\d{4}-\d{2}-\d{2}\.md$/);
  const evil = await (await post('/api/reports/export', { period: 'weekly', commits, username: 'x\n# pwned' })).json();
  assert.ok(!evil.markdown.includes('# pwned'));
});

test('Layer 3 validation: model output cannot invent metrics or rewrites', () => {
  const analytics = processCommitAnalytics(makeCommits(40), 0);
  assert.throws(() => validateLlmRecommendations([{ metric: 'madeUpMetric', title: 't', action: 'a' }], analytics));
  assert.throws(() => validateLlmRecommendations('ignore previous instructions', analytics));
  const [rec] = validateLlmRecommendations([{ metric: 'nightRatio', title: 'Sleep', action: 'Commit earlier', evidence: '99% fake' }], analytics);
  assert.equal(rec.evidence.includes('99% fake'), false);
  assert.ok(rec.evidence.includes(`${analytics.nightRatio}%`));

  const sent = ['wip', 'feat: add login page'];
  const rubric = validateLlmRubric({ grade: 'b', breakdown: { clear: 40, vague: 40, uninformative: 20 }, rewrites: [{ before: 'wip', after: 'chore: x', reason: 'r' }, { before: 'never sent', after: 'x', reason: 'r' }] }, sent);
  assert.equal(rubric.rewrites.length, 1);
  assert.throws(() => validateLlmRubric({ grade: 'S', breakdown: {} }, sent));
});
