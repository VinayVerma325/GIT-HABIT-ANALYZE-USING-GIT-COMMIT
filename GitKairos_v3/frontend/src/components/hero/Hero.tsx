import { ArrowRight, ShieldCheck } from 'lucide-react';
import type { Analysis, CommitMetadata } from '../../types/gitkairos';
import { useSettings } from '../../lib/settings';
import SplitText from '../reactbits/SplitText';
import BlurText from '../reactbits/BlurText';
import ShinyText from '../reactbits/ShinyText';
import CountUp from '../reactbits/CountUp';
import Magnet from '../reactbits/Magnet';
import DotGrid from '../reactbits/DotGrid';
import { CommitWave } from './CommitWave';
import { FloatingCommits } from './FloatingCommits';

interface Props {
  analysis: Analysis | null;
  commits: CommitMetadata[];
  boardKey: string;
  onConnect: () => void;
  onExplore: () => void;
}

export function Hero({ analysis, commits, boardKey, onConnect, onExplore }: Props) {
  const { resolvedTheme, accent, effectiveEffects: level } = useSettings();
  const dark = resolvedTheme === 'dark';
  const a = analysis?.analytics;

  return (
    <section className="relative isolate overflow-hidden border-b border-line">
      <div className="absolute inset-0 -z-10">
        {level !== 'off' && (
          <DotGrid
            dotSize={4}
            gap={22}
            baseColor={dark ? '#1a2233' : '#cfd5e2'}
            activeColor={dark ? '#8fb0ff' : '#2450c8'}
            glow={level === 'full' ? 0.35 : 0}
            dpr={level === 'full' ? 2 : 1}
            fade={0.5}
            clickShock={false}
          />
        )}
        <div className="absolute inset-x-0 bottom-0 h-[62%] [mask-image:linear-gradient(to_bottom,transparent,#000_38%)]">
          <CommitWave heatmap={a?.heatmap ?? Array.from({ length: 7 }, () => new Array(24).fill(0))} level={level} themeKey={`${resolvedTheme}-${accent}`} />
        </div>
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,transparent_30%,var(--bg)_92%)]" />
      </div>
      <FloatingCommits commits={commits} level={level} boardKey={boardKey} />

      <div className="relative max-w-[1280px] mx-auto px-4 sm:px-8 pt-20 sm:pt-28 pb-20 text-center flex flex-col items-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface/80 backdrop-blur px-4 py-1.5 text-xs mb-8">
          <ShieldCheck className="w-3.5 h-3.5 text-good" aria-hidden="true" />
          <ShinyText text="Metadata only. Zero source code stored." color={dark ? '#a6b0c4' : '#475467'} shineColor={dark ? '#ffffff' : '#0b1220'} speed={4} />
        </div>

        <SplitText
          tag="h1"
          text="Your commits, finally explained."
          className="text-[2.6rem] sm:text-6xl lg:text-7xl font-semibold leading-[1.05] max-w-4xl"
          splitType="words"
          delay={70}
          duration={0.9}
          from={{ opacity: 0, y: 36 }}
          to={{ opacity: 1, y: 0 }}
          textAlign="center"
          trigger="load"
          color="var(--fg)"
        />

        <BlurText
          text="GitKairos reads when you work, how you commit and how clear your messages are. Then it tells you what to change, citing the exact number behind every tip."
          className="mt-6 max-w-2xl text-base sm:text-lg text-muted leading-relaxed justify-center"
          animateBy="words"
          delay={35}
          trigger="load"
        />

        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <Magnet magnetStrength={4} padding={60}>
            <button onClick={onConnect} className="btn btn-primary !px-7">
              Analyze a repository <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </Magnet>
          <button onClick={onExplore} className="btn btn-ghost !px-7">Explore the sample</button>
        </div>

        <dl className="mt-16 grid grid-cols-3 gap-3 sm:gap-6 w-full max-w-2xl">
          {[
            { label: 'Habit score', value: a ? <><CountUp to={a.scores.overall} duration={1.4} /><span className="text-faint text-lg"> / 100</span></> : null },
            { label: 'Commits analysed', value: a ? <CountUp to={a.totalCommits} duration={1.4} /> : null },
            { label: 'Peak window', value: a ? <span className="text-xl sm:text-2xl">{a.peakWindow.replace(/ /g, '')}</span> : null },
          ].map((kpi) => (
            <div key={kpi.label} className="card px-3 py-4 sm:px-5 sm:py-5 text-left">
              <dt className="eyebrow !text-[11px]">{kpi.label}</dt>
              <dd className="num mt-2 text-2xl sm:text-3xl font-semibold text-fg min-h-9">
                {kpi.value ?? <span className="skeleton block h-7 w-20" />}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
