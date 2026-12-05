import type { AppTab } from '../../types/gitkairos';

export function Footer({ onNavigate }: { onNavigate: (tab: AppTab) => void }) {
  const links: [AppTab, string][] = [['overview', 'Overview'], ['analytics', 'Analytics'], ['ai-coach', 'AI Coach'], ['reports', 'Reports'], ['architecture', 'Architecture'], ['settings', 'Settings']];
  return (
    <footer className="no-print relative mt-24 overflow-hidden border-t border-line">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-8 pt-12 flex flex-col sm:flex-row sm:items-start justify-between gap-8 text-sm">
        <p className="text-muted max-w-sm">Metadata only. Source code is never read or stored. A BCA mini project from SRMS CET, Bareilly.</p>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-7 gap-y-1">
          {links.map(([id, label]) => <button key={id} onClick={() => onNavigate(id)} className="text-muted hover:text-fg transition-colors min-h-[44px]">{label}</button>)}
        </nav>
      </div>
      <p aria-hidden="true" className="font-accent italic select-none text-center leading-[0.8] text-[clamp(4.5rem,19vw,17rem)] text-fg/[0.07] pt-6 -mb-[0.08em]">GitKairos</p>
    </footer>
  );
}
