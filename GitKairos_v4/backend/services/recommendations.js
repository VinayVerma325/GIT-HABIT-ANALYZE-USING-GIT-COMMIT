/**
 * Layer 3 support: recommendations and commit-message grading (Business Logic Layer).
 *
 * Guard rail: the language model only picks WHICH computed metric to talk about and
 * words the advice. The evidence text is always built here from the real numbers,
 * so a recommendation can never cite a figure that Layers 1 and 2 did not compute.
 */
const { cleanText } = require('../lib/validate');
const { isConventional } = require('./analytics');

const METRICS = {
  nightRatio: { label: 'Late-night commits (22:00-04:00)', unit: '%', component: 'Session Regularity', read: (a) => a.nightRatio },
  weekendRatio: { label: 'Weekend commits', unit: '%', component: 'Consistency', read: (a) => a.weekendRatio },
  conventionalRatio: { label: 'Conventional Commits compliance', unit: '%', component: 'Message Clarity', read: (a) => a.conventionalRatio },
  bulkyShare: { label: 'Commits changing more than 250 lines', unit: '%', component: 'Diff Sizing', read: (a) => a.bulkyShare },
  peakWindowPct: { label: 'Commits inside the peak window', unit: '%', component: 'Session Regularity', read: (a) => a.peakWindowPct },
  longestStreak: { label: 'Longest daily streak', unit: ' days', component: 'Consistency', read: (a) => a.longestStreak },
  sessionHours: { label: 'Median session length', unit: ' h', component: 'Session Regularity', read: (a) => a.sessionHours },
  burstiness: { label: 'Burstiness index (0 steady, 1 bursty)', unit: '', component: 'Consistency', read: (a) => a.burstiness },
};
const METRIC_KEYS = Object.keys(METRICS);

function makeRecommendation(metric, analytics, title, action) {
  const def = METRICS[metric];
  const value = def.read(analytics);
  return {
    title: cleanText(title, 80),
    metric,
    value,
    evidence: `${def.label}: ${value}${def.unit} across ${analytics.totalCommits} commits`,
    action: cleanText(action, 260),
    component: def.component,
  };
}

/** Rule-based recommendations: reproducible, used when no Gemini key is set or the model output fails validation. */
function buildLocalRecommendations(analytics) {
  const picks = [];
  const add = (cond, metric, title, action) => cond && picks.length < 3 && picks.push(makeRecommendation(metric, analytics, title, action));

  add(analytics.nightRatio >= 30, 'nightRatio', 'Move one night session earlier',
    `Peak window is ${analytics.peakWindow}. Cap late sessions at four commits and shift one block into the morning.`);
  add(analytics.conventionalRatio < 60, 'conventionalRatio', 'Adopt Conventional Commits',
    'Start the next five commit messages with feat(scope):, fix(scope): or docs: so each one explains itself.');
  add(analytics.bulkyShare >= 20, 'bulkyShare', 'Split large commits',
    'Break changes above 250 lines into smaller commits that each do one thing. Reviews and reverts get easier.');
  add(analytics.weekendRatio >= 50, 'weekendRatio', 'Spread work across the week',
    'Most commits land on weekends. Try one short weekday session to keep the streak alive.');
  add(analytics.longestStreak < 4, 'longestStreak', 'Build a short daily habit',
    'A small commit each day beats one large weekend push. Aim for a four-day streak first.');
  add(analytics.burstiness >= 0.7, 'burstiness', 'Smooth out the bursts',
    'Commits arrive in tight clusters. Commit when a unit of work is done instead of saving it all for the end of a session.');
  add(analytics.conventionalRatio < 100, 'conventionalRatio', 'Close the last gap in message style',
    'Most messages already follow the convention. Fix the remaining ones before they set a habit: type(scope): short imperative summary.');
  add(true, 'peakWindowPct', 'Protect your peak window',
    `${analytics.peakWindowPct}% of commits fall in ${analytics.peakWindow}. Schedule your hardest task there.`);
  add(true, 'sessionHours', 'Keep sessions focused', 'Work in sessions you can finish and commit before taking a break.');
  return picks;
}

