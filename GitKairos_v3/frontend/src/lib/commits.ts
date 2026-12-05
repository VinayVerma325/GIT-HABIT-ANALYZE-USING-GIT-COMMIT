import type { CommitMetadata } from '../types/gitkairos';

/** Mirrors the server rubric so the commit wall can colour each block without another request. */
const CONVENTIONAL = /^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([a-z0-9-_./]+\))?!?:\s+\S/i;
const GENERIC = /^(wip|fix|fixed|update|updated|test|tests|changes|change|done|stuff|misc|final|commit|\.+)$/i;

export type CommitKind = 'clear' | 'vague' | 'uninformative';

export const firstLine = (message: string) => message.trim().split('\n')[0].trim();

export function commitKind(message: string): CommitKind {
  const line = firstLine(message);
  if (CONVENTIONAL.test(line) && line.length >= 16) return 'clear';
  if (line.length < 12 || GENERIC.test(line)) return 'uninformative';
  return 'vague';
}

export const KIND_LABEL: Record<CommitKind, string> = { clear: 'Clear', vague: 'Vague', uninformative: 'Uninformative' };
export const KIND_COLOR: Record<CommitKind, string> = { clear: 'var(--good)', vague: 'var(--warn)', uninformative: 'var(--bad)' };

export const changedLines = (c: CommitMetadata) => (c.stats ? c.stats.additions + c.stats.deletions : null);

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export const formatDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
