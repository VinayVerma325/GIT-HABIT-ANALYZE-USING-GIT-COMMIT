# GitKairos User and Developer Guide

**AI-Based Personal Coding Habit Analyzer**
BCA Mini Project, SRMS CET Bareilly · Vinay Verma, Dimple, Anubhav Singh · Guide: Shivani Rastogi
Version 3.0 · December 2026

[TOC]

---

## 1. What GitKairos does

GitKairos reads the **metadata** of a Git repository (commit time, author, message, number of files, lines added and deleted, file extensions) and turns it into a picture of your coding habits. It never reads source code.

It answers four plain questions:

- **When** do you work, and for how long?
- **How** do you commit: small steps or huge dumps?
- **How clear** are your commit messages?
- **What** should you change, and which exact number says so?

Three principles guide every screen:

1. **Explainable first.** Every score has a formula you can read. Every tip shows the number that produced it.
2. **Metadata only.** File names, patches and source code are dropped the moment they arrive.
3. **Habits, not performance.** Commit time is not coding time and commit count is not productivity. GitKairos describes behaviour. It never ranks people.

---

## 2. Quick start

### Requirements

| Tool | Version | Needed for |
|---|---|---|
| Node.js | 20 or newer | backend and frontend build |
| Python 3 with scikit-learn | optional | K-Means centroids and elbow curve |
| A GitHub account | optional | analysing your own repositories |
| A Gemini API key | optional | AI wording of tips (rules are used without it) |

### Install and run

```bash
# 1. Configure (every key is optional; the app works without them)
cd backend
cp .env.example .env          # set SESSION_SECRET for production

# 2. Build the frontend once
cd ../frontend
npm install
npm run build

# 3. Start everything on http://localhost:5000
cd ../backend
npm install
npm start
```

For development with hot reload, run `npm run dev` in `backend/` (port 5000) and in `frontend/` (port 5173, which proxies `/api`).

Optional, for the Python K-Means service: `pip install -r backend/ml_service/requirements.txt`. Without it the server uses identical built-in centroids.

### Run the tests

```bash
cd backend && npm test                                   # 24 tests
cd backend/ml_service && pip install pytest && pytest    # 3 tests
```

---

## 3. A tour of the app

The screenshots below use the built-in **sample dataset** (48 commits). Connect a repository to see your own habits.

### 3.1 Home

![The home page: floating glass navigation, animated light rays, the commit-pillar wave and three live numbers](screenshots/01-home-hero.png)

The home page opens with a cinematic scene: WebGL light rays, an isometric wave of commit pillars built from your real commit heatmap, and commit messages drifting past. The three cards show your **habit score**, the **number of commits analysed** and your **peak window**. Below the fold, a ticker scrolls your latest commit messages and speeds up as you scroll.

The navigation is a single floating glass bar. It holds the five main pages, search, settings and the **repository button** on the right, which shows the active repository and opens the Connect page.

### 3.2 Three layers

![Three cards: deterministic analytics, K-Means behaviour profile, coaching grade](screenshots/02-three-layers.png)

This section explains how GitKairos thinks, using your live numbers:

| Layer | What it does | Uses AI? |
|---|---|---|
| 1. Deterministic analytics | Heatmap, streaks, sessions, commit sizes, languages and the 100-point score | No. Plain maths. |
| 2. K-Means profile | Matches your behaviour to one of four archetypes and flags crunch weeks and gaps | Classic machine learning |
| 3. Coaching | Grades commit messages and writes advice | Gemini Flash, or rules when no key is set |

Each layer only uses what the previous one computed.

### 3.3 Your habits at a glance

![Habit score ring, score breakdown, behaviour profile and the 3D commit wall](screenshots/03-habits-overview.png)

**Habit score.** A ring from 0 to 100, with the five components below it (weights in section 4).

**Behaviour profile.** One of four archetypes, with the confidence and the four numbers it was decided from (late-night share, weekend share, burstiness, session length).

**Anomaly watch.** Weeks with unusually many commits (crunch) or very few (quiet gap), found with z-scores.

