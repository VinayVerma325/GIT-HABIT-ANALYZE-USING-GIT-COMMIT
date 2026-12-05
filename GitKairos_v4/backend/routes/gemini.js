const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { gradeMessages, recommend, answerQuestion } = require('../services/coach');
const { buildMlResult } = require('../services/ml');
const { cleanText } = require('../lib/validate');

const router = express.Router();

// The Gemini key is ours and every call costs quota: keep this endpoint group tightly limited.
router.use(rateLimit({ windowMs: 10 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many AI requests. Try again in a few minutes.' } }));

function requireAnalysis(req, res) {
  const last = req.session.lastAnalysis;
  if (!last) res.status(409).json({ error: 'Run the analysis first' });
  return last;
}

/** POST /api/gemini/rubric - grade commit messages (Conventional Commits rubric). */
router.post('/rubric', async (req, res) => {
  const messages = Array.isArray(req.body?.messages) ? req.body.messages.slice(0, 500).map((m) => cleanText(m, 300)) : [];
  if (!messages.length) return res.status(400).json({ error: 'A non-empty messages array is required' });
  res.json(await gradeMessages(messages));
});

/** POST /api/gemini/recommendations - advice built only from this session's computed metrics. */
router.post('/recommendations', async (req, res) => {
  const last = requireAnalysis(req, res);
  if (!last) return;
  last.ml = last.ml || (await buildMlResult(last.analytics));
  res.json(await recommend(last.analytics, last.ml));
});

/** POST /api/gemini/chat - Kai answers from the same server-side metrics, never from client-sent numbers. */
router.post('/chat', async (req, res) => {
  const question = cleanText(req.body?.question, 400);
  if (!question) return res.status(400).json({ error: 'A question is required' });
  const last = requireAnalysis(req, res);
  if (!last) return;
  last.ml = last.ml || (await buildMlResult(last.analytics));
  res.json(await answerQuestion(question, last));
});

module.exports = router;