/** Accepts only well-formed model output; every metric key must exist and evidence is rebuilt from real values. */
function validateLlmRecommendations(raw, analytics) {
  if (!Array.isArray(raw)) throw new Error('recommendations: not an array');
  const out = [];
  raw.slice(0, 5).forEach((r) => {
    if (!r || !METRIC_KEYS.includes(r.metric)) return;
    const title = cleanText(r.title, 80);
    const action = cleanText(r.action, 260);
    if (title && action) out.push(makeRecommendation(r.metric, analytics, title, action));
  });
  if (!out.length) throw new Error('recommendations: none valid');
  return out;
}

/* ---------------- commit message grading ---------------- */

const GENERIC_RE = /^(wip|fix|fixed|update|updated|test|tests|changes|change|done|stuff|misc|final|commit|\.+)$/i;
const TYPE_GUESS = [
  [/^(add|implement|create|build|introduce)/i, 'feat'],
  [/^(fix|resolve|patch|correct)/i, 'fix'],
  [/(readme|doc|comment)/i, 'docs'],
  [/test/i, 'test'],
  [/(refactor|clean|rename|move)/i, 'refactor'],
  [/(style|css|ui|layout|theme)/i, 'style'],
];

function classifyMessage(raw) {
  const line = (raw || '').trim().split('\n')[0].trim();
  if (isConventional(line) && line.length >= 16) return 'clear';
  if (line.length < 12 || GENERIC_RE.test(line)) return 'uninformative';
  return 'vague';
}

function buildLocalRubric(messages) {
  const counts = { clear: 0, vague: 0, uninformative: 0 };
  const rewrites = [];
  messages.forEach((raw) => {
    const line = (raw || '').trim().split('\n')[0].trim().slice(0, 120);
    const kind = classifyMessage(line);
    counts[kind]++;
    if (kind === 'clear' || rewrites.length >= 4) return;
    if (kind === 'uninformative') {
      rewrites.push({ before: line || '(empty)', after: 'type(scope): what changed and why', reason: 'This message says nothing. Name the type, the area and the outcome.' });
    } else {
      const type = (TYPE_GUESS.find(([re]) => re.test(line)) || [null, 'chore'])[1];
      rewrites.push({ before: line, after: `${type}: ${line.charAt(0).toLowerCase()}${line.slice(1)}`, reason: 'Adds a Conventional Commits type so the history can be scanned and changelogs generated.' });
    }
  });
  const total = Math.max(1, messages.length);
  const pct = (n) => Math.round((n / total) * 100);
  const clear = pct(counts.clear);
  const vague = pct(counts.vague);
  return {
    source: 'local-rubric',
    grade: clear >= 75 ? 'A' : clear >= 55 ? 'B' : clear >= 35 ? 'C' : 'D',
    score: clear,
    breakdown: { clear, vague, uninformative: Math.max(0, 100 - clear - vague) },
    rewrites,
  };
}

/** Validates Gemini's rubric JSON. Rewrites must refer to a message that was really sent. */
function validateLlmRubric(raw, messages) {
  if (!raw || typeof raw !== 'object') throw new Error('rubric: not an object');
  const grade = String(raw.grade || '').toUpperCase();
  if (!['A', 'B', 'C', 'D'].includes(grade)) throw new Error('rubric: bad grade');
  const b = raw.breakdown || {};
  const nums = ['clear', 'vague', 'uninformative'].map((k) => Number(b[k]));
  if (nums.some((n) => !Number.isFinite(n) || n < 0 || n > 100)) throw new Error('rubric: bad breakdown');
  const sum = nums.reduce((a, c) => a + c, 0) || 1;
  const [clear, vague] = nums.map((n) => Math.round((n / sum) * 100));
  const known = new Set(messages.map((m) => (m || '').trim().split('\n')[0].trim().slice(0, 120)));
  const rewrites = (Array.isArray(raw.rewrites) ? raw.rewrites : [])
    .filter((r) => r && known.has(cleanText(r.before, 120)))
    .slice(0, 4)
    .map((r) => ({ before: cleanText(r.before, 120), after: cleanText(r.after, 140), reason: cleanText(r.reason, 200) }))
    .filter((r) => r.after);
  return { grade, score: clear, breakdown: { clear, vague, uninformative: Math.max(0, 100 - clear - vague) }, rewrites };
}

module.exports = { METRICS, METRIC_KEYS, buildLocalRecommendations, validateLlmRecommendations, buildLocalRubric, validateLlmRubric, classifyMessage };