**Commit wall.** Every commit is a 3D block. The colour shows message quality (green clear, amber vague, red uninformative). The height shows how many lines changed. A flat dashed tile means diff stats have not been fetched for that commit yet.

Use the filter chips to dim everything except one quality, and the view switch to flip between the 3D wall and a plain list.

### 3.4 Commit details on hover

![A commit block popped up with a details card showing message, author, time, changed lines, files and extensions](screenshots/04-commit-hover.png)

Hover, focus (Tab) or tap a block and it rises up while a card shows the full message, author, local time, lines added and deleted, number of files and file extensions. **Click or press Enter to pin** the card, which also reveals an **Open on GitHub** link. Press **Esc** to close.

### 3.5 When you commit

![Weekday by hour heatmap with the peak four-hour window outlined](screenshots/05-heatmap.png)

A 7 by 24 grid in your local time. Darker means more commits. The four hours with the most commits are outlined as your **peak window**.

### 3.6 Analytics

![Heatmap, weekly rhythm, hour of day, language mix and commit size](screenshots/06-analytics.png)

- **Weekly rhythm.** Commits per week. Amber bars are crunch weeks, red bars are quiet gaps.
- **Hour of day.** Your peak window is highlighted.
- **Language mix.** Based on file extensions only. Docs and config files such as Markdown and JSON are not counted as languages.
- **Commit size.** Atomic (50 lines or fewer), moderate (51 to 250) and bulky (over 250).

### 3.7 AI Coach

![Numbered recommendations with evidence, the Kai chat panel and the commit message grade with suggested rewrites](screenshots/07-ai-coach.png)

**Recommendations.** Each tip has a title, an **evidence line in monospace** (for example "Commits inside the peak window: 88% across 48 commits"), the advice, and the score component it should improve.

**Kai chat.** Ask about your nights, messages, streaks, sessions, weekends or commit size. Kai answers only from the numbers the server computed for your current analysis.

**Commit message quality.** A grade from A to D against the Conventional Commits rubric, the clear / vague / uninformative split, and suggested rewrites. The badge in the top corner says whether **Gemini Flash** or the **rule-based** engine produced the text.

**Guard rail.** The language model may only choose a metric from a fixed list and word the advice. The evidence line is rebuilt on the server from the real value, so a tip can never cite a number that Layers 1 and 2 did not compute.

### 3.8 Reports

![Weekly report preview with download, copy and print buttons](screenshots/08-reports.png)

Switch between **weekly** (7 days) and **monthly** (30 days). The window ends at your latest commit. Export as **Markdown**, **JSON**, copy to the clipboard, or **print / save as PDF**. Reports use the rule-based advice so they are reproducible.

### 3.9 Architecture

![Interactive three-tier diagram, request flow, security posture and privacy boundary](screenshots/09-architecture.png)

An interactive map of the system. Click any block to see what it does, which files implement it, which endpoints it exposes and how it is protected. The flow strip walks through one request from sign-in to export, and the privacy boundary lists exactly what is stored and what is never touched.

### 3.10 Connect

![Connect page with three connection methods, repository picker and the privacy ledger](screenshots/10-connect.png)

Choose how GitKairos may read GitHub:

| Method | Best for | What it needs |
|---|---|---|
| **Public username** | Quick look at any public profile | Nothing |
| **GitHub sign-in** | Your own account | OAuth App credentials on the server. Scope `read:user` only |
| **Read-only token** | Private repositories | A fine-grained token with read-only access, or a classic token with no scopes. Tokens that can write are rejected |

Then pick a repository. The **privacy ledger** on the right lists what is read and what is never touched. If you are connected, a **Revoke** button removes access immediately. For GitHub sign-in the grant is also revoked at GitHub.

### 3.11 Settings

![Settings page with theme, accent colour, typography and motion controls](screenshots/11-settings.png)

| Setting | Options |
|---|---|
| Theme | Dark, Light, System (follows your device) |
| Accent colour | Cobalt, Emerald, Violet, Rose |
| Typography | **Editorial** (sans body with serif italic accent words) or **Clean** (one sans family everywhere) |
| Effects | **Full** (60 fps, sharpest), **Balanced** (about 30 fps, recommended), **Off** (no decorative motion, lowest CPU) |

