const test = require('node:test');
const assert = require('node:assert/strict');
const { processCommitAnalytics } = require('../services/analytics');
const { classifyProfile, detectAnomalies, buildFeatureVector, loadReference } = require('../services/ml');
const { makeCommits } = require('./helpers');

const sample = [
  { sha: 'a1', author: { date: '2026-10-01T17:30:00Z' }, message: 'feat(auth): add GitHub OAuth callback route', stats: { additions: 30, deletions: 10, filesChanged: 2, extensions: ['.js', '.json'] } },
  { sha: 'a2', author: { date: '2026-10-02T17:45:00Z' }, message: 'fix(analytics): handle empty commit arrays', stats: { additions: 15, deletions: 5, filesChanged: 1, extensions: ['.js'] } },
  { sha: 'a3', author: { date: '2026-10-03T06:00:00Z' }, message: 'docs(readme): document 3-tier architecture', stats: { additions: 40, deletions: 2, filesChanged: 1, extensions: ['.md'] } },
];

test('Layer 1: heatmap, streaks, language mix, composite score', () => {
  const r = processCommitAnalytics(sample, 5.5, new Date('2026-10-04T00:00:00Z'));
  assert.equal(r.totalCommits, 3);
  assert.equal(r.longestStreak, 3);
  assert.equal(r.currentStreak, 3); // last commit day is yesterday in IST
  assert.equal(r.conventionalRatio, 100);
  assert.equal(r.sizeBuckets.atomic, 3);
  assert.equal(r.heatmap.length, 7);
  assert.equal(r.heatmap[0].length, 24);
  assert.equal(r.nightRatio, 67); // 23:00 and 23:15 IST
  assert.ok(r.languageMix.some((l) => l.language === 'JavaScript'));
  assert.ok(!r.languageMix.some((l) => l.language === 'JSON' || l.language === 'Markdown'), 'docs/config are not languages');
  assert.ok(r.scores.overall >= 0 && r.scores.overall <= 100);
});

test('Layer 1: result does not depend on the server timezone', () => {
  const original = process.env.TZ;
  const results = ['UTC', 'America/Los_Angeles', 'Asia/Kolkata', 'Pacific/Kiritimati'].map((tz) => {
    process.env.TZ = tz;
    return JSON.stringify(processCommitAnalytics(sample, 5.5, new Date('2026-10-04T00:00:00Z')));
  });
  process.env.TZ = original;
  assert.equal(new Set(results).size, 1);
});

test('Layer 1: a dormant repository has no current streak', () => {
  const r = processCommitAnalytics(sample, 0, new Date('2026-12-03T00:00:00Z'));
  assert.equal(r.currentStreak, 0);
  assert.equal(r.longestStreak, 3);
});

test('Layer 1: quiet weeks are filled with zeros so gaps are detectable', () => {
  const commits = [
    ...makeCommits(3, { start: '2026-09-01T10:00:00Z', stepHours: 2 }),
    ...makeCommits(3, { start: '2026-09-29T10:00:00Z', stepHours: 2 }),
  ];
  const r = processCommitAnalytics(commits, 0);
  assert.ok(r.weeklyCounts.length >= 5);
  assert.ok(r.weeklyCounts.includes(0));
  assert.equal(r.weeklyCounts.length, r.weekStarts.length);
});

test('Layer 1: sessions and burstiness are computed, not guessed', () => {
  const r = processCommitAnalytics(makeCommits(30, { stepHours: 1 }), 0); // one long session
  assert.ok(r.sessionHours >= 20);
  const steady = processCommitAnalytics(makeCommits(30, { stepHours: 24 }), 0);
  assert.ok(steady.burstiness < 0.35, `steady commits should score low, got ${steady.burstiness}`);
});

test('Layer 2: classifyProfile picks the nearest archetype and reports a margin-based confidence', () => {
  const p = classifyProfile([0.52, 0.2, 0.74, 0.7]);
  assert.equal(p.archetype, 'Night Owl Sprinter');
  assert.ok(p.confidence >= 50 && p.confidence <= 100);
  assert.equal(classifyProfile([0.12, 0.15, 0.25, 0.4]).archetype, 'Steady Daily Pacer');
  assert.equal(classifyProfile([0.17, 0.66, 0.5, 0.55]).archetype, 'Weekend Warrior');
});

test('Layer 2: z-score flags crunch weeks and interior gaps, ignores partial first/last week', () => {
  const flags = detectAnomalies([0, 10, 12, 11, 10, 48, 0, 11, 0], []);
  assert.ok(flags.some((f) => f.type === 'crunch' && f.count === 48));
  assert.ok(flags.some((f) => f.type === 'gap' && f.count === 0 && f.week === 7));
  assert.ok(!flags.some((f) => f.week === 1 || f.week === 9));
  assert.deepEqual(detectAnomalies([5, 6, 7], []), []); // too little data to judge
});

test('Layer 2: Python scikit-learn service returns 4 centroids and an elbow curve (or falls back cleanly)', async () => {
  const ref = await loadReference();
  assert.equal(ref.centroids.length, 4);
  assert.ok(['python-sklearn', 'node-fallback'].includes(ref.source));
  if (ref.source === 'python-sklearn') assert.equal(ref.elbowSse.length, 6);
  const v = buildFeatureVector({ nightRatio: 48, weekendRatio: 20, burstiness: 0.7, sessionHours: 4.2 });
  assert.equal(classifyProfile(v, ref.centroids).archetype, 'Night Owl Sprinter');
});
