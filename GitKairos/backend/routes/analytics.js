const express = require('express');
const { processCommitAnalytics } = require('../services/analytics');
const { sanitizeCommits, clampNumber } = require('../lib/validate');

const router = express.Router();

/** POST /api/analytics/process - Layer 1 metrics from commit metadata. */
router.post('/process', (req, res) => {
  const commits = sanitizeCommits(req.body?.commits);
  if (!commits.length) return res.status(400).json({ error: 'A non-empty commits array is required' });
  const analytics = processCommitAnalytics(commits, clampNumber(req.body?.tzOffsetHours, -12, 14, 0));
  req.session.lastAnalysis = { analytics, ml: null, at: Date.now() };
  res.json(analytics);
});

module.exports = { router };