Settings are saved in your browser only. If your device asks for reduced motion, effects are switched off automatically. The page also shows whether the server is online and whether the AI layer is Gemini or rule-based.

### 3.12 Light theme

![Home page in the light theme](screenshots/12-light-hero.png)

![Overview in the light theme](screenshots/13-light-overview.png)

### 3.13 Mobile

<figure style="display:flex;gap:16px;justify-content:center;margin:1.2em 0">
<img src="screenshots/14-mobile-hero.png" style="width:44%;border-radius:14px;border:1px solid #d0d5dd" alt="Mobile home page">
<img src="screenshots/15-mobile-menu.png" style="width:44%;border-radius:14px;border:1px solid #d0d5dd" alt="Mobile menu">
<figcaption>Phone layout: the navigation collapses into a menu, and the commit wall defaults to the list view.</figcaption>
</figure>

### 3.14 Shortcuts

| Keys | Action |
|---|---|
| Ctrl or Cmd + K | Search commits by SHA or message, or jump to a page |
| Esc | Close search and pinned commit cards |
| Tab, then Enter | Move across commit blocks and pin a card |

---

## 4. How the numbers are calculated

All times use **your browser's timezone**. GitHub returns commit times in UTC and does not keep the committer's original offset, so your own timezone is the best available proxy.

### 4.1 Habit score

`overall = 0.25 consistency + 0.20 message clarity + 0.20 session regularity + 0.20 diff sizing + 0.15 language breadth`

| Component | Weight | Formula (0 to 100) |
|---|---|---|
| Consistency | 25% | `activeDays / (activeDays + 3) x 80 + min(20, longestStreak x 3)` |
| Message clarity | 20% | `conventionalRatio x 80 + 20` |
| Session regularity | 20% | `100 - nightRatio x 55`, never below 35 |
| Diff sizing | 20% | `(atomic + 0.6 x moderate) / commitsWithStats x 100`, between 35 and 100. Neutral 50 when no diff stats exist |
| Language breadth | 15% | `45 + 11 x languages`, between 45 and 100 |

### 4.2 Measurements

| Measure | Definition |
|---|---|
| Late-night share | Commits between 22:00 and 03:59 |
| Weekend share | Commits on Saturday or Sunday |
| Peak window | The four consecutive hours with the most commits (wraps past midnight) |
| Session | A run of commits with gaps under 2 hours. Length is at least 15 minutes. The **median** session is reported |
| Burstiness | Goh-Barabasi index of the gaps between commits, `(sigma - mu) / (sigma + mu)`, mapped from [-1, 1] to [0, 1]. Near 0 is steady, near 1 is bursty |
| Conventional Commits | Message starts with `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore` or `revert`, an optional `(scope)`, then `:` and a description |
| Streak | Consecutive days with a commit. The **current** streak counts only if your last commit was today or yesterday |
| Commit size | Lines added plus deleted: atomic 50 or fewer, moderate 51 to 250, bulky over 250 |

### 4.3 Behaviour profile (K-Means)

The feature vector is `[late-night share, weekend share, burstiness, median session hours / 6]`. K-Means with **k = 4** (chosen with the elbow method) defines four archetypes:

| Archetype | Looks like |
|---|---|
| Steady Daily Pacer | Even commits, low burstiness, daytime sessions |
| Night Owl Sprinter | Many late-night commits in focused bursts |
| Weekend Warrior | Most work on Saturday and Sunday |
| Deadline Cruncher | Quiet stretches, then intense surges |

Your vector is matched to the nearest centroid. **Confidence** is `d2 / (d1 + d2)`, where `d1` and `d2` are the distances to the nearest and second-nearest centroid. 50% means a coin flip, 100% an exact hit.

### 4.4 Anomalies

On the weekly commit series (quiet weeks count as zero), with at least 4 weeks of data:

- **Crunch week:** z-score above +1.8
- **Quiet gap:** a zero week inside the history, or a z-score below -1.4. The first and last weeks are partial and never flagged

---

## 5. Architecture

