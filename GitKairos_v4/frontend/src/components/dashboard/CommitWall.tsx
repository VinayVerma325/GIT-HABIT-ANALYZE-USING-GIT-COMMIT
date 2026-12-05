import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ExternalLink, FileCode2, GitCommit, LayoutGrid, List, X } from 'lucide-react';
import type { CommitMetadata } from '../../types/gitkairos';
import { changedLines, commitKind, firstLine, formatDateTime, KIND_COLOR, KIND_LABEL, type CommitKind } from '../../lib/commits';

const MAX_BLOCKS = 96; // 12 columns x 8 rows
const CARD_W = 330;
const CARD_H = 270;

interface Target { commit: CommitMetadata; x: number; y: number }
type Filter = 'all' | CommitKind;

/** Pillar height as a multiple of the cell size. It grows with the log of lines changed; no diff stats means a flat tile. */
const pillarHeight = (lines: number | null) => (lines === null ? 0.12 : Math.min(1.05, 0.22 + Math.log2(1 + lines) * 0.085));

function CommitCard({ target, pinned, onClose, onEnter, onLeave, id }: { target: Target; pinned: boolean; onClose: () => void; onEnter: () => void; onLeave: () => void; id: string }) {
  const { commit } = target;
  const kind = commitKind(commit.message);
  const lines = commit.message.trim().split('\n');
  const body = lines.slice(1).join(' ').trim();
  let left = target.x + 20;
  if (left + CARD_W > window.innerWidth - 12) left = target.x - CARD_W - 20;
  left = Math.max(12, left);
  const top = Math.min(Math.max(12, target.y - CARD_H / 2), window.innerHeight - CARD_H - 12);

  return createPortal(
    <motion.div
      id={id}
      role="tooltip"
      initial={{ opacity: 0, y: 8, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 4, scale: 0.98 }}
      transition={{ duration: 0.16 }}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      style={{ position: 'fixed', left, top, width: CARD_W }}
      className="z-50 card p-4 !shadow-2xl border-line-strong"
    >
      <div className="flex items-center justify-between gap-3 mb-3">
        <span className="inline-flex items-center gap-2 text-xs font-medium" style={{ color: KIND_COLOR[kind] }}>
          <span className="w-2 h-2 rounded-full" style={{ background: KIND_COLOR[kind] }} />
          {KIND_LABEL[kind]} message
        </span>
        <span className="num text-xs text-faint">{commit.sha.slice(0, 7)}</span>
        {pinned && (
          <button onClick={onClose} aria-label="Close details" className="-m-2 p-2 text-muted hover:text-fg"><X className="w-4 h-4" /></button>
        )}
      </div>
      <p className="font-medium text-fg leading-snug break-words">{lines[0]}</p>
      {body && <p className="mt-1.5 text-sm text-muted line-clamp-3 break-words">{body}</p>}
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
        <div><dt className="text-faint">Author</dt><dd className="text-fg truncate">{commit.author.name}</dd></div>
        <div><dt className="text-faint">When</dt><dd className="text-fg">{formatDateTime(commit.author.date)}</dd></div>
        {commit.stats ? (
          <>
            <div><dt className="text-faint">Changed lines</dt><dd className="num"><span className="text-good">+{commit.stats.additions}</span> <span className="text-bad">-{commit.stats.deletions}</span></dd></div>
            <div><dt className="text-faint">Files</dt><dd className="num text-fg">{commit.stats.filesChanged}</dd></div>
          </>
        ) : (
          <div className="col-span-2 text-faint">Diff stats are fetched for the newest commits only.</div>
        )}
      </dl>
      {commit.stats && commit.stats.extensions.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {[...new Set(commit.stats.extensions)].slice(0, 6).map((ext) => (
            <span key={ext} className="num inline-flex items-center gap-1 rounded-md bg-raised px-2 py-0.5 text-[11px] text-muted"><FileCode2 className="w-3 h-3" aria-hidden="true" />{ext}</span>
          ))}
        </div>
      )}
      <div className="mt-4 pt-3 border-t border-line text-xs">
        {commit.url ? (
          <a href={commit.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-accent-ink hover:underline">
            Open on GitHub <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        ) : (
          <span className="text-faint">Sample commit</span>
        )}
        {!pinned && <span className="float-right text-faint">Click to pin</span>}
      </div>
    </motion.div>,
    document.body
  );
}

