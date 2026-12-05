import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowDown, Check, Database, Layers, Lock, Monitor, X } from 'lucide-react';
import { useSettings } from '../../lib/settings';
import { SectionHeader } from '../ui/SectionHeader';

interface Node { id: string; name: string; summary: string; files: string[]; endpoints?: string[]; notes: string[] }
interface Tier { id: string; label: string; role: string; icon: typeof Layers; nodes: Node[] }

/** Mirrors the real folders: routes/ (presentation), services/ (business logic), db/ + routes/github.js (data). */
const TIERS: Tier[] = [
  {
    id: 'presentation', label: 'Presentation layer', role: 'REST API and React dashboard', icon: Monitor,
    nodes: [
      { id: 'api', name: 'REST API', summary: 'Thin Express routes. They validate input, call a service and return JSON. No analysis logic lives here.', files: ['server.js', 'routes/*.js'], endpoints: ['POST /api/analyze', 'POST /api/analytics/process', 'POST /api/ml/cluster', 'POST /api/gemini/chat', 'POST /api/reports/export', 'GET /api/auth/status'], notes: ['Helmet security headers and a strict CSP', 'Per-route rate limits', 'CSRF header plus same-origin check on every POST'] },
      { id: 'ui', name: 'React dashboard', summary: 'Vite, React, TypeScript and Chart.js. It shows what the server computed and never recomputes metrics itself.', files: ['frontend/src/**'], notes: ['Dark, light and system themes', 'Effects level: full, balanced, off', 'Respects reduced-motion'] },
    ],
  },
  {
    id: 'logic', label: 'Business logic layer', role: 'Three explainable layers', icon: Layers,
    nodes: [
      { id: 'l1', name: 'Layer 1: analytics', summary: 'Deterministic maths: heatmap, peak window, streaks, sessions, burstiness, diff buckets, language mix and the 100-point score. Same input, same output.', files: ['services/analytics.js'], notes: ['Independent of the server timezone', 'Quiet weeks filled with zeros so gaps are detectable', 'Tested with node:test'] },
      { id: 'l2', name: 'Layer 2: K-Means', summary: 'A thin Python scikit-learn service trains k = 4 centroids and the elbow curve. Node matches your feature vector to the nearest centroid. Z-scores flag crunch weeks and gaps.', files: ['ml_service/cluster.py', 'ml_service/predict.py', 'services/ml.js'], notes: ['Falls back to identical built-in centroids if Python is missing', 'Confidence is the margin to the runner-up centroid', 'Tested with pytest'] },
      { id: 'l3', name: 'Layer 3: Gemini Flash', summary: 'Grades commit messages and words advice. The model only chooses from the list of computed metrics. Evidence text is rebuilt on the server from the real value.', files: ['services/gemini.js', 'services/coach.js', 'services/recommendations.js'], endpoints: ['POST /api/gemini/rubric', 'POST /api/gemini/recommendations'], notes: ['Key stays on the server, sent in a header', 'Output validated as JSON before use', 'Commit text is treated as untrusted (prompt injection)', 'Rule-based fallback when no key or on any failure'] },
    ],
  },
  {
    id: 'data', label: 'Data layer', role: 'GitHub ingestion and metadata cache', icon: Database,
    nodes: [
      { id: 'gh', name: 'GitHub ingestion', summary: 'Paginated REST calls for commit metadata. Only extensions and line counts are kept from the diff. File names and patches are dropped immediately.', files: ['routes/github.js'], endpoints: ['GET /api/github/user/:username', 'GET /api/github/repos/:owner/:repo/commits'], notes: ['Incremental refresh with the since parameter', 'Stops early to stay under 5,000 requests per hour', 'Owner and repo names validated'] },
      { id: 'cache', name: 'Metadata cache', summary: 'Keeps commit metadata so the dashboard loads without calling GitHub again. Private-repository data stays in memory and is never written to disk.', files: ['db/cacheStore.js'], notes: ['Atomic writes, file mode 0600', 'Capped size and expiry', 'Swap-in point for MongoDB'] },
    ],
  },
];

const FLOW = ['Sign in (read-only)', 'Fetch commit metadata', 'Cache it', 'Layer 1 analytics', 'Layer 2 profile', 'Layer 3 advice', 'Dashboard', 'Export report'];

const SECURITY = [
  'Opaque HttpOnly session cookie, rotated at login',
  'GitHub tokens AES-256-GCM encrypted in server memory',
  'OAuth state verified, scope read:user only',
  'Write-capable tokens rejected at connect',
  'CSRF header, origin check and SameSite cookies',
  'Rate limits on every API group',
  'Strict CSP and security headers',
  'All input validated and sanitised',
  'Gemini key never accepted from the browser',
  'AI output validated, evidence rebuilt server-side',
];

