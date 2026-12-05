/**
 * GitHub ingestion tests against a fake GitHub server: no network, no rate limit, fully repeatable.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const path = require('path');

const seen = []; // every request the fake GitHub received
let remaining = 4000;
const fakeGithub = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  seen.push(url.pathname + url.search);
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('x-ratelimit-remaining', String(remaining));
  res.setHeader('x-ratelimit-reset', String(Math.floor(Date.now() / 1000) + 3600));
  const now = Date.now();
  if (url.pathname.endsWith('/missing/commits')) return res.writeHead(404).end('{}');
  if (url.pathname === '/repos/octo/demo/commits') {
    // Honour `since`: after the first sync nothing is newer
    const since = url.searchParams.get('since');
    const all = [0, 1, 2].map((i) => ({
      sha: `abcdef${i}`.padEnd(40, '0'),
      html_url: `https://github.com/octo/demo/commit/abcdef${i}`,
      author: { login: 'octo', avatar_url: 'https://avatars.githubusercontent.com/u/1' },
      commit: { author: { name: 'Octo', date: new Date(now - (i + 1) * 3600000).toISOString() }, message: `feat(x): change number ${i}\n\nbody` },
    }));
    const rows = since ? all.filter((c) => Date.parse(c.commit.author.date) >= Date.parse(since)) : all;
    return res.end(JSON.stringify(rows));
  }
  if (/^\/repos\/octo\/demo\/commits\/abcdef\d/.test(url.pathname)) {
    return res.end(JSON.stringify({
      stats: { additions: 12, deletions: 3 },
      files: [{ filename: 'src/secret_file.py', patch: '@@ SECRET PATCH CONTENT @@' }, { filename: 'README.md', patch: 'x' }, { filename: 'Makefile' }],
    }));
  }
  res.writeHead(404).end('{}');
});

let server;
let base;
const CACHE_FILE = path.join(__dirname, '..', 'db', 'cache.json');

test.before(async () => {
  delete process.env.GITHUB_TOKEN;
  await new Promise((r) => fakeGithub.listen(0, r));
  process.env.GITHUB_API_URL = `http://127.0.0.1:${fakeGithub.address().port}`;
  const app = require('../server'); // required after the env var is set
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => { server.close(); fakeGithub.close(); fs.rmSync(CACHE_FILE, { force: true }); });

test('commit sync keeps metadata only: extensions and counts, never file names or patches', async () => {
  const resp = await fetch(`${base}/api/github/repos/octo/demo/commits?months=12&max=50`);
  assert.equal(resp.status, 200);
  const body = await resp.json();
  assert.equal(body.count, 3);
  assert.deepEqual(body.commits[0].stats, { additions: 12, deletions: 3, filesChanged: 3, extensions: ['.py', '.md', 'other'] });
  const raw = JSON.stringify(body);
  assert.equal(raw.includes('secret_file'), false);
  assert.equal(raw.includes('SECRET PATCH'), false);
  assert.equal(body.commits[0].sha.length, 7);
});

test('second request is served from the cache, and refresh only asks GitHub for newer commits', async () => {
  const cached = await (await fetch(`${base}/api/github/repos/octo/demo/commits?months=12&max=50`)).json();
  assert.equal(cached.fromCache, true);

  const before = seen.length;
  const refreshed = await (await fetch(`${base}/api/github/repos/octo/demo/commits?months=12&max=50&refresh=true`)).json();
  assert.equal(refreshed.incremental, true);
  assert.equal(refreshed.newCommits, 0);
  assert.equal(refreshed.count, 3);
  const listCalls = seen.slice(before).filter((p) => p.startsWith('/repos/octo/demo/commits?'));
  assert.equal(listCalls.length, 1);
  assert.match(listCalls[0], /since=/);
  assert.equal(seen.slice(before).some((p) => /commits\/abcdef/.test(p)), false, 'stats are not fetched again');
});

test('unknown repositories map to a clean 404', async () => {
  const resp = await fetch(`${base}/api/github/repos/octo/missing/commits`);
  assert.equal(resp.status, 404);
  assert.match((await resp.json()).error, /Not found/);
});

test('ingestion stops early when GitHub reports the rate limit is nearly used up', async () => {
  remaining = 3;
  await fetch(`${base}/api/github/repos/octo/demo/commits?months=6&max=50`); // records the low remaining value
  const resp = await fetch(`${base}/api/github/repos/octo/other/commits?months=6&max=50`);
  assert.equal(resp.status, 429);
  const body = await resp.json();
  assert.ok(body.resetAt);
  remaining = 4000;
});
