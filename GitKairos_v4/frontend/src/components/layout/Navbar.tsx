import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Menu, Search, Settings, X } from 'lucide-react';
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

/** One floating liquid-glass navigation pill. On small screens the links move into a sheet. */
export function Navbar({ activeTab, onTabChange, repoLabel, isLive, onOpenSearch }: Props) {
  const [open, setOpen] = useState(false);
  const choose = (tab: AppTab) => { setOpen(false); onTabChange(tab); };

  return (
    <header className="no-print fixed top-3 sm:top-5 inset-x-0 z-40 flex flex-col items-center px-3 pointer-events-none">
      <div className="pointer-events-auto glass rounded-full h-14 pl-2 pr-2 flex items-center gap-1 sm:gap-2 w-full sm:w-auto max-w-[1100px]">
        <button onClick={() => choose('overview')} className="flex items-center gap-2.5 pl-1 pr-3 shrink-0 min-h-[44px]" aria-label="GitKairos home">
          <span className="w-9 h-9 rounded-full bg-accent/20 border border-accent/40 flex items-center justify-center text-accent-ink">
            {/* GitKairos mark: the original commit-graph nodes */}
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="6" cy="6" r="2.5" /><circle cx="6" cy="18" r="2.5" /><circle cx="18" cy="8" r="2.5" /><path d="M6 8.5v7M18 10.5c0 3.5-3 4.5-12 4.5" />
            </svg>
          </span>
          <span className="hidden min-[440px]:inline text-[15px] font-semibold tracking-tight">Git<span className="font-accent italic text-[1.15em]">Kairos</span></span>
        </button>

        <nav aria-label="Main" className="hidden md:flex items-center">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button key={tab.id} onClick={() => choose(tab.id)} aria-current={active ? 'page' : undefined} className={`relative min-h-[44px] px-4 text-sm whitespace-nowrap rounded-full transition-colors ${active ? 'text-fg font-medium' : 'text-muted hover:text-fg'}`}>
                {active && <motion.span layoutId="nav-pill" className="absolute inset-1 rounded-full bg-fg/10 border border-line-strong" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
                <span className="relative">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1 sm:gap-2 ml-auto">
          <button onClick={onOpenSearch} className="hidden sm:flex w-11 h-11 rounded-full items-center justify-center text-muted hover:text-fg hover:bg-fg/10 transition-colors" aria-label="Search commits (Ctrl+K)"><Search className="w-[18px] h-[18px]" aria-hidden="true" /></button>
          <button onClick={() => choose('settings')} aria-label="Settings" className={`hidden sm:flex w-11 h-11 rounded-full items-center justify-center transition-colors hover:bg-fg/10 ${activeTab === 'settings' ? 'text-accent-ink' : 'text-muted hover:text-fg'}`}><Settings className="w-[18px] h-[18px]" aria-hidden="true" /></button>
          <button onClick={() => choose('connect')} className="btn btn-primary !min-h-[44px] !px-4 max-w-[140px] sm:max-w-[170px]">
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isLive ? 'bg-emerald-300' : 'bg-white/70'}`} aria-hidden="true" />
            <span className="truncate">{repoLabel}</span><ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
          <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={open ? 'Close menu' : 'Open menu'} className="md:hidden w-11 h-11 rounded-full flex items-center justify-center text-fg hover:bg-fg/10">
            {open ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav aria-label="Mobile" initial={{ opacity: 0, y: -10, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }} className="pointer-events-auto glass rounded-3xl mt-2 p-2 w-full max-w-sm">
            {[...TABS, { id: 'settings' as AppTab, label: 'Settings' }].map((tab) => (
              <button key={tab.id} onClick={() => choose(tab.id)} aria-current={activeTab === tab.id ? 'page' : undefined} className={`w-full text-left min-h-[48px] px-5 rounded-2xl text-base ${activeTab === tab.id ? 'bg-fg/10 text-fg font-medium' : 'text-muted'}`}>{tab.label}</button>
            ))}
            <button onClick={() => { setOpen(false); onOpenSearch(); }} className="w-full text-left min-h-[48px] px-5 rounded-2xl text-base text-muted">Search commits</button>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
