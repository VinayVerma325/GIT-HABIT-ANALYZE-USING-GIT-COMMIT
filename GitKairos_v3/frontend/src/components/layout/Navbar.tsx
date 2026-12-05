import { motion } from 'framer-motion';
import { ArrowRight, Search, Settings } from 'lucide-react';
import type { AppTab } from '../../types/gitkairos';

interface Props {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  repoLabel: string;
  isLive: boolean;
  onOpenSearch: () => void;
}

const TABS: { id: AppTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'ai-coach', label: 'AI Coach' },
  { id: 'reports', label: 'Reports' },
  { id: 'architecture', label: 'Architecture' },
];

/** The one and only navigation bar. */
export function Navbar({ activeTab, onTabChange, repoLabel, isLive, onOpenSearch }: Props) {
  return (
    <header className="no-print sticky top-0 z-40 border-b border-line bg-bg/80 backdrop-blur-xl">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-8 h-16 flex items-center gap-3 sm:gap-6">
        <button onClick={() => onTabChange('overview')} className="flex items-center gap-2.5 shrink-0" aria-label="GitKairos home">
          <span className="w-9 h-9 rounded-xl bg-accent/15 border border-accent/30 flex items-center justify-center text-accent-ink">
            {/* GitKairos mark: the original commit-graph nodes */}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="6" cy="6" r="2.5" />
              <circle cx="6" cy="18" r="2.5" />
              <circle cx="18" cy="8" r="2.5" />
              <path d="M6 8.5v7M18 10.5c0 3.5-3 4.5-12 4.5" />
            </svg>
          </span>
          <span className="hidden sm:block text-[15px] font-semibold tracking-tight">GitKairos</span>
        </button>

        <nav aria-label="Main" className="flex-1 min-w-0 overflow-x-auto [scrollbar-width:none] flex items-center gap-1">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onTabChange(tab.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative min-h-[44px] px-3 text-sm whitespace-nowrap transition-colors ${active ? 'text-fg font-medium' : 'text-muted hover:text-fg'}`}
              >
                {tab.label}
                {active && <motion.span layoutId="nav-underline" className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-accent" />}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button onClick={onOpenSearch} className="hidden md:flex items-center gap-2 min-h-[40px] px-3 rounded-full border border-line-strong text-muted hover:text-fg hover:bg-raised transition-colors text-sm" aria-label="Search commits (Ctrl+K)">
            <Search className="w-4 h-4" aria-hidden="true" />
            <span className="num text-xs">Ctrl K</span>
          </button>
          <button onClick={() => onTabChange('connect')} className="btn btn-primary !min-h-[40px] !px-4 max-w-[190px]">
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isLive ? 'bg-emerald-300' : 'bg-white/70'}`} aria-hidden="true" />
            <span className="truncate">{repoLabel}</span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
          <button
            onClick={() => onTabChange('settings')}
            aria-label="Settings"
            aria-current={activeTab === 'settings' ? 'page' : undefined}
            className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors hover:bg-raised ${activeTab === 'settings' ? 'text-accent-ink' : 'text-muted hover:text-fg'}`}
          >
            <Settings className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
