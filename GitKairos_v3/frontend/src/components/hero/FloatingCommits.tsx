import { useMemo } from 'react';
import type { CommitMetadata } from '../../types/gitkairos';
import { commitKind, firstLine, KIND_COLOR } from '../../lib/commits';
import type { Effects } from '../../lib/settings';

interface Props {
  commits: CommitMetadata[];
  level: Effects;
  /** Changes on every new analysis, so the commits drift in again. */
  boardKey: string;
}

/** Real commit messages from the analysed repository drifting up behind the hero. */
export function FloatingCommits({ commits, level, boardKey }: Props) {
  const chips = useMemo(() => {
    const count = level === 'full' ? 14 : level === 'balanced' ? 8 : 0;
    return commits.slice(0, count).map((c, i) => ({
      key: `${boardKey}-${c.sha}-${i}`,
      text: firstLine(c.message).slice(0, 44),
      sha: c.sha.slice(0, 7),
      color: KIND_COLOR[commitKind(c.message)],
      left: i % 2 ? 2 + ((i * 13) % 20) : 66 + ((i * 11) % 24), // keep the centre column free for the headline
      duration: 20 + ((i * 7) % 14),
      delay: -((i * 5) % 22),
      dx: (i % 2 ? 1 : -1) * (20 + ((i * 13) % 50)),
      opacity: 0.35 + ((i * 11) % 30) / 100,
    }));
  }, [commits, level, boardKey]);

  if (!chips.length) return null;
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      {chips.map((c) => (
        <span
          key={c.key}
          className="absolute bottom-[-40px] flex items-center gap-2 rounded-full border border-line bg-surface/70 backdrop-blur-sm px-3 py-1.5 text-xs text-muted whitespace-nowrap"
          style={{
            left: `${c.left}%`,
            animation: `chip-drift ${c.duration}s linear ${c.delay}s infinite`,
            ['--chip-dx' as string]: `${c.dx}px`,
            ['--chip-opacity' as string]: c.opacity,
          }}
        >
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: c.color }} />
          <span className="num">{c.sha}</span>
          <span>{c.text}</span>
        </span>
      ))}
    </div>
  );
}