interface Props {
  commits: CommitMetadata[];
  /** Changes on every analysis. The wall rises from the background again. */
  boardKey: string;
}

export function CommitWall({ commits, boardKey }: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const [view, setView] = useState<'wall' | 'list'>(() => (window.matchMedia('(max-width: 640px)').matches ? 'list' : 'wall'));
  const [hover, setHover] = useState<Target | null>(null);
  const [pinned, setPinned] = useState<Target | null>(null);
  const [listCount, setListCount] = useState(12);
  const closeTimer = useRef<number>(0);
  const cardId = useId();

  const items = useMemo(
    () => commits.map((commit) => ({ commit, kind: commitKind(commit.message), lines: changedLines(commit) })),
    [commits]
  );
  const counts = useMemo(() => {
    const c = { all: items.length, clear: 0, vague: 0, uninformative: 0 };
    items.forEach((i) => { c[i.kind]++; });
    return c;
  }, [items]);

  const cancelClose = () => window.clearTimeout(closeTimer.current);
  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => setHover(null), 140);
  };
  const show = useCallback((commit: CommitMetadata, x: number, y: number) => {
    window.clearTimeout(closeTimer.current);
    setHover({ commit, x, y });
  }, []);

  const togglePin = (commit: CommitMetadata, x: number, y: number) =>
    setPinned((p) => (p?.commit.sha === commit.sha ? null : { commit, x, y }));

  useEffect(() => {
    setHover(null);
    setPinned(null);
  }, [boardKey]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setPinned(null); setHover(null); }
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); window.clearTimeout(closeTimer.current); };
  }, []);

  const shown = pinned ?? hover;
  const activeSha = shown?.commit.sha;

  return (
    <section className="card overflow-hidden" aria-label="Commit wall">
      <div className="p-5 sm:p-6 border-b border-line flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="flex items-center gap-2 font-semibold text-fg"><GitCommit className="w-4 h-4 text-accent-ink" aria-hidden="true" /> Commit wall</h3>
          <p className="text-sm text-muted mt-1">
            {view === 'wall' ? 'Hover, focus or tap a block for details. Taller means more lines changed.' : 'Your latest commits, newest first.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Filter by message quality" className="inline-flex p-1 rounded-full bg-raised border border-line">
            {(['all', 'clear', 'vague', 'uninformative'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                aria-pressed={filter === f}
                className={`min-h-[36px] px-3 rounded-full text-xs capitalize transition-colors ${filter === f ? 'bg-accent text-white font-medium' : 'text-muted hover:text-fg'}`}
              >
                {f} <span className="num opacity-70">{counts[f]}</span>
              </button>
            ))}
          </div>
          <div role="group" aria-label="View" className="inline-flex p-1 rounded-full bg-raised border border-line">
            {([['wall', LayoutGrid, '3D wall'], ['list', List, 'List']] as const).map(([v, Icon, label]) => (
              <button key={v} onClick={() => setView(v)} aria-pressed={view === v} aria-label={label} className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${view === v ? 'bg-accent text-white' : 'text-muted hover:text-fg'}`}>
                <Icon className="w-4 h-4" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {view === 'wall' ? (
        <>
          <div className="cw-stage" key={boardKey}>
            <div className="cw-plane">
              {items.slice(0, MAX_BLOCKS).map(({ commit, kind, lines }, i) => (
                <div
                  key={`${commit.sha}-${i}`}
                  role="button"
                  tabIndex={0}
                  className="cw-cell"
                  data-dim={filter !== 'all' && filter !== kind}
                  data-flat={lines === null}
                  data-active={activeSha === commit.sha}
                  style={{ ['--h0' as string]: `calc(var(--s) * ${pillarHeight(lines).toFixed(2)})`, ['--c' as string]: KIND_COLOR[kind], ['--i' as string]: i }}
                  aria-label={`Commit ${commit.sha.slice(0, 7)}: ${firstLine(commit.message)}. ${KIND_LABEL[kind]} message. Press Enter to pin details.`}
                  aria-describedby={activeSha === commit.sha ? cardId : undefined}
                  onPointerEnter={(e) => show(commit, e.clientX, e.clientY)}
                  onPointerLeave={scheduleClose}
                  onFocus={(e) => { const r = e.currentTarget.getBoundingClientRect(); show(commit, r.left + r.width / 2, r.top); }}
                  onBlur={scheduleClose}
                  onClick={(e) => togglePin(commit, e.clientX, e.clientY)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      const r = e.currentTarget.getBoundingClientRect();
                      togglePin(commit, r.left + r.width / 2, r.top);
                    }
                  }}
                >
                  <i className="cw-left" /><i className="cw-front" /><i className="cw-top" />
                </div>
              ))}
            </div>
          </div>
          <div className="px-5 sm:px-6 py-4 border-t border-line flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
            {(['clear', 'vague', 'uninformative'] as const).map((k) => (
              <span key={k} className="inline-flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: KIND_COLOR[k] }} />{KIND_LABEL[k]}</span>
            ))}
            <span className="inline-flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-sm border border-dashed border-faint" />No diff stats yet</span>
            <span className="ml-auto text-faint">Showing {Math.min(items.length, MAX_BLOCKS)} of {items.length}, newest first</span>
          </div>
        </>
      ) : (
        <div className="relative overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Commit list</caption>
            <thead>
              <tr className="text-xs text-faint border-b border-line">
                <th scope="col" className="font-medium px-5 py-3">SHA</th>
                <th scope="col" className="font-medium px-3 py-3">Message</th>
                <th scope="col" className="font-medium px-3 py-3">Quality</th>
                <th scope="col" className="font-medium px-3 py-3 whitespace-nowrap">Date</th>
                <th scope="col" className="font-medium px-5 py-3 text-right">Lines</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.filter((i) => filter === 'all' || i.kind === filter).slice(0, listCount).map(({ commit, kind }) => (
                <tr key={commit.sha + commit.author.date} className="hover:bg-raised/60 transition-colors">
                  <td className="num px-5 py-3 text-accent-ink">{commit.sha.slice(0, 7)}</td>
                  <td className="px-3 py-3 max-w-[340px] truncate text-fg">{firstLine(commit.message)}</td>
                  <td className="px-3 py-3"><span className="inline-flex items-center gap-1.5 text-xs" style={{ color: KIND_COLOR[kind] }}><span className="w-1.5 h-1.5 rounded-full" style={{ background: KIND_COLOR[kind] }} />{KIND_LABEL[kind]}</span></td>
                  <td className="px-3 py-3 text-muted whitespace-nowrap">{new Date(commit.author.date).toLocaleDateString()}</td>
                  <td className="num px-5 py-3 text-right whitespace-nowrap">{commit.stats ? <><span className="text-good">+{commit.stats.additions}</span> <span className="text-bad">-{commit.stats.deletions}</span></> : <span className="text-faint">n/a</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {items.length > listCount && (
            <div className="p-4 text-center border-t border-line">
              <button onClick={() => setListCount((n) => n + 20)} className="btn btn-ghost">Show more</button>
            </div>
          )}
        </div>
      )}

      <AnimatePresence>
        {shown && view === 'wall' && (
          <CommitCard key={shown.commit.sha} id={cardId} target={shown} pinned={Boolean(pinned)} onClose={() => setPinned(null)} onEnter={cancelClose} onLeave={scheduleClose} />
        )}
      </AnimatePresence>
    </section>
  );
}
