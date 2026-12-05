const express = require('express');
const { processCommitAnalytics } = require('../services/analytics');
const { buildMlResult } = require('../services/ml');
const { gradeMessages, recommend } = require('../services/coach');
const { sanitizeCommits, clampNumber } = require('../lib/validate');

const router = express.Router();

/**
 * POST /api/analyze - runs all three layers in order on the server:
 * Layer 1 analytics -> Layer 2 profile -> Layer 3 grading and advice.
 * The metrics the AI sees are the ones computed here, never numbers sent by the browser.
 */
router.post('/', async (req, res) => {
  const commits = sanitizeCommits(req.body?.commits);
  if (!commits.length) return res.status(400).json({ error: 'A non-empty commits array is required' });

  const analytics = processCommitAnalytics(commits, clampNumber(req.body?.tzOffsetHours, -12, 14, 0));
  const ml = await buildMlResult(analytics);
  const [rubric, recommendations] = await Promise.all([gradeMessages(commits.map((c) => c.message)), recommend(analytics, ml)]);

  req.session.lastAnalysis = { analytics, ml, at: Date.now() };
  res.json({ analytics, ml, rubric, recommendations });
});

module.exports = router;
