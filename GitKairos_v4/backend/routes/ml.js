const express = require('express');
const { buildMlResult } = require('../services/ml');

const router = express.Router();

/** POST /api/ml/cluster - Layer 2 profile for the analytics this session last computed. */
router.post('/cluster', async (req, res) => {
  const last = req.session.lastAnalysis;
  if (!last) return res.status(409).json({ error: 'Run the analysis first' });
  last.ml = await buildMlResult(last.analytics);
  res.json(last.ml);
});

module.exports = { router };
