import type { AppTab } from '../../types/gitkairos';

export function Footer({ onNavigate }: { onNavigate: (tab: AppTab) => void }) {
  const links: [AppTab, string][] = [['overview', 'Overview'], ['analytics', 'Analytics'], ['ai-coach', 'AI Coach'], ['architecture', 'Architecture'], ['settings', 'Settings']];
  return (
    <footer className="no-print border-t border-line mt-16">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6 text-sm text-faint">
        <div>
          <p className="text-fg font-medium">GitKairos</p>
          <p className="mt-1">Metadata only. Source code is never read or stored. BCA mini project, SRMS CET Bareilly.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
          {links.map(([id, label]) => (
            <button key={id} onClick={() => onNavigate(id)} className="text-muted hover:text-fg transition-colors min-h-[44px]">
              {label}
            </button>
          ))}
        </nav>
      </div>
    </footer>
  );
}
