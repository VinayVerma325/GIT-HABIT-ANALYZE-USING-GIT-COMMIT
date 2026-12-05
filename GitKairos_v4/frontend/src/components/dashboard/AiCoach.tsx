import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Bot, Send, ShieldCheck, Sparkles } from 'lucide-react';
import type { Analysis } from '../../types/gitkairos';
import { askKai, ApiError } from '../../lib/api';
import { SectionHeader } from '../ui/SectionHeader';

interface Message { role: 'user' | 'kai'; text: string; source?: string }
const PROMPTS = ['When do I commit the most?', 'How clear are my messages?', 'How do I keep a streak?', 'Are my commits too big?'];
const GRADE_COLOR: Record<string, string> = { A: 'var(--good)', B: 'var(--good)', C: 'var(--warn)', D: 'var(--bad)' };

const sourceLabel = (source: string) => (source.startsWith('gemini') ? 'Gemini Flash' : 'Rule-based');

function Chat({ disabled }: { disabled: boolean }) {
  const [messages, setMessages] = useState<Message[]>([{ role: 'kai', text: 'Ask about your nights, messages, streaks, sessions, weekends or commit size. I answer only from the numbers GitKairos computed.' }]);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [messages, pending]);

  const send = async (question: string) => {
    const q = question.trim();
    if (!q || pending || disabled) return;
    setMessages((m) => [...m, { role: 'user', text: q }]);
    setInput('');
    setPending(true);
    try {
      const res = await askKai(q);
      setMessages((m) => [...m, { role: 'kai', text: res.reply, source: res.source }]);
    } catch (err) {
      setMessages((m) => [...m, { role: 'kai', text: err instanceof ApiError ? err.message : 'Something went wrong. Try again.' }]);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="card overflow-hidden flex flex-col h-[560px] border-accent/25 bg-[radial-gradient(ellipse_at_top,color-mix(in_oklab,var(--accent)_14%,transparent),transparent_60%)]">
      <div className="px-5 py-4 border-b border-line flex items-center gap-3">
        <span className="w-9 h-9 rounded-xl bg-accent flex items-center justify-center text-white"><Bot className="w-[18px] h-[18px]" aria-hidden="true" /></span>
        <div>
          <p className="font-semibold text-fg leading-tight">Kai</p>
          <p className="text-xs text-faint">Explainable coding-habit coach</p>
        </div>
      </div>

      <div data-lenis-prevent className="flex-1 overflow-y-auto px-5 py-4 space-y-4" aria-live="polite">
        {messages.map((m, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`flex ${m.role === 'user' ? 'justify-end' : ''}`}>
            <div className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${m.role === 'user' ? 'bg-accent text-white rounded-br-md' : 'bg-raised text-fg rounded-bl-md'}`}>
              {m.text}
              {m.source && <p className="mt-1.5 text-[11px] text-faint">{sourceLabel(m.source)}</p>}
            </div>
          </motion.div>
        ))}
        {pending && <div className="flex"><div className="bg-raised rounded-2xl rounded-bl-md px-4 py-3"><span className="skeleton block h-3 w-24" /></div></div>}
        <div ref={endRef} />
      </div>

      <div className="px-5 pt-3 flex flex-wrap gap-2">
        {PROMPTS.map((p) => (
          <button key={p} onClick={() => send(p)} disabled={pending || disabled} className="rounded-full border border-line-strong px-3 py-1.5 text-xs text-muted hover:text-fg hover:bg-raised transition-colors disabled:opacity-50 min-h-[36px]">{p}</button>
        ))}
      </div>
      <div className="p-4 flex items-center gap-2">
        <label htmlFor="kai-input" className="sr-only">Ask Kai a question</label>
        <input
          id="kai-input"
          value={input}
          maxLength={400}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send(input)}
          placeholder="Ask about your habits..."
          className="flex-1 min-h-[44px] rounded-full bg-raised border border-line px-4 text-sm text-fg placeholder:text-faint outline-none focus:border-accent"
        />
        <button onClick={() => send(input)} disabled={!input.trim() || pending || disabled} aria-label="Send question" className="w-11 h-11 rounded-full bg-accent text-white flex items-center justify-center disabled:opacity-50">
          <Send className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function AiCoach({ analysis, loading }: { analysis: Analysis | null; loading: boolean }) {
  if (!analysis) {
    return <div className="space-y-4" aria-busy={loading}>{[0, 1, 2].map((i) => <div key={i} className="skeleton h-32" />)}</div>;
  }
  const { recommendations: recs, rubric } = analysis;
  const total = rubric.breakdown.clear + rubric.breakdown.vague + rubric.breakdown.uninformative || 1;
  const parts = [
    { label: 'Clear', value: rubric.breakdown.clear, color: 'var(--good)' },
    { label: 'Vague', value: rubric.breakdown.vague, color: 'var(--warn)' },
    { label: 'Uninformative', value: rubric.breakdown.uninformative, color: 'var(--bad)' },
  ];

  return (
    <div className="space-y-10">
      <SectionHeader
        eyebrow="AI Coach · Layer 3"
        title="Advice that" accent="shows its work"
        description="Every tip below cites the exact number it came from. The language model picks the metric and words the advice. It never supplies the evidence."
        action={<span className="inline-flex items-center gap-2 rounded-full border border-line-strong px-3 py-1.5 text-xs text-muted"><Sparkles className="w-3.5 h-3.5 text-accent-ink" aria-hidden="true" />{sourceLabel(recs.source)}</span>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <ol className="lg:col-span-7 space-y-4">
          {recs.items.map((r, i) => (
            <motion.li key={r.metric} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }} className="card p-5 sm:p-6 relative overflow-hidden">
              <span className="absolute left-0 top-0 bottom-0 w-1 bg-accent" aria-hidden="true" />
              <div className="flex items-start gap-4">
                <span className="num w-8 h-8 shrink-0 rounded-lg bg-accent/15 text-accent-ink flex items-center justify-center text-sm font-semibold">{i + 1}</span>
                <div className="min-w-0">
                  <h3 className="text-lg font-semibold text-fg">{r.title}</h3>
                  <p className="mt-2 num text-[13px] text-accent-ink bg-accent/10 rounded-lg px-3 py-2 inline-block">{r.evidence}</p>
                  <p className="mt-3 text-[15px] text-muted leading-relaxed">{r.action}</p>
                  <p className="mt-3 text-xs text-faint inline-flex items-center gap-1.5">Moves <span className="text-muted">{r.component}</span> <ArrowRight className="w-3 h-3" aria-hidden="true" /></p>
                </div>
              </div>
            </motion.li>
          ))}
        </ol>
        <div className="lg:col-span-5 lg:sticky lg:top-24"><Chat disabled={loading} /></div>
      </div>

      <section className="card p-5 sm:p-6" aria-labelledby="mq-title">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div>
            <h3 id="mq-title" className="font-semibold text-fg">Commit message quality</h3>
            <p className="text-sm text-muted mt-1">Graded against Conventional Commits 1.0.0 ({rubric.sampleSize} messages{rubric.sampleSize < analysis.analytics.totalCommits ? ', sampled' : ''}). Source: {sourceLabel(rubric.source)}.</p>
          </div>
          <div className="flex items-baseline gap-2" aria-label={`Grade ${rubric.grade}`}>
            <span className="num text-6xl font-semibold" style={{ color: GRADE_COLOR[rubric.grade] }}>{rubric.grade}</span>
            <span className="text-sm text-faint">grade</span>
          </div>
        </div>
        <div className="mt-5 flex h-3 rounded-full overflow-hidden bg-raised">{parts.map((p) => <span key={p.label} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} />)}</div>
        <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted">{parts.map((p) => <li key={p.label} className="inline-flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: p.color }} />{p.label} <span className="num text-fg">{p.value}%</span></li>)}</ul>

        {rubric.rewrites.length > 0 && (
          <div className="mt-8">
            <h4 className="text-sm font-semibold text-fg mb-3">Suggested rewrites</h4>
            <ul className="space-y-3">
              {rubric.rewrites.map((w, i) => (
                <li key={i} className="rounded-xl bg-raised p-4 text-sm">
                  <p className="num text-bad line-through decoration-bad/50 break-words">{w.before}</p>
                  <p className="num text-good mt-1 break-words">{w.after}</p>
                  <p className="mt-2 text-xs text-muted">{w.reason}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <p className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-5 text-sm text-muted">
        <ShieldCheck className="w-5 h-5 text-good shrink-0 mt-0.5" aria-hidden="true" />
        <span><strong className="text-fg font-medium">Guard rail.</strong> The server computes all metrics in Layers 1 and 2. The model may only choose from that list. Its answer is validated as JSON, and the evidence line above is rebuilt from the real value before you see it.</span>
      </p>
    </div>
  );
}
