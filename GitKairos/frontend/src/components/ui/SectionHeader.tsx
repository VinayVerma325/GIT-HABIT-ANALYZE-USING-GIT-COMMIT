import type { ReactNode } from 'react';

interface Props {
  eyebrow: string;
  title: string;
  description?: string;
  action?: ReactNode;
}

/** Consistent heading block used at the top of every page section. */
export function SectionHeader({ eyebrow, title, description, action }: Props) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div className="max-w-2xl">
        <p className="eyebrow mb-2">{eyebrow}</p>
        <h2 className="text-2xl sm:text-3xl font-semibold text-fg">{title}</h2>
        {description && <p className="mt-2 text-muted text-[15px] leading-relaxed">{description}</p>}
      </div>
      {action}
    </div>
  );
}
