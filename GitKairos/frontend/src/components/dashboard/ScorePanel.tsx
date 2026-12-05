import { motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { AnalyticsResult, MlResult } from '../../types/gitkairos';
import CountUp from '../reactbits/CountUp';

const RADIUS = 58;
const CIRC = 2 * Math.PI * RADIUS;

const WEIGHTS = [
  { key: 'consistency', label: 'Consistency', weight: 25 },
  { key: 'messageClarity', label: 'Message clarity', weight: 20 },
  { key: 'sessionRegularity', label: 'Session regularity', weight: 20 },
  { key: 'diffSizing', label: 'Diff sizing', weight: 20 },
  { key: 'languageBreadth', label: 'Language breadth', weight: 15 },
] as const;

export function ScorePanel({ analytics: a, ml }: { analytics: AnalyticsResult; ml: MlResult }) {
  const features = [
    { label: 'Late-night share', value: ml.featureVector[0], text: `${a.nightRatio}%` },
    { label: 'Weekend share', value: ml.featureVector[1], text: `${a.weekendRatio}%` },
    { label: 'Burstiness', value: ml.featureVector[2], text: a.burstiness.toFixed(2) },
    { label: 'Session length', value: ml.featureVector[3], text: `${a.sessionHours} h` },
  ];

  return (
    <div className="card p-5 sm:p-6 space-y-8 h-full">
      <div className="flex items-center gap-5">
        <div className="relative w-[132px] h-[132px] shrink-0" role="img" aria-label={`Habit score ${a.scores.overall} out of 100`}>
          <svg viewBox="0 0 132 132" className="w-full h-full -rotate-90">
            <circle cx="66" cy="66" r={RADIUS} fill="none" stroke="var(--raised)" strokeWidth="10" />
            <motion.circle
              key={a.scores.overall}
              cx="66" cy="66" r={RADIUS} fill="none" stroke="var(--accent)" strokeWidth="10" strokeLinecap="round"
              strokeDasharray={CIRC}
              initial={{ strokeDashoffset: CIRC }}
              animate={{ strokeDashoffset: CIRC * (1 - a.scores.overall / 100) }}
              transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="num text-4xl font-semibold text-fg"><CountUp to={a.scores.overall} duration={1.1} /></span>
            <span className="text-xs text-faint">of 100</span>
          </div>
        </div>
        <div>
          <p className="eyebrow">Habit score</p>
          <p className="mt-1 text-sm text-muted leading-relaxed">A weighted blend of five measurable habits. It describes behaviour, it is not a productivity ranking.</p>
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-fg mb-4">Score breakdown</h3>
        <ul className="space-y-4">
          {WEIGHTS.map((w, i) => {
            const value = a.scores[w.key];
            return (
              <li key={w.key}>
                <div className="flex justify-between text-sm mb-1.5">
                  <span className="text-muted">{w.label} <span className="num text-faint text-xs">{w.weight}%</span></span>
                  <span className="num text-fg">{value}</span>
                </div>
                <div className="h-1.5 rounded-full bg-raised overflow-hidden">
                  <motion.div className="h-full rounded-full bg-accent" initial={{ width: 0 }} animate={{ width: `${value}%` }} transition={{ duration: 0.8, delay: 0.1 + i * 0.07 }} />
                </div>
              </li>
            );
          })}
        </ul>
        {a.statsCoverage < 100 && (
          <p className="mt-4 flex gap-2 text-xs text-faint"><Info className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />Diff sizing uses the {a.statsCoverage}% of commits that have diff stats. GitHub limits how many we can fetch.</p>
        )}
      </div>

      <div className="pt-6 border-t border-line">
        <p className="eyebrow">Behaviour profile · K-Means</p>
        <p className="mt-2 text-xl font-semibold text-fg">{ml.profile.archetype}</p>
        <p className="mt-1 text-sm text-muted">{ml.profile.description}</p>
        <p className="mt-2 text-xs text-faint">
          <span className="num">{ml.profile.confidence}%</span> confidence, k = {ml.profile.elbowK} chosen by the elbow method ({ml.source === 'python-sklearn' ? 'scikit-learn' : 'built-in centroids'}).
        </p>
        <ul className="mt-4 space-y-2.5" aria-label="Feature vector used for the profile">
          {features.map((f) => (
            <li key={f.label} className="grid grid-cols-[110px_1fr_48px] items-center gap-3 text-xs">
              <span className="text-muted">{f.label}</span>
              <span className="h-1 rounded-full bg-raised overflow-hidden"><span className="block h-full rounded-full bg-accent-ink/80" style={{ width: `${Math.min(100, f.value * 100)}%` }} /></span>
              <span className="num text-right text-fg">{f.text}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="pt-6 border-t border-line">
        <h3 className="text-sm font-semibold text-fg mb-3">Anomaly watch <span className="text-faint font-normal">z-score on weekly commits</span></h3>
        {ml.anomalies.length ? (
          <ul className="space-y-2">
            {ml.anomalies.slice(0, 3).map((f) => (
              <li key={f.weekStart} className={`flex gap-2.5 rounded-xl border p-3 text-xs ${f.type === 'crunch' ? 'border-warn/30 bg-warn/10 text-warn' : 'border-bad/30 bg-bad/10 text-bad'}`}>
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span><strong className="font-semibold">{f.type === 'crunch' ? 'Crunch week.' : 'Quiet gap.'}</strong> {f.message}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="flex gap-2 rounded-xl border border-good/30 bg-good/10 p-3 text-xs text-good"><CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />{a.weeklyCounts.length < 4 ? 'Need at least 4 weeks of history to flag anomalies.' : 'No crunch weeks or long gaps detected.'}</p>
        )}
      </div>
    </div>
  );
}