```text
backend/
  server.js              Express app: security headers, CORS, rate limits, CSRF check, sessions
  routes/                PRESENTATION: thin REST endpoints
  services/              BUSINESS LOGIC: pure, testable
    analytics.js           Layer 1  deterministic metrics
    ml.js                  Layer 2  K-Means profile and z-score anomalies
    coach.js, gemini.js,
    recommendations.js     Layer 3  grading and advice, always validated
  db/cacheStore.js       DATA: metadata cache (memory plus atomic JSON file)
  lib/                   encrypted session store, input validation
  ml_service/            Python scikit-learn service (K-Means, elbow) and pytest
  tests/                 node:test suites
frontend/                Vite, React, TypeScript, Tailwind v4, Chart.js, React Bits
docs/                    this guide and the synopsis compliance check
```

**One analysis, end to end:** sign in (or pick a public user) → fetch commit metadata → cache → Layer 1 analytics → Layer 2 profile → Layer 3 advice → dashboard → export. The server runs all three layers in one call (`POST /api/analyze`), so the AI only ever sees numbers the server computed itself.

**Caching.** Commit metadata is kept for 10 minutes. Stale data is served if GitHub is unreachable. A refresh asks GitHub only for commits newer than the newest one cached.

**GitHub limits.** The server reads GitHub's rate-limit headers and stops early with a clear message instead of failing. Up to 300 commits from the last 12 months are loaded. Diff stats cost one API call per commit, so only the newest 40 get them (10 without a server token). The dashboard shows the coverage percentage.

---

## 6. API reference

All state-changing requests must send `X-Requested-With: gitkairos` and `Content-Type: application/json`.

| Method and path | Purpose |
|---|---|
| `GET /api/health` | Server status, version and AI mode |
| `GET /api/auth/github` | Start GitHub sign-in (scope `read:user`) |
| `GET /api/auth/callback` | OAuth return URL (verifies `state`) |
| `POST /api/auth/token` | Connect a read-only token |
| `GET /api/auth/status` | Connection status (never returns a token) |
| `POST /api/auth/revoke` | Forget the token and revoke the OAuth grant |
| `GET /api/github/user/:username` | Profile and repository list |
| `GET /api/github/repos/:owner/:repo/commits` | Commit metadata. Query: `months` (1 to 12), `max` (20 to 500), `refresh=true` |
| `POST /api/analyze` | Runs Layers 1 to 3 on `{ commits, tzOffsetHours }` |
| `POST /api/analytics/process` | Layer 1 only |
| `POST /api/ml/cluster` | Layer 2 for this session's analytics |
| `POST /api/gemini/rubric` | Grade commit messages |
| `POST /api/gemini/recommendations` | Advice from this session's metrics |
| `POST /api/gemini/chat` | Ask Kai a question |
| `POST /api/reports/export` | Weekly or monthly report as Markdown and JSON |

---

## 7. Security and privacy

| Area | What is done |
|---|---|
| Sessions | Random 256-bit id in an `HttpOnly`, `SameSite=Lax`, `Secure` cookie. Rotated at login. Expires after 2 hours idle or 12 hours total |
| GitHub tokens | Server memory only, AES-256-GCM encrypted, never sent to the browser, revocable |
| OAuth | `state` is bound to the session and verified. Scope is `read:user` only |
| Pasted tokens | Format checked, verified with GitHub and **rejected if they carry write scopes** |
| CSRF | Same-origin check and a required custom header on every POST |
| Headers | Helmet with a strict Content Security Policy, HSTS, no-sniff, no `X-Powered-By` |
| Abuse limits | Rate limits per route group, 1 MB request limit, time-outs on every outbound call |
| Input | Usernames, repository names, tokens and commit payloads are validated. Unknown fields are dropped. URLs are allow-listed |
| Gemini | Key only from the server environment, sent in a header, never accepted from a request. Commit text is treated as untrusted. Output is validated. A rule-based fallback always exists |
| Privacy | Only SHA, author, time, message, counts and file extensions are kept. Private-repository data never touches disk |
| Errors | Generic messages to the browser. No stack traces, no upstream error bodies |

---

## 8. Configuration

