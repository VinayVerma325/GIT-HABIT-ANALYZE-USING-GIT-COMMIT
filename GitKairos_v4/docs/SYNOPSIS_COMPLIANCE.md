# Synopsis compliance check

Status: **Done** = matches the synopsis, **Changed** = deliberate deviation with a reason, **Gap** = not implemented.

| Synopsis requirement | Status | Notes |
|---|---|---|
| Sign in with GitHub OAuth 2.0, read-only scope | Done | Scope is now `read:user`. The old `public_repo` scope can write, so it contradicted the synopsis |
| Token held server-side, never exposed to the browser | Done | Before, the browser could send `x-github-token` and a Gemini key. Both removed. Tokens are AES-256-GCM encrypted in memory |
| Access revocable at any time | Done | `POST /api/auth/revoke`; for OAuth the grant is revoked at GitHub as well |
| Private and organisation repos excluded unless explicitly granted | Done | Only reachable through the read-only token path, kept in memory, never written to disk |
| Paginated fetch: SHA, author, timestamp, message, files changed, additions, deletions | Done | Up to 300 commits from the last 12 months. Per-commit diff stats cost one API call each, so only the newest 40 (10 without a server token) get them; the UI shows the coverage percentage |
| Source code never read or stored | Done | Only extensions and counts are kept; file names and patches are dropped. Covered by a test |
| Incremental refresh | Done | Refresh asks GitHub only for commits newer than the newest cached one (`since`) |
| Respect 5,000 requests per hour | Done | Reads `x-ratelimit-*` headers and stops early with a 429 and the reset time |
| Hour and weekday histograms, streaks, commit size, language mix | Done | Fixed: timezone bug (results depended on the server timezone), current streak ignored today, quiet weeks were missing so gaps could never be detected |
| Coding score out of 100 with component weights | Done | Weights 25/20/20/20/15 shown in the UI and reports |
| K-Means, k chosen by the elbow method | Done, with a caveat | The Python service was never called before. It now trains the centroids and the elbow curve and Node uses them. The reference set is **12 synthetic points**: say so in the viva |
| Z-score crunch and gap flags | Done | Weekly series now includes zero weeks |
| Gemini Flash grades messages, output as structured JSON, validated | Done | The old model name `gemini-1.5-flash` is retired, so the AI layer silently never ran. Now configurable, default `gemini-flash-latest` |
| Recommendations traceable to the metric that produced them | Done | Each one carries a metric key and an evidence line rebuilt from the real value. The invented "+8 pts" impact claims were removed |
| LLM never invents a metric | Done | Chat and advice use only metrics the server computed for that session |
| Dashboard: score, heatmap, peak window, profile, language mix, message grade with rewrites | Done | Rewrites are validated against messages that were really sent |
| Weekly and monthly reports, exportable | Done | Weekly and monthly used to be identical apart from the title. Now each has its own window. Markdown, JSON, print to PDF |
| Dashboard loads from cache without refetching | Done | 10 minute cache, stale data served if GitHub is unreachable |
| No sensitive data in plain text | Done | See README security table |
| Report habits, never a productivity ranking | Done | Stated on the dashboard and in every report |
| MongoDB cache | **Gap** | A JSON-file cache is used, behind the same four-method interface (`get`, `set`, `delete`, `stats`). A Mongo adapter is the swap-in point. Needs a running MongoDB to test |
| Jest tests | Changed | Node's built-in `node:test` (24 tests) needs no dependency. Pytest is used for the Python service as in the synopsis |
| VS Code, JavaScript and Python, React + Chart.js, Node + Express | Done | Plus TypeScript and Tailwind on the frontend |
| Timezone integrity limitation | Done | GitHub returns UTC, so the viewer's timezone is used for hour-of-day analysis |

## Not verified in this environment

- Live GitHub OAuth sign-in (needs your OAuth App credentials).
- A live Gemini call (needs your API key). The validation and fallback paths are tested.
- Live GitHub requests (the sandbox hit GitHub's anonymous rate limit). Ingestion is tested against a fake GitHub server.
