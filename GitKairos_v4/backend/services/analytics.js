/**
 * Layer 1: deterministic habit analytics (Business Logic Layer).
 * Pure functions, no I/O. Same commits in -> same numbers out.
 *
 * Time handling: every date is shifted by the viewer's UTC offset once, then read
 * with getUTC* methods. The result never depends on the server's own timezone.
 */
const EXTENSION_TO_LANGUAGE = {
  '.js': 'JavaScript', '.jsx': 'React JSX', '.ts': 'TypeScript', '.tsx': 'React TSX',
  '.py': 'Python', '.java': 'Java', '.c': 'C', '.cpp': 'C++', '.cs': 'C#', '.go': 'Go',
  '.rs': 'Rust', '.php': 'PHP', '.rb': 'Ruby', '.kt': 'Kotlin', '.swift': 'Swift',
  '.sql': 'SQL', '.css': 'CSS', '.scss': 'SCSS', '.html': 'HTML', '.json': 'JSON', '.md': 'Markdown',
};
// Languages only: docs/config files are shown but never counted as "language breadth"
const NON_LANGUAGE = new Set(['.json', '.md', '.txt', '.yml', '.yaml', '.lock', '.svg', '.png', 'other']);

const CONVENTIONAL_TYPES = ['feat', 'fix', 'docs', 'style', 'refactor', 'perf', 'test', 'build', 'ci', 'chore', 'revert'];
const CONVENTIONAL_RE = new RegExp(`^(${CONVENTIONAL_TYPES.join('|')})(\\([a-z0-9-_./]+\\))?!?:\\s+\\S`, 'i');

const DAY_MS = 86400000;
const SESSION_GAP_MS = 2 * 3600000;
const isConventional = (message) => CONVENTIONAL_RE.test((message || '').trim().split('\n')[0].trim());

const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => d.toISOString().slice(0, 10);

