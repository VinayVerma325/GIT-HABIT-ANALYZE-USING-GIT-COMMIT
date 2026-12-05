import { ArrowUpRight } from 'lucide-react';
import type { Analysis, AppTab } from '../../types/gitkairos';
import CountUp from '../reactbits/CountUp';
import { Reveal } from '../ui/Reveal';
import { SectionHeader } from '../ui/SectionHeader';

interface Props { analysis: Analysis | null; onNavigate: (tab: AppTab) => void }

function LayerCard({ index, label, children, link, onClick }: { index: string; label: string; children: React.ReactNode; link: string; onClick: () => void }) {
  return (
    <Reveal>
      <article className="card p-8 sm:p-10 min-h-[260px] flex flex-col">
        <p className="eyebrow flex items-center gap-3"><span className="num text-accent-ink">{index}</span>{label}</p>
        <div className="mt-6 flex-1">{children}</div>
        <button onClick={onClick} className="mt-8 self-start inline-flex items-center gap-1.5 text-sm text-accent-ink hover:underline min-h-[44px]">{link}<ArrowUpRight className="w-4 h-4" aria-hidden="true" /></button>
      </article>
    </Reveal>
  );
}

/** Explains the three layers, using the live numbers from the current analysis. */
export function Story({ analysis, onNavigate }: Props) {
  const a = analysis?.analytics;
  const ml = analysis?.ml;
  const rubric = analysis?.rubric;
  return (
    <section id="story" className="max-w-[1280px] mx-auto px-4 sm:px-8 py-24 sm:py-32 grid lg:grid-cols-12 gap-12">
      <div className="lg:col-span-5 lg:sticky lg:top-32 self-start">
        <SectionHeader eyebrow="How it thinks" title="Three layers," accent="one honest answer" description="Plain maths first, machine learning second, language model last. Each layer only uses what the one before it computed." />
      </div>
      <div className="lg:col-span-7 space-y-6">
        <LayerCard index="01" label="Deterministic analytics" link="Open analytics" onClick={() => onNavigate('analytics')}>
          <p className="num text-7xl sm:text-8xl font-semibold text-fg leading-none">{a ? <CountUp to={a.scores.overall} duration={1.4} /> : '--'}<span className="text-3xl text-faint"> / 100</span></p>
          <p className="mt-5 text-muted max-w-md">{a ? `${a.totalCommits} commits on ${a.activeDays} active days. Longest streak ${a.longestStreak} days. Peak window ${a.peakWindow.replace(/ /g, '')}.` : 'Computing...'}</p>
        </LayerCard>
        <LayerCard index="02" label="K-Means behaviour profile" link="See the full profile" onClick={() => onNavigate('overview')}>
          <p className="font-accent italic text-5xl sm:text-7xl text-accent-ink leading-[0.95]">{ml?.profile.archetype ?? '...'}</p>
          <p className="mt-5 text-muted max-w-md">{ml ? `${ml.profile.description} Matched with ${ml.profile.confidence}% confidence.` : ''}</p>
        </LayerCard>
        <LayerCard index="03" label={rubric?.source.startsWith('gemini') ? 'Gemini Flash coaching' : 'Rule-based coaching'} link="Meet Kai, your coach" onClick={() => onNavigate('ai-coach')}>
          <div className="flex items-end gap-6">
            <p className="num text-8xl font-semibold text-fg leading-none">{rubric?.grade ?? '-'}</p>
            <p className="text-muted max-w-xs pb-2">{rubric ? `Commit message grade. ${rubric.breakdown.clear}% of messages are clear. Every tip cites the number behind it.` : ''}</p>
          </div>
        </LayerCard>
      </div>
    </section>
  );
}
