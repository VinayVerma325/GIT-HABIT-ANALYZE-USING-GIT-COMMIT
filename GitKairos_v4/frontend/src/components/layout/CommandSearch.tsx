import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CornerDownLeft, GitCommit, LayoutDashboard, Search } from 'lucide-react';
import type { AppTab, CommitMetadata } from '../../types/gitkairos';
import { firstLine } from '../../lib/commits';

interface Props {
  open: boolean;
  onClose: () => void;
  commits: CommitMetadata[];
  onNavigate: (tab: AppTab) => void;
}

const PAGES: { tab: AppTab; label: string }[] = [
  { tab: 'overview', label: 'Overview' }, { tab: 'analytics', label: 'Analytics' }, { tab: 'ai-coach', label: 'AI Coach' },
  { tab: 'reports', label: 'Reports' }, { tab: 'architecture', label: 'Architecture' }, { tab: 'connect', label: 'Connect a repository' }, { tab: 'settings', label: 'Settings' },
];

/** Ctrl/Cmd+K palette: jump to a page or find a commit by SHA or message. */
export function CommandSearch({ open, onClose, commits, onNavigate }: Props) {
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pages = PAGES.filter((p) => !q || p.label.toLowerCase().includes(q)).map((p) => ({ kind: 'page' as const, key: p.tab, label: p.label, tab: p.tab }));
    const found = q ? commits.filter((c) => c.sha.startsWith(q) || c.message.toLowerCase().includes(q)).slice(0, 8).map((c) => ({ kind: 'commit' as const, key: c.sha + c.author.date, label: firstLine(c.message), sha: c.sha.slice(0, 7) })) : [];
    return [...found, ...pages];
  }, [query, commits]);

  useEffect(() => {
    if (!open) return;
    returnFocus.current = document.activeElement as HTMLElement;
    setQuery('');
    setIndex(0);
    window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => returnFocus.current?.focus();
  }, [open]);

  if (!open) return null;

  const run = (i: number) => {
    const r = results[i];
    if (r?.kind === 'page') onNavigate(r.tab);
    if (r?.kind === 'commit') onNavigate('overview');
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-start justify-center pt-[12vh] px-4 bg-black/55 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Search" className="card w-full max-w-xl overflow-hidden"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
          if (e.key === 'ArrowDown') { e.preventDefault(); setIndex((i) => Math.min(i + 1, results.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setIndex((i) => Math.max(i - 1, 0)); }
          if (e.key === 'Enter') run(index);
        }}>
        <div className="flex items-center gap-3 px-4 border-b border-line">
          <Search className="w-4 h-4 text-faint" aria-hidden="true" />
          <input ref={inputRef} value={query} onChange={(e) => { setQuery(e.target.value); setIndex(0); }} placeholder="Search commits by SHA or message, or jump to a page" aria-label="Search" className="flex-1 min-h-[56px] bg-transparent text-fg placeholder:text-faint outline-none" />
          <kbd className="num rounded-md border border-line-strong px-1.5 py-0.5 text-[11px] text-faint">Esc</kbd>
        </div>
        <ul role="listbox" data-lenis-prevent className="max-h-[50vh] overflow-y-auto p-2">
          {results.map((r, i) => (
            <li key={r.key} role="option" aria-selected={i === index}>
              <button onClick={() => run(i)} onMouseEnter={() => setIndex(i)} className={`w-full flex items-center gap-3 rounded-lg px-3 min-h-[44px] text-left text-sm ${i === index ? 'bg-accent/15 text-fg' : 'text-muted'}`}>
                {r.kind === 'commit' ? <GitCommit className="w-4 h-4 shrink-0 text-accent-ink" aria-hidden="true" /> : <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />}
                <span className="truncate flex-1">{r.label}</span>
                {r.kind === 'commit' && <span className="num text-xs text-faint">{r.sha}</span>}
                {i === index && <CornerDownLeft className="w-3.5 h-3.5 text-faint" aria-hidden="true" />}
              </button>
            </li>
          ))}
          {!results.length && <li className="px-3 py-6 text-center text-sm text-faint">Nothing found</li>}
        </ul>
      </div>
    </div>,
    document.body
  );
}