function median(values) {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Goh-Barabasi burstiness of inter-commit gaps, mapped from [-1, 1] to [0, 1]. */
function burstinessIndex(timestamps) {
  if (timestamps.length < 3) return 0.5;
  const gaps = [];
  for (let i = 1; i < timestamps.length; i++) gaps.push((timestamps[i] - timestamps[i - 1]) / 3600000);
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  const sd = Math.sqrt(gaps.reduce((a, g) => a + (g - mean) ** 2, 0) / gaps.length);
  if (mean + sd === 0) return 0.5;
  return Number((((sd - mean) / (sd + mean) + 1) / 2).toFixed(2));
}

/** Median length (hours) of working sessions: commits less than 2h apart belong to one session. */
function medianSessionHours(timestamps) {
  if (!timestamps.length) return 0;
  const lengths = [];
  let start = timestamps[0];
  let prev = timestamps[0];
  for (let i = 1; i <= timestamps.length; i++) {
    const t = timestamps[i];
    if (t === undefined || t - prev > SESSION_GAP_MS) {
      lengths.push(Math.max(prev - start, 15 * 60000) / 3600000);
      start = t;
    }
    prev = t;
  }
  return Number(median(lengths).toFixed(2));
}

/** Longest run of consecutive days, and the run that is still alive (ends today or yesterday). */
function streaks(sortedDayKeys, todayKey) {
  let longest = 0;
  let run = 0;
  let prev = null;
  sortedDayKeys.forEach((key) => {
    const cur = Date.parse(`${key}T00:00:00Z`);
    run = prev !== null && Math.round((cur - prev) / DAY_MS) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = cur;
  });
  const last = sortedDayKeys[sortedDayKeys.length - 1];
  const gapToToday = last ? Math.round((Date.parse(`${todayKey}T00:00:00Z`) - Date.parse(`${last}T00:00:00Z`)) / DAY_MS) : Infinity;
  return { longest, current: gapToToday <= 1 ? run : 0 };
}

function processCommitAnalytics(commits, tzOffsetHours = 0, now = new Date()) {
  if (!Array.isArray(commits) || commits.length === 0) return null;

  const shift = tzOffsetHours * 3600000;
  const heatmap = Array.from({ length: 7 }, () => new Array(24).fill(0));
  const hourTotals = new Array(24).fill(0);
  const dayTotals = new Array(7).fill(0);
  const dateMap = new Map();
  const weekMap = new Map();
  const langCounts = new Map();
  const timestamps = [];
  const sizeBuckets = { atomic: 0, moderate: 0, bulky: 0 };
  let night = 0;
  let weekend = 0;
  let conventional = 0;
  let withStats = 0;

  commits.forEach((c) => {
    const ms = new Date(c.author.date).getTime();
    timestamps.push(ms);
    const local = new Date(ms + shift);
    const jsDay = local.getUTCDay();
    const day = jsDay === 0 ? 6 : jsDay - 1; // Monday = 0
    const hour = local.getUTCHours();

    heatmap[day][hour]++;
    hourTotals[hour]++;
    dayTotals[day]++;
    if (hour >= 22 || hour < 4) night++;
    if (day >= 5) weekend++;

    dateMap.set(dayKey(local), (dateMap.get(dayKey(local)) || 0) + 1);
    const weekStart = new Date(local.getTime() - day * DAY_MS);
    weekMap.set(dayKey(weekStart), (weekMap.get(dayKey(weekStart)) || 0) + 1);

    if (isConventional(c.message)) conventional++;

    if (c.stats) {
      withStats++;
      const lines = c.stats.additions + c.stats.deletions;
      if (lines <= 50) sizeBuckets.atomic++;
      else if (lines <= 250) sizeBuckets.moderate++;
      else sizeBuckets.bulky++;
      (c.stats.extensions || []).forEach((ext) => {
        if (NON_LANGUAGE.has(ext)) return;
        const lang = EXTENSION_TO_LANGUAGE[ext] || ext.slice(1).toUpperCase();
        langCounts.set(lang, (langCounts.get(lang) || 0) + 1);
      });
    }
  });
  timestamps.sort((a, b) => a - b);

  // Peak 4-hour window (wraps around midnight)
  let bestStart = 0;
  let bestSum = 0;
  for (let h = 0; h < 24; h++) {
    let sum = 0;
    for (let o = 0; o < 4; o++) sum += hourTotals[(h + o) % 24];
    if (sum > bestSum) { bestSum = sum; bestStart = h; }
  }

  const sortedDays = [...dateMap.keys()].sort();
  const { longest, current } = streaks(sortedDays, dayKey(new Date(now.getTime() + shift)));

  // Weekly series with quiet weeks filled in as zeros, so gaps can actually be detected
  const weekKeys = [...weekMap.keys()].sort();
  const weekly = [];
  const weekStarts = [];
  if (weekKeys.length) {
    for (let t = Date.parse(`${weekKeys[0]}T00:00:00Z`); t <= Date.parse(`${weekKeys[weekKeys.length - 1]}T00:00:00Z`); t += 7 * DAY_MS) {
      const key = dayKey(new Date(t));
      weekStarts.push(key);
      weekly.push(weekMap.get(key) || 0);
    }
  }

  const langTotal = [...langCounts.values()].reduce((a, b) => a + b, 0);
  const languageMix = [...langCounts.entries()]
    .map(([language, count]) => ({ language, count, percentage: langTotal ? Math.round((count / langTotal) * 100) : 0 }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const total = commits.length;
  const nightRatio = night / total;
  const conventionalRatio = conventional / total;

  // Component scores (0-100). Weights below are the ones printed in the synopsis.
  const consistency = Math.min(100, Math.round((sortedDays.length / (sortedDays.length + 3)) * 80 + Math.min(20, longest * 3)));
  const messageClarity = Math.min(100, Math.round(conventionalRatio * 80 + 20));
  const sessionRegularity = Math.max(35, Math.min(100, Math.round(100 - nightRatio * 55)));
  const diffSizing = withStats
    ? Math.max(35, Math.min(100, Math.round(((sizeBuckets.atomic + sizeBuckets.moderate * 0.6) / withStats) * 100)))
    : 50; // neutral when no diff stats were fetched; UI shows statsCoverage
  const languageBreadth = Math.min(100, Math.max(45, 45 + languageMix.length * 11));
  const overall = Math.round(consistency * 0.25 + messageClarity * 0.2 + sessionRegularity * 0.2 + diffSizing * 0.2 + languageBreadth * 0.15);

  return {
    totalCommits: total,
    activeDays: sortedDays.length,
    currentStreak: current,
    longestStreak: longest,
    heatmap,
    hourTotals,
    dayTotals,
    peakWindow: `${pad(bestStart)}:00 - ${pad((bestStart + 4) % 24)}:00`,
    peakWindowPct: Math.round((bestSum / total) * 100),
    nightRatio: Math.round(nightRatio * 100),
    weekendRatio: Math.round((weekend / total) * 100),
    conventionalRatio: Math.round(conventionalRatio * 100),
    burstiness: burstinessIndex(timestamps),
    sessionHours: medianSessionHours(timestamps),
    statsCoverage: Math.round((withStats / total) * 100),
    bulkyShare: withStats ? Math.round((sizeBuckets.bulky / withStats) * 100) : 0,
    sizeBuckets,
    languageMix,
    weeklyCounts: weekly,
    weekStarts,
    firstCommit: new Date(timestamps[0]).toISOString(),
    lastCommit: new Date(timestamps[timestamps.length - 1]).toISOString(),
    scores: { overall, consistency, messageClarity, sessionRegularity, diffSizing, languageBreadth },
  };
}

module.exports = { processCommitAnalytics, isConventional, CONVENTIONAL_TYPES };
