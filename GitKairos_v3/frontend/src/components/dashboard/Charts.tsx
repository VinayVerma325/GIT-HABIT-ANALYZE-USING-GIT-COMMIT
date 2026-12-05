import { Bar, Doughnut } from 'react-chartjs-2';
import { ArcElement, BarElement, CategoryScale, Chart as ChartJS, LinearScale, Tooltip, type ChartOptions } from 'chart.js';
import type { AnalyticsResult, MlResult } from '../../types/gitkairos';
import { cssVar, useSettings } from '../../lib/settings';

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip);

const LANG_COLORS = ['#5b8cff', '#34d399', '#fbbf24', '#fb7185', '#a78bfa', '#22d3ee'];

function rgba(hex: string, alpha: number) {
  const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** Chart.js cannot read CSS variables, so colours are resolved here and charts remount on theme change. */
function useChartTheme() {
  const { resolvedTheme, accent, effectiveEffects } = useSettings();
  const key = `${resolvedTheme}-${accent}-${effectiveEffects}`;
  const colors = { accent: cssVar('--accent'), ink: cssVar('--accent-ink'), muted: cssVar('--muted'), grid: cssVar('--line'), warn: cssVar('--warn'), bad: cssVar('--bad'), surface: cssVar('--surface'), fg: cssVar('--fg') };
  const base: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    animation: effectiveEffects === 'off' ? false : { duration: 700 },
    plugins: { tooltip: { backgroundColor: colors.fg, titleColor: colors.surface, bodyColor: colors.surface, padding: 10, cornerRadius: 8, displayColors: false } },
    scales: {
      x: { grid: { display: false }, ticks: { color: colors.muted, font: { size: 11 } }, border: { display: false } },
      y: { beginAtZero: true, grid: { color: colors.grid }, ticks: { color: colors.muted, font: { size: 11 }, precision: 0 }, border: { display: false } },
    },
  };
  return { key, colors, base };
}

function Panel({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <section className="card p-5 sm:p-6">
      <h3 className="font-semibold text-fg">{title}</h3>
      <p className="text-sm text-muted mt-1 mb-5">{note}</p>
      {children}
    </section>
  );
}

export function Charts({ analytics: a, ml }: { analytics: AnalyticsResult; ml: MlResult }) {
  const { key, colors, base } = useChartTheme();
  const flagged = new Map(ml.anomalies.map((f) => [f.weekStart, f.type]));
  const weekColor = (w: string) => (flagged.get(w) === 'crunch' ? colors.warn : flagged.get(w) === 'gap' ? colors.bad : colors.accent);
  const weekLabels = a.weekStarts.map((w) => new Date(`${w}T00:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' }));

  const startHour = parseInt(a.peakWindow, 10);
  const hourColor = (h: number) => ((h - startHour + 24) % 24 < 4 ? colors.accent : rgba(colors.accent, 0.35));
  const sizeTotal = Math.max(1, a.sizeBuckets.atomic + a.sizeBuckets.moderate + a.sizeBuckets.bulky);
  const sizes = [
    { label: 'Atomic', hint: '50 lines or fewer', n: a.sizeBuckets.atomic, color: 'var(--good)' },
    { label: 'Moderate', hint: '51 to 250 lines', n: a.sizeBuckets.moderate, color: 'var(--warn)' },
    { label: 'Bulky', hint: 'over 250 lines', n: a.sizeBuckets.bulky, color: 'var(--bad)' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Panel title="Weekly rhythm" note="Commits per week. Amber is a crunch week, red is a quiet gap (z-score).">
        <div className="h-60" role="img" aria-label={`Weekly commits over ${a.weeklyCounts.length} weeks`}>
          <Bar key={`w-${key}`} options={base} data={{ labels: weekLabels, datasets: [{ data: a.weeklyCounts, backgroundColor: a.weekStarts.map(weekColor), borderRadius: 5, maxBarThickness: 28 }] }} />
        </div>
      </Panel>

      <Panel title="Hour of day" note={`Your peak window ${a.peakWindow.replace(/ /g, '')} is highlighted.`}>
        <div className="h-60" role="img" aria-label="Commits by hour of day">
          <Bar key={`h-${key}`} options={base} data={{ labels: Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0')), datasets: [{ data: a.hourTotals, backgroundColor: a.hourTotals.map((_, h) => hourColor(h)), borderRadius: 4 }] }} />
        </div>
      </Panel>

      <Panel title="Language mix" note="From file extensions only. Docs and config files are not counted.">
        {a.languageMix.length ? (
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="h-44 w-44 shrink-0" role="img" aria-label="Language mix">
              <Doughnut
                key={`l-${key}`}
                options={{ responsive: true, maintainAspectRatio: false, cutout: '68%', animation: base.animation as false, plugins: { tooltip: base.plugins!.tooltip as object } }}
                data={{ labels: a.languageMix.map((l) => l.language), datasets: [{ data: a.languageMix.map((l) => l.count), backgroundColor: LANG_COLORS, borderColor: colors.surface, borderWidth: 3 }] }}
              />
            </div>
            <ul className="w-full space-y-2.5">
              {a.languageMix.map((l, i) => (
                <li key={l.language} className="flex items-center gap-3 text-sm">
                  <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: LANG_COLORS[i] }} />
                  <span className="text-fg flex-1">{l.language}</span>
                  <span className="num text-muted">{l.percentage}%</span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-sm text-faint">No diff stats were fetched yet, so the language mix is empty.</p>
        )}
      </Panel>

      <Panel title="Commit size" note={`Lines changed per commit, from the ${a.statsCoverage}% of commits with diff stats.`}>
        <div className="flex h-3 rounded-full overflow-hidden bg-raised" role="img" aria-label={`Atomic ${a.sizeBuckets.atomic}, moderate ${a.sizeBuckets.moderate}, bulky ${a.sizeBuckets.bulky}`}>
          {sizes.map((s) => <span key={s.label} style={{ width: `${(s.n / sizeTotal) * 100}%`, background: s.color }} />)}
        </div>
        <ul className="mt-5 space-y-3">
          {sizes.map((s) => (
            <li key={s.label} className="flex items-center gap-3 text-sm">
              <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: s.color }} />
              <span className="text-fg w-20">{s.label}</span>
              <span className="text-faint flex-1">{s.hint}</span>
              <span className="num text-fg">{s.n}</span>
              <span className="num text-faint w-12 text-right">{Math.round((s.n / sizeTotal) * 100)}%</span>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
