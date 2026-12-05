import type { AnalyticsResult } from '../../types/gitkairos';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function Heatmap({ analytics: a }: { analytics: AnalyticsResult }) {
  const peak = Math.max(1, ...a.heatmap.flat());
  const startHour = parseInt(a.peakWindow, 10);
  const inPeak = (h: number) => (h - startHour + 24) % 24 < 4;

  return (
    <section className="card p-5 sm:p-6" aria-labelledby="heatmap-title">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
        <div>
          <h3 id="heatmap-title" className="font-semibold text-fg">When you commit</h3>
          <p className="text-sm text-muted mt-1">Commits by weekday and hour in your local time. Commit time is not coding time.</p>
        </div>
        <div className="text-right">
          <p className="eyebrow">Peak window</p>
          <p className="num text-xl font-semibold text-fg">{a.peakWindow.replace(/ /g, '')}</p>
          <p className="text-xs text-faint">{a.peakWindowPct}% of commits</p>
        </div>
      </div>

      <div className="relative overflow-x-auto pb-1">
        <table className="min-w-[640px] w-full table-fixed border-separate [border-spacing:3px] text-[11px] text-faint">
          <caption className="sr-only">Commit counts for each weekday and hour</caption>
          <thead>
            <tr>
              <td className="w-10" />
              {Array.from({ length: 24 }, (_, h) => (
                <th key={h} scope="col" className={`num font-normal text-center ${inPeak(h) ? 'text-accent-ink' : ''}`}>{h % 3 === 0 ? String(h).padStart(2, '0') : ''}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {a.heatmap.map((row, d) => (
              <tr key={DAYS[d]}>
                <th scope="row" className="text-left font-normal pr-2">{DAYS[d]}</th>
                {row.map((count, h) => (
                  <td
                    key={h}
                    title={`${DAYS[d]} ${String(h).padStart(2, '0')}:00, ${count} commit${count === 1 ? '' : 's'}`}
                    className={`h-6 sm:h-7 rounded-[5px] transition-transform hover:scale-125 ${inPeak(h) ? 'ring-1 ring-accent-ink/40' : ''}`}
                    style={{ background: count ? `color-mix(in oklab, var(--accent) ${22 + (count / peak) * 78}%, var(--raised))` : 'var(--raised)' }}
                  >
                    <span className="sr-only">{count}</span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-faint">
        <span className="inline-flex items-center gap-2">Fewer
          {[0, 0.25, 0.5, 0.75, 1].map((k) => <span key={k} className="w-4 h-4 rounded-[4px]" style={{ background: k ? `color-mix(in oklab, var(--accent) ${22 + k * 78}%, var(--raised))` : 'var(--raised)' }} />)}
          More
        </span>
        <span><span className="inline-block w-3 h-3 rounded-[3px] ring-1 ring-accent-ink/60 align-middle mr-1.5" />Outlined hours are your peak window</span>
      </div>
    </section>
  );
}
