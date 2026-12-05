const express = require('express');
const { processCommitAnalytics } = require('../services/analytics');
const { buildMlResult } = require('../services/ml');
const { buildLocalRecommendations } = require('../services/recommendations');
const { sanitizeCommits, clampNumber, isUsername, isRepoName } = require('../lib/validate');

const router = express.Router();
const DAY_MS = 86400000;
const PERIOD_DAYS = { weekly: 7, monthly: 30 };

const esc = (v) => String(v).replace(/[\\`*_{}[\]<>#|]/g, '\\$&');

function markdownReport({ username, repository, period, window, analytics, ml, recs, generatedAt }) {
  const s = analytics.scores;
  return [
    `# GitKairos ${period === 'weekly' ? 'Weekly' : 'Monthly'} Coding Habit Report`,
    `- **Developer:** @${esc(username)}`,
    `- **Repository:** ${esc(repository)}`,
    `- **Window:** ${window.from} to ${window.to} (ends at the latest commit)`,
    `- **Generated:** ${generatedAt}`,
    '- **Privacy:** commit metadata only. No source code was read or stored.',
    '',
    `## Habit score: ${s.overall} / 100`,
    '| Component | Weight | Score |',
    '|---|---|---|',
    `| Consistency | 25% | ${s.consistency} |`,
    `| Message Clarity | 20% | ${s.messageClarity} |`,
    `| Session Regularity | 20% | ${s.sessionRegularity} |`,
    `| Diff Sizing | 20% | ${s.diffSizing} |`,
    `| Language Breadth | 15% | ${s.languageBreadth} |`,
    '',
    '## Behaviour',
    `- **Profile (K-Means):** ${esc(ml.profile.archetype)} (${ml.profile.confidence}% confidence)`,
    `- **Commits:** ${analytics.totalCommits} on ${analytics.activeDays} active days`,
    `- **Peak window:** ${analytics.peakWindow} (${analytics.peakWindowPct}% of commits)`,
    `- **Streak:** current ${analytics.currentStreak} days, longest ${analytics.longestStreak} days`,
    `- **Late-night share:** ${analytics.nightRatio}%`,
    `- **Conventional Commits:** ${analytics.conventionalRatio}%`,
    '',
    '## Recommendations (each one cites its metric)',
    ...recs.map((r, i) => `${i + 1}. **${esc(r.title)}**: ${esc(r.evidence)}. ${esc(r.action)}`),
    '',
    '_Commit time is not coding time, and commit count is not productivity. This report describes habits, not performance._',
  ].join('\n');
}

/**
 * POST /api/reports/export - weekly or monthly summary computed on the server from the commits sent.
 * Body: { period: 'weekly' | 'monthly', commits, username?, repository?, tzOffsetHours? }
 */
router.post('/export', async (req, res) => {
  const period = PERIOD_DAYS[req.body?.period] ? req.body.period : 'monthly';
  const all = sanitizeCommits(req.body?.commits);
  if (!all.length) return res.status(400).json({ error: 'Commits are required to build a report' });

  const latest = Math.max(...all.map((c) => Date.parse(c.author.date)));
  const from = latest - PERIOD_DAYS[period] * DAY_MS;
  const windowed = all.filter((c) => Date.parse(c.author.date) >= from);

  const username = isUsername(req.body?.username) ? req.body.username : 'developer';
  const [owner, repo] = String(req.body?.repository || '').split('/');
  const repository = isUsername(owner) && isRepoName(repo) ? `${owner}/${repo}` : 'all-repos';

  const analytics = processCommitAnalytics(windowed, clampNumber(req.body?.tzOffsetHours, -12, 14, 0));
  const ml = await buildMlResult(analytics);
  const recs = buildLocalRecommendations(analytics); // rules, not LLM: a report must be reproducible
  const generatedAt = new Date().toISOString().slice(0, 10);
  const window = { from: new Date(from).toISOString().slice(0, 10), to: new Date(latest).toISOString().slice(0, 10) };

  res.json({
    period,
    generatedAt,
    window,
    filename: `gitkairos-${period}-${repository.replace('/', '-')}-${generatedAt}.md`,
    markdown: markdownReport({ username, repository, period, window, analytics, ml, recs, generatedAt }),
    json: { period, generatedAt, window, privacy: 'metadata-only', analytics, profile: ml.profile, anomalies: ml.anomalies, recommendations: recs },
  });
});

module.exports = router;
