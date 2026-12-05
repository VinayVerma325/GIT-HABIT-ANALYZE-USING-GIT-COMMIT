/** Builds a deterministic list of commits for tests. */
function makeCommits(n = 40, { start = '2026-10-01T18:00:00Z', stepHours = 20 } = {}) {
  const base = Date.parse(start);
  const messages = ['feat(auth): add oauth callback', 'wip', 'fix(api): handle empty array', 'update files', 'docs: explain layers', 'refactor(ml): extract centroids'];
  return Array.from({ length: n }, (_, i) => ({
    sha: (0xabc000 + i).toString(16),
    author: { name: 'Test Dev', login: 'testdev', date: new Date(base + i * stepHours * 3600000).toISOString() },
    message: messages[i % messages.length],
    stats: { additions: 10 + ((i * 37) % 300), deletions: (i * 11) % 40, filesChanged: 2, extensions: i % 2 ? ['.js', '.md'] : ['.py'] },
  }));
}
module.exports = { makeCommits };
