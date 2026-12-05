# GitKairos: AI-Based Personal Coding Habit Analyzer

Free, individual-first analysis of your Git commit history. It reads **commit metadata only** (never source code),
computes explainable habit metrics, classifies your behaviour with K-Means and writes advice that cites the exact number behind it.

BCA Mini Project, SRMS CET Bareilly: Vinay Verma, Dimple, Anubhav Singh. Guide: Shivani Rastogi.

See **docs/GitKairos_Documentation.pdf** for a screenshot tour, formulas, API reference and troubleshooting.

## Three tiers, three honest AI layers

```text
backend/
  server.js              Express app: security headers, CORS, rate limits, CSRF check, sessions
  routes/                PRESENTATION: thin REST endpoints (validate, call a service, return JSON)
    auth.js  github.js  pipeline.js  analytics.js  ml.js  gemini.js  reports.js
  services/              BUSINESS LOGIC: pure and testable
    analytics.js           Layer 1  deterministic metrics, no AI
    ml.js                  Layer 2  K-Means profile + z-score anomalies
    coach.js, gemini.js,
    recommendations.js     Layer 3  Gemini Flash grading and advice, always validated
  db/cacheStore.js       DATA: metadata cache (memory + atomic JSON file, MongoDB swap-in point)
  lib/                   session store (AES-256-GCM tokens) and input validation
  ml_service/            thin Python scikit-learn service (K-Means, elbow method) + pytest
  tests/                 node:test suites (24 tests)
frontend/                Vite + React + TypeScript + Tailwind v4 + Chart.js + React Bits
docs/DOCUMENTATION.md         full guide with screenshots (also as GitKairos_Documentation.pdf)
docs/SYNOPSIS_COMPLIANCE.md   feature-by-feature check against the synopsis
```

**Guard rail:** the server computes every metric. The model only picks one metric from a fixed list and words the advice.
The evidence line shown to the user is rebuilt from the real value, so a recommendation can never cite a number Layers 1 and 2 did not compute.

## Run it

```bash
# 1. Configure (all keys are optional; the app works without them)
cd backend && cp .env.example .env      # set SESSION_SECRET for production

# 2. Build the frontend once
cd ../frontend && npm install && npm run build

# 3. Start everything on http://localhost:5000
cd ../backend && npm install && npm start
```

Optional Python service (K-Means centroids and elbow curve): `pip install -r backend/ml_service/requirements.txt`.
Without it the server uses identical built-in centroids.

Development with hot reload: `npm run dev` in `backend/` (port 5000) and in `frontend/` (port 5173, proxies `/api`).

## Tests

```bash
cd backend && npm test                     # 24 tests: analytics, ML, security, GitHub ingestion (fake GitHub server)
cd backend/ml_service && pip install pytest && pytest   # 3 tests: K-Means and elbow
```

## Security summary

| Area | What is done |
|---|---|
| Sessions | Random 256-bit id in an `HttpOnly; SameSite=Lax; Secure` cookie, rotated at login, 2h idle / 12h max |
| GitHub tokens | Server memory only, AES-256-GCM encrypted, never sent to the browser, revocable (OAuth grant revoked at GitHub too) |
| OAuth | `state` bound to the session and verified; scope is `read:user` only (the old `public_repo` scope can write) |
| Tokens pasted by users | Format checked, verified with GitHub, **rejected if they carry write scopes** |
| CSRF | Same-origin check plus required `X-Requested-With` header on every POST |
| Headers | Helmet with a strict CSP (no inline scripts, no external origins), HSTS, nosniff, no `X-Powered-By` |
| Abuse | Rate limits per route group, 1 MB body limit, strict timeouts on every outbound call |
| Input | Usernames, repo names, tokens and commit payloads validated; unknown fields dropped; URLs allow-listed |
| Gemini | Key only from the server environment, sent in a header, never accepted from a request; commit text treated as untrusted; output validated; rule-based fallback |
| Privacy | Only SHA, author, time, message, counts and file extensions are kept. File names and patches are discarded on arrival. Private-repo data never touches disk |
| Errors | Generic messages to the client, no stack traces, no upstream error bodies |

## Credits

Animated components in `frontend/src/components/reactbits/` are from [React Bits](https://reactbits.dev) by David Haz
(MIT + Commons Clause, see the licence file in that folder): SplitText, BlurText, ShinyText, CountUp, Magnet, LightRays, GlassSurface, ScrollVelocity, AnimatedContent.
Smooth scrolling by Lenis. Fonts: Geist, Geist Mono and Instrument Serif (SIL OFL), bundled locally.
