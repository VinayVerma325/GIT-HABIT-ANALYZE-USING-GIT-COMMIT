/**
 * Layer 2: K-Means behaviour profile + z-score anomaly flags (Business Logic Layer).
 *
 * Centroids come from the Python scikit-learn service (ml_service/predict.py) which is run
 * once and cached. If Python or scikit-learn is missing, identical built-in centroids are used.
 * Feature vector: [night ratio, weekend ratio, burstiness, median session hours / 6]
 */
const { execFile } = require('child_process');
const path = require('path');

const ARCHETYPES = [
  { id: 'C-01', name: 'Steady Daily Pacer', description: 'Evenly spread commits with low burstiness and mostly daytime sessions.' },
  { id: 'C-02', name: 'Night Owl Sprinter', description: 'A large share of commits land late at night (22:00-04:00) in focused bursts.' },
  { id: 'C-03', name: 'Weekend Warrior', description: 'Most of the work happens on Saturday and Sunday sessions.' },
  { id: 'C-04', name: 'Deadline Cruncher', description: 'Quiet stretches followed by intense, high-variance commit surges.' },
];
const FALLBACK_CENTROIDS = [
  [0.123, 0.147, 0.25, 0.406], [0.493, 0.21, 0.717, 0.711], [0.177, 0.65, 0.51, 0.539], [0.377, 0.31, 0.89, 0.906],
];
const FALLBACK_ELBOW = null;

let referencePromise = null;

/** Runs the Python service once (no shell, fixed arguments, 8s timeout). */
function loadReference() {
  if (!referencePromise) {
    referencePromise = new Promise((resolve) => {
      const script = path.join(__dirname, '..', 'ml_service', 'predict.py');
      execFile(process.env.PYTHON_BIN || 'python3', [script], { timeout: 8000, shell: false }, (err, stdout) => {
        try {
          if (err) throw err;
          const data = JSON.parse(stdout);
          if (Array.isArray(data.centroids) && data.centroids.length === 4) {
            return resolve({ centroids: data.centroids, elbowSse: data.elbowSse, source: 'python-sklearn' });
          }
          throw new Error('bad payload');
        } catch {
          resolve({ centroids: FALLBACK_CENTROIDS, elbowSse: FALLBACK_ELBOW, source: 'node-fallback' });
        }
      });
    });
  }
  return referencePromise;
}

const distance = (a, b) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0));

function buildFeatureVector(analytics) {
  return [
    analytics.nightRatio / 100,
    analytics.weekendRatio / 100,
    analytics.burstiness,
    Math.min(1, analytics.sessionHours / 6),
  ];
}

function classifyProfile(vector, centroids = FALLBACK_CENTROIDS) {
  const ranked = centroids.map((c, i) => ({ i, d: distance(vector, c) })).sort((a, b) => a.d - b.d);
  const [best, second] = ranked;
  // Confidence = how much closer the best centroid is than the runner-up (50% = coin flip, 100% = exact hit)
  const confidence = best.d + second.d === 0 ? 100 : Math.round((second.d / (best.d + second.d)) * 100);
  return {
    archetype: ARCHETYPES[best.i].name,
    profileId: ARCHETYPES[best.i].id,
    description: ARCHETYPES[best.i].description,
    confidence,
    distance: Number(best.d.toFixed(3)),
  };
}

/** Z-score flags on the weekly series. Needs at least 4 weeks to mean anything. */
function detectAnomalies(weeklyCounts, weekStarts = []) {
  if (!Array.isArray(weeklyCounts) || weeklyCounts.length < 4) return [];
  const n = weeklyCounts.length;
  const mean = weeklyCounts.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(weeklyCounts.reduce((a, v) => a + (v - mean) ** 2, 0) / n) || 1;
  const flags = [];
  weeklyCounts.forEach((count, i) => {
    const z = (count - mean) / sd;
    const week = weekStarts[i] || `week ${i + 1}`;
    const base = { week: i + 1, weekStart: week, count, zScore: Number(z.toFixed(2)) };
    if (z > 1.8) flags.push({ ...base, type: 'crunch', message: `${count} commits in the week of ${week} (z = +${z.toFixed(2)}, average ${mean.toFixed(1)})` });
    // A zero week inside the span is a gap; the first and last week are partial, so skip them
    else if (count === 0 && i > 0 && i < n - 1) flags.push({ ...base, type: 'gap', message: `No commits in the week of ${week} (z = ${z.toFixed(2)})` });
    else if (z < -1.4 && i > 0 && i < n - 1) flags.push({ ...base, type: 'gap', message: `Only ${count} commit${count === 1 ? '' : 's'} in the week of ${week} (z = ${z.toFixed(2)})` });
  });
  return flags;
}

async function buildMlResult(analytics) {
  const ref = await loadReference();
  const featureVector = buildFeatureVector(analytics);
  return {
    featureVector,
    profile: { ...classifyProfile(featureVector, ref.centroids), elbowK: 4 },
    anomalies: detectAnomalies(analytics.weeklyCounts, analytics.weekStarts),
    elbowSse: ref.elbowSse,
    source: ref.source,
  };
}

module.exports = { buildMlResult, classifyProfile, detectAnomalies, buildFeatureVector, loadReference, FALLBACK_CENTROIDS };