export function Architecture() {
  const { effectiveEffects } = useSettings();
  const [selected, setSelected] = useState<Node>(TIERS[1].nodes[0]);
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || effectiveEffects === 'off') return;
    const id = window.setInterval(() => setStep((s) => (s + 1) % FLOW.length), 1700);
    return () => window.clearInterval(id);
  }, [paused, effectiveEffects]);

  return (
    <div className="space-y-12">
      <SectionHeader eyebrow="Architecture" title="Three tiers," accent="three honest layers" description="Select any block to see what it does, which files implement it and how it is protected." />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-3">
          {TIERS.map((tier, ti) => (
            <div key={tier.id}>
              <div className="card p-5">
                <div className="flex items-center gap-3 mb-4">
                  <span className="w-9 h-9 rounded-xl bg-accent/15 text-accent-ink flex items-center justify-center"><tier.icon className="w-[18px] h-[18px]" aria-hidden="true" /></span>
                  <div><h3 className="font-semibold text-fg leading-tight">{tier.label}</h3><p className="text-xs text-faint">{tier.role}</p></div>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {tier.nodes.map((n) => {
                    const active = selected.id === n.id;
                    return (
                      <button key={n.id} onClick={() => setSelected(n)} aria-pressed={active} className={`text-left rounded-xl border p-4 min-h-[88px] transition-all ${active ? 'border-accent bg-accent/10 -translate-y-0.5' : 'border-line bg-raised hover:border-line-strong'}`}>
                        <span className="text-sm font-medium text-fg">{n.name}</span>
                        <span className="block text-xs text-faint mt-1 num">{n.files[0]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              {ti < TIERS.length - 1 && (
                <div className="flex justify-center py-1.5" aria-hidden="true">
                  <svg width="24" height="34" viewBox="0 0 24 34"><line x1="12" y1="0" x2="12" y2="26" stroke="var(--accent)" strokeWidth="2" strokeDasharray="6 6" style={{ animation: 'flow-dash 1s linear infinite' }} /><path d="M6 24l6 8 6-8" fill="var(--accent)" /></svg>
                </div>
              )}
            </div>
          ))}
        </div>

        <aside className="lg:col-span-5 lg:sticky lg:top-24 self-start" aria-live="polite">
          <AnimatePresence mode="wait">
            <motion.div key={selected.id} initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.2 }} className="card p-6 border-accent/30">
              <p className="eyebrow">Selected block</p>
              <h3 className="text-2xl font-semibold text-fg mt-1">{selected.name}</h3>
              <p className="mt-3 text-[15px] text-muted leading-relaxed">{selected.summary}</p>
              <p className="eyebrow mt-6 mb-2">Files</p>
              <div className="flex flex-wrap gap-2">{selected.files.map((f) => <code key={f} className="num rounded-md bg-raised px-2.5 py-1 text-xs text-accent-ink">{f}</code>)}</div>
              {selected.endpoints && (<><p className="eyebrow mt-6 mb-2">Endpoints</p><ul className="space-y-1.5">{selected.endpoints.map((e) => <li key={e} className="num text-xs text-muted">{e}</li>)}</ul></>)}
              <p className="eyebrow mt-6 mb-2">Design notes</p>
              <ul className="space-y-2">{selected.notes.map((n) => <li key={n} className="flex gap-2 text-sm text-muted"><Check className="w-4 h-4 text-good shrink-0 mt-0.5" aria-hidden="true" />{n}</li>)}</ul>
            </motion.div>
          </AnimatePresence>
        </aside>
      </div>

      <section onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)} aria-labelledby="flow-title">
        <h3 id="flow-title" className="font-semibold text-fg mb-4">One request, end to end</h3>
        <ol className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {FLOW.map((label, i) => (
            <li key={label}>
              <button onClick={() => { setStep(i); setPaused(true); }} aria-current={step === i ? 'step' : undefined} className={`w-full h-full text-left rounded-xl border p-3 min-h-[92px] transition-all ${step === i ? 'border-accent bg-accent/10' : step > i ? 'border-line bg-raised' : 'border-line bg-surface'}`}>
                <span className={`num text-xs ${step >= i ? 'text-accent-ink' : 'text-faint'}`}>{String(i + 1).padStart(2, '0')}</span>
                <span className={`block mt-1 text-[13px] leading-snug ${step === i ? 'text-fg font-medium' : 'text-muted'}`}>{label}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid md:grid-cols-2 gap-6">
        <section className="card p-6" aria-labelledby="sec-title">
          <h3 id="sec-title" className="flex items-center gap-2 font-semibold text-fg mb-4"><Lock className="w-4 h-4 text-accent-ink" aria-hidden="true" />Security posture</h3>
          <ul className="space-y-2.5">{SECURITY.map((s) => <li key={s} className="flex gap-2.5 text-sm text-muted"><Check className="w-4 h-4 text-good shrink-0 mt-0.5" aria-hidden="true" />{s}</li>)}</ul>
        </section>
        <section className="card p-6" aria-labelledby="priv-title">
          <h3 id="priv-title" className="font-semibold text-fg mb-4">Privacy boundary</h3>
          <p className="eyebrow mb-2">Stored</p>
          <p className="text-sm text-muted">Commit SHA, author, timestamp, message, number of files, additions, deletions and file extensions.</p>
          <ArrowDown className="w-4 h-4 text-faint my-4" aria-hidden="true" />
          <p className="eyebrow mb-2">Never read or stored</p>
          <ul className="space-y-2">{['Source code and file contents', 'File names and paths', 'Diffs and patches', 'Passwords'].map((s) => <li key={s} className="flex gap-2.5 text-sm text-muted"><X className="w-4 h-4 text-bad shrink-0 mt-0.5" aria-hidden="true" />{s}</li>)}</ul>
        </section>
      </div>
    </div>
  );
}
