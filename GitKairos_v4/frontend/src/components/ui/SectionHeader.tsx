import type { ReactNode } from 'react';

interface Props {
  eyebrow: string;
  title: string;
  /** Last word(s), set in the serif accent face */
  accent?: string;
  description?: string;
  action?: ReactNode;
}

/** Heading block used at the top of every page section. */
export function SectionHeader({ eyebrow, title, accent, description, action }: Props) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-6 mb-10">
      <div className="max-w-3xl">
        <p className="eyebrow mb-4 flex items-center gap-3"><span className="h-px w-8 bg-accent" aria-hidden="true" />{eyebrow}</p>
        <h2 className="text-4xl sm:text-6xl font-semibold text-fg leading-[1.02] tracking-[-0.035em]">
          {title}
          {accent && <> <span className="font-accent italic text-[1.08em] text-accent-ink">{accent}</span></>}
        </h2>
        {description && <p className="mt-5 text-muted text-base sm:text-lg leading-relaxed max-w-2xl">{description}</p>}
      </div>
      {action}
    </div>
  );
}
