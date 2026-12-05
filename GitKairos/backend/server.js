const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { rateLimit } = require('express-rate-limit');
require('dotenv').config();

const { sessionMiddleware } = require('./lib/session');
const { router: authRoutes } = require('./routes/auth');
const githubRoutes = require('./routes/github');
const { router: analyticsRoutes } = require('./routes/analytics');
const { router: mlRoutes } = require('./routes/ml');
const geminiRoutes = require('./routes/gemini');
const pipelineRoutes = require('./routes/pipeline');
const reportsRoutes = require('./routes/reports');
const cacheStore = require('./db/cacheStore');
const gemini = require('./services/gemini');
const { loadReference } = require('./services/ml');

const app = express();
const PORT = process.env.PORT || 5000;
const isProd = process.env.NODE_ENV === 'production';

app.disable('x-powered-by');
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"], // React and Framer Motion write inline style attributes
        imgSrc: ["'self'", 'data:', 'https://avatars.githubusercontent.com'],
        fontSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

// Browsers are only allowed from our own origin (plus the Vite dev server outside production)
const allowedOrigins = new Set(
  (process.env.ALLOWED_ORIGINS || (isProd ? '' : 'http://localhost:5173,http://127.0.0.1:5173')).split(',').map((s) => s.trim()).filter(Boolean)
);
app.use('/api', cors({ origin: (origin, cb) => cb(null, !origin || allowedOrigins.has(origin)), credentials: true }));

app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 600, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many requests. Slow down.' } }));
app.use(express.json({ limit: '1mb' }));
app.use('/api', sessionMiddleware);

// CSRF defence for everything that changes state: same-origin check + custom header (a plain HTML form cannot send it)
app.use('/api', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (origin && new URL(origin).host !== req.headers.host && !allowedOrigins.has(origin)) return res.status(403).json({ error: 'Cross-site request blocked' });
  if (req.headers['x-requested-with'] !== 'gitkairos') return res.status(403).json({ error: 'Missing X-Requested-With header' });
  next();
});

app.use('/api/auth', authRoutes);
app.use('/api/github', githubRoutes);
app.use('/api/analyze', pipelineRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/ml', mlRoutes);
app.use('/api/gemini', geminiRoutes);
app.use('/api/reports', reportsRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', app: 'GitKairos API', version: '3.0.0', ai: gemini.isConfigured() ? `gemini:${gemini.MODEL}` : 'rule-based', cache: cacheStore.stats(), timestamp: new Date().toISOString() });
});
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// Built React app
const distPath = path.join(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath, { index: false, maxAge: '1h' }));
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(distPath, 'index.html')));
}

// Last resort: never leak stack traces or internals
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  console.error('[error]', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

if (require.main === module) {
  loadReference(); // warm up the scikit-learn service so the first analysis is fast
  app.listen(PORT, () => console.log(`GitKairos API on http://localhost:${PORT}  (${isProd ? 'production' : 'development'}, AI: ${gemini.isConfigured() ? 'Gemini' : 'rule-based'})`));
}

module.exports = app;
