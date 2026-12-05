import { ArrowDown, ArrowRight, ShieldCheck } from 'lucide-react';
import type { Analysis, CommitMetadata } from '../../types/gitkairos';
import { accentInk, useSettings } from '../../lib/settings';
import { firstLine } from '../../lib/commits';
import SplitText from '../reactbits/SplitText';
import BlurText from '../reactbits/BlurText';
import ShinyText from '../reactbits/ShinyText';
import CountUp from '../reactbits/CountUp';
import Magnet from '../reactbits/Magnet';
import LightRays from '../reactbits/LightRays';
import GlassSurface from '../reactbits/GlassSurface';
import ScrollVelocity from '../reactbits/ScrollVelocity';
import { CommitWave } from './CommitWave';
import { FloatingCommits } from './FloatingCommits';

interface Props {
  analysis: Analysis | null;
  commits: CommitMetadata[];
  boardKey: string;
  onConnect: () => void;
  onExplore: () => void;
}

/** Cinematic opening: WebGL light rays, the commit-pillar wave, glass CTA and a scroll-reactive commit ticker. */
export function Hero({ analysis, commits, boardKey, onConnect, onExplore }: Props) {
  const { resolvedTheme, accent, effectiveEffects: level } = useSettings();
  const light = resolvedTheme === 'light';
  const a = analysis?.analytics;
  const ticker = (from: number) => commits.slice(from, from + 8).map((c) => `${c.sha.slice(0, 7)}  ${firstLine(c.message)}`).join('    ◆    ');

  return (
    <section className="relative isolate min-h-[100svh] overflow-hidden flex flex-col">
      <div className="absolute inset-0 -z-10">
        {level === 'off' ? (
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,color-mix(in_oklab,var(--accent)_40%,transparent),transparent_62%)]" />
        ) : (
          <LightRays
            raysOrigin="top-center"
            raysColor={accentInk(resolvedTheme, accent)}
            raysSpeed={0.8}
            lightSpread={1.15}
            rayLength={2.3}
            intensity={light ? 1 : 1.7}
            lightMode={light}
            followMouse
            mouseInfluence={0.06}
            cursorShadow={false}
            clickPulse={false}
            maxDevicePixelRatio={level === 'full' ? 2 : 1.25}
          />
        )}
        <div className="absolute inset-x-0 bottom-0 h-[55%] [mask-image:linear-gradient(to_bottom,transparent,#000_45%)] opacity-90">
          <CommitWave heatmap={a?.heatmap ?? Array.from({ length: 7 }, () => new Array(24).fill(0))} level={level} themeKey={`${resolvedTheme}-${accent}`} />
        </div>
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_60%,var(--bg))]" />
      </div>
      <FloatingCommits commits={commits} level={level} boardKey={boardKey} />

      <div className="relative flex-1 flex flex-col items-center justify-center text-center px-4 pt-36 pb-12">
        <div className="glass inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs mb-9">
          <ShieldCheck className="w-3.5 h-3.5 text-good" aria-hidden="true" />
          <ShinyText text="Metadata only. Zero source code stored." color={light ? '#475467' : '#a6b0c4'} shineColor={light ? '#0b1220' : '#ffffff'} speed={4} />
        </div>

        <h1 className="text-[clamp(3rem,9.5vw,8.5rem)] leading-[0.92] font-semibold tracking-[-0.045em] text-fg max-w-6xl">
          <SplitText tag="span" text="Your commits," className="block" splitType="words" delay={70} duration={0.9} from={{ opacity: 0, y: 50 }} to={{ opacity: 1, y: 0 }} textAlign="center" trigger="load" color="var(--fg)" />
          <SplitText tag="span" text="finally explained." className="block font-accent italic text-accent-ink text-[1.12em] leading-[1.14]" splitType="words" delay={90} duration={1} from={{ opacity: 0, y: 50 }} to={{ opacity: 1, y: 0 }} textAlign="center" trigger="load" color="var(--accent-ink)" />
        </h1>

        <BlurText
          text="GitKairos reads when you work, how you commit and how clear your messages are. Then it tells you what to change, citing the exact number behind every tip."
          className="mt-8 max-w-2xl text-base sm:text-lg text-muted leading-relaxed justify-center"
          animateBy="words" delay={35} trigger="load"
        />

        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <Magnet magnetStrength={4} padding={60}>
            <GlassSurface width={250} height={58} borderRadius={29} blur={10} brightness={60} opacity={0.9} backgroundOpacity={0.12}>
              <button onClick={onConnect} className="w-full h-full flex items-center justify-center gap-2 text-fg font-medium rounded-full">Analyze a repository <ArrowRight className="w-4 h-4" aria-hidden="true" /></button>
            </GlassSurface>
          </Magnet>
          <button onClick={onExplore} className="btn btn-ghost !min-h-[58px] !px-7">Explore the sample <ArrowDown className="w-4 h-4" aria-hidden="true" /></button>
        </div>

        <dl className="mt-14 grid grid-cols-3 gap-3 sm:gap-5 w-full max-w-2xl">
          {[
            { label: 'Habit score', value: a ? <><CountUp to={a.scores.overall} duration={1.4} /><span className="text-faint text-lg"> / 100</span></> : null },
            { label: 'Commits analysed', value: a ? <CountUp to={a.totalCommits} duration={1.4} /> : null },
            { label: 'Peak window', value: a ? <span className="text-xl sm:text-2xl">{a.peakWindow.replace(/ /g, '')}</span> : null },
          ].map((kpi) => (
            <div key={kpi.label} className="glass rounded-2xl px-3 py-4 sm:px-5 sm:py-5 text-left">
              <dt className="eyebrow !text-[11px]">{kpi.label}</dt>
              <dd className="num mt-2 text-2xl sm:text-3xl font-semibold text-fg min-h-9">{kpi.value ?? <span className="skeleton block h-7 w-20" />}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="relative glass !rounded-none !border-x-0 py-3 overflow-hidden" aria-hidden="true">
        {level === 'off' || commits.length < 2 ? (
          <p className="num text-[13px] text-faint whitespace-nowrap overflow-hidden text-center px-4">{ticker(0)}</p>
        ) : (
          <ScrollVelocity texts={[ticker(0), ticker(8)]} velocity={45} fontSize={13} fontWeight={500} color={light ? '#475467' : '#a6b0c4'} className="num" fadeEdges numCopies={4} gap={0} pauseOnHover={false} />
        )}
      </div>
    </section>
  );
}
