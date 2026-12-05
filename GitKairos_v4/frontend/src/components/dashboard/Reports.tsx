import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { Check, Clipboard, Download, FileJson, Printer } from 'lucide-react';
import type { CommitMetadata, ReportResult } from '../../types/gitkairos';
import { exportReport, ApiError } from '../../lib/api';
import { SectionHeader } from '../ui/SectionHeader';

/** Tiny markdown renderer for the report preview. Builds React nodes, never raw HTML. */
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\\([\\`*_{}[\]<>#|])|\*\*(.+?)\*\*|_(.+?)_/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    out.push(text.slice(last, m.index));
    out.push(m[1] ? m[1] : m[2] ? <strong key={m.index} className="text-fg font-semibold">{m[2]}</strong> : <em key={m.index}>{m[3]}</em>);
    last = m.index + m[0].length;
  }
  out.push(text.slice(last));
  return out;
}

function Markdown({ source }: { source: string }) {
  const lines = source.split('\n');
  const blocks: ReactNode[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('# ')) blocks.push(<h2 key={i} className="text-2xl font-semibold text-fg mb-4">{inline(line.slice(2))}</h2>);
    else if (line.startsWith('## ')) blocks.push(<h3 key={i} className="text-lg font-semibold text-fg mt-7 mb-3">{inline(line.slice(3))}</h3>);
    else if (line.startsWith('|')) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].startsWith('|')) { if (!/^\|[-| ]+\|$/.test(lines[i])) rows.push(lines[i].split('|').slice(1, -1).map((c) => c.trim())); i++; }
      i--;
      blocks.push(
        <table key={i} className="w-full text-sm my-3"><thead><tr>{rows[0].map((c) => <th key={c} className="text-left font-medium text-faint py-2">{c}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">{rows.slice(1).map((r, ri) => <tr key={ri}>{r.map((c, ci) => <td key={ci} className={`py-2 ${ci ? 'num text-fg' : 'text-muted'}`}>{inline(c)}</td>)}</tr>)}</tbody></table>
      );
    } else if (line.startsWith('- ')) blocks.push(<p key={i} className="text-sm text-muted py-1 pl-4 relative before:content-[''] before:absolute before:left-0 before:top-[0.8em] before:w-1.5 before:h-1.5 before:rounded-full before:bg-accent">{inline(line.slice(2))}</p>);
    else if (/^\d+\. /.test(line)) blocks.push(<p key={i} className="text-sm text-muted py-1.5">{inline(line)}</p>);
    else if (line.trim()) blocks.push(<p key={i} className="text-xs text-faint mt-6">{inline(line)}</p>);
  }
  return <Fragment>{blocks}</Fragment>;
}

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

interface Props { commits: CommitMetadata[]; username: string; repoName: string }

export function Reports({ commits, username, repoName }: Props) {
  const [period, setPeriod] = useState<'weekly' | 'monthly'>('weekly');
  const [report, setReport] = useState<ReportResult | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setError('');
    exportReport(period, commits, username, repoName)
      .then((r) => !cancelled && setReport(r))
      .catch((e) => !cancelled && setError(e instanceof ApiError ? e.message : 'Could not build the report.'));
    return () => { cancelled = true; };
  }, [period, commits, username, repoName]);

  const copy = async () => {
    if (!report) return;
    await navigator.clipboard.writeText(report.markdown);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div>
      <SectionHeader
        eyebrow="Reports"
        title="Weekly and monthly" accent="summaries"
        description="Built on the server from your commit metadata for the window ending at your latest commit. Use them in a portfolio, resume or progress review."
        action={
          <div role="group" aria-label="Report period" className="inline-flex p-1 rounded-full bg-raised border border-line no-print">
            {(['weekly', 'monthly'] as const).map((p) => (
              <button key={p} onClick={() => setPeriod(p)} aria-pressed={period === p} className={`min-h-[40px] px-5 rounded-full text-sm capitalize transition-colors ${period === p ? 'bg-accent text-white font-medium' : 'text-muted hover:text-fg'}`}>{p}</button>
            ))}
          </div>
        }
      />
      {error && <p role="alert" className="card p-4 text-sm text-bad mb-4">{error}</p>}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_260px] gap-6 items-start">
        <article className="card p-6 sm:p-10 min-h-[420px]" aria-busy={!report} aria-live="polite">
          {report ? (
            <>
              <p className="text-xs text-faint mb-5">{report.window.from} to {report.window.to}</p>
              <Markdown source={report.markdown} />
            </>
          ) : !error && <div className="space-y-3">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="skeleton h-5" style={{ width: `${95 - i * 12}%` }} />)}</div>}
        </article>
        <div className="space-y-3 lg:sticky lg:top-24 no-print">
          <button disabled={!report} onClick={() => report && download(report.filename, report.markdown, 'text/markdown')} className="btn btn-primary w-full"><Download className="w-4 h-4" aria-hidden="true" />Download Markdown</button>
          <button disabled={!report} onClick={() => report && download(report.filename.replace(/\.md$/, '.json'), JSON.stringify(report.json, null, 2), 'application/json')} className="btn btn-ghost w-full"><FileJson className="w-4 h-4" aria-hidden="true" />Download JSON</button>
          <button disabled={!report} onClick={copy} className="btn btn-ghost w-full">{copied ? <Check className="w-4 h-4 text-good" aria-hidden="true" /> : <Clipboard className="w-4 h-4" aria-hidden="true" />}{copied ? 'Copied' : 'Copy Markdown'}</button>
          <button disabled={!report} onClick={() => window.print()} className="btn btn-ghost w-full"><Printer className="w-4 h-4" aria-hidden="true" />Print or save PDF</button>
        </div>
      </div>
    </div>
  );
}