Set these in `backend/.env`. All are optional except `SESSION_SECRET` in production.

| Variable | Purpose |
|---|---|
| `PORT` | Server port (default 5000) |
| `NODE_ENV` | `production` turns on secure cookies |
| `SESSION_SECRET` | Long random string that encrypts tokens in memory |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_CALLBACK_URL` | GitHub OAuth App for the sign-in method |
| `GITHUB_TOKEN` | Server token for public data only. Raises GitHub's limit from 60 to 5,000 requests per hour. Use a token with no scopes |
| `GEMINI_API_KEY` | Enables Gemini wording and grading |
| `GEMINI_MODEL` | Model name. Default `gemini-flash-latest` |
| `PYTHON_BIN` | Python binary for the K-Means service |
| `TRUST_PROXY` | Number of proxy hops when deployed behind one |
| `ALLOWED_ORIGINS` | Extra browser origins allowed to call the API |

Generate a secret with: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

---

## 9. Testing

| Suite | Count | Covers |
|---|---|---|
| `tests/analytics_ml.test.js` | 8 | Heatmap, streaks, timezone independence, weekly gaps, sessions, burstiness, K-Means, z-scores, Python service |
| `tests/security.test.js` | 12 | Headers, cookies, session isolation, CSRF, input validation, token encryption, sanitising, full pipeline, AI output validation |
| `tests/github.test.js` | 4 | Metadata-only ingestion, cache, incremental refresh, 404 and rate-limit handling (fake GitHub server) |
| `ml_service/test_cluster.py` | 3 | Elbow curve, archetype order, centroids (pytest) |

Not verified in the development environment: live GitHub sign-in (needs your OAuth credentials), a live Gemini call (needs your key) and live GitHub requests. The validation and fallback paths for all three are tested.

---

## 10. Limitations and known gaps

- **MongoDB.** The synopsis names MongoDB. A JSON-file cache is used behind a four-method interface, which is the swap-in point for a MongoDB adapter.
- **K-Means reference set.** The four archetypes come from a small synthetic reference set (12 points). The profile is a useful label, not a scientific classification.
- **Diff stats coverage.** Only the newest commits get line counts, because GitHub charges one request per commit.
- **Timezone.** Hour-of-day analysis uses your browser's timezone, not the timezone each commit was made in.
- **Jest.** The synopsis names Jest. Node's built-in test runner is used instead, with Pytest for Python.
- **Commit time is not coding time.** Habits are inferred from when commits happen, which is only a proxy for when work happens.

See `docs/SYNOPSIS_COMPLIANCE.md` for the full feature-by-feature check against the synopsis.

---

## 11. Troubleshooting

| Problem | Fix |
|---|---|
| "Cannot reach the GitKairos server" | Start it with `npm start` in `backend/`, and run `npm run build` in `frontend/` first |
| GitHub says the rate limit is reached | Wait for the reset time shown, or set `GITHUB_TOKEN` (no scopes needed) |
| GitHub sign-in is greyed out | Add `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` to `backend/.env` |
| Token rejected: "can write to your account" | Create a fine-grained token with read-only permissions, or a classic token with no scopes |
| AI Coach says "Rule-based" | No `GEMINI_API_KEY` is set, or Gemini was unreachable. Rules are used, so tips still work |
| Page feels slow | Settings, then Effects, then **Balanced** or **Off** |
| Sessions reset after a restart | Set a fixed `SESSION_SECRET` |

---

## 12. Tech stack and credits

**Frontend:** Vite, React 19, TypeScript, Tailwind CSS v4, Framer Motion, GSAP, Lenis (smooth scroll), Chart.js, Lucide icons.
**Backend:** Node.js, Express, Helmet, express-rate-limit.
**ML:** Python, scikit-learn (K-Means).
**AI:** Gemini Flash.

Animated components are from [React Bits](https://reactbits.dev) by David Haz (MIT with Commons Clause): SplitText, BlurText, ShinyText, CountUp, Magnet, LightRays, GlassSurface, ScrollVelocity and AnimatedContent. Fonts are Geist, Geist Mono and Instrument Serif, bundled locally.
