import { useEffect, useState } from 'react';
import { Check, Laptop, Moon, RotateCcw, Sun } from 'lucide-react';
import { useSettings, type Accent, type Effects, type ThemeMode, type Typography } from '../../lib/settings';
import { getHealth } from '../../lib/api';
import { SectionHeader } from '../ui/SectionHeader';

const THEMES: { id: ThemeMode; label: string; icon: typeof Sun; bg: string; fg: string }[] = [
  { id: 'dark', label: 'Dark', icon: Moon, bg: '#05070d', fg: '#eef2f8' },
  { id: 'light', label: 'Light', icon: Sun, bg: '#f5f6fa', fg: '#0b1220' },
  { id: 'system', label: 'System', icon: Laptop, bg: 'linear-gradient(90deg,#05070d 50%,#f5f6fa 50%)', fg: '#8a94a8' },
];
const ACCENTS: { id: Accent; label: string; color: string }[] = [
  { id: 'cobalt', label: 'Cobalt', color: '#3b6cf5' },
  { id: 'emerald', label: 'Emerald', color: '#0b8a68' },
  { id: 'violet', label: 'Violet', color: '#7357e8' },
  { id: 'rose', label: 'Rose', color: '#d6336c' },
];
const EFFECTS: { id: Effects; label: string; text: string }[] = [
  { id: 'full', label: 'Full', text: 'Sharpest visuals, 60 fps animation. Best on a powerful GPU.' },
  { id: 'balanced', label: 'Balanced', text: 'Smooth and light. Animation capped near 30 fps. Recommended.' },
  { id: 'off', label: 'Off', text: 'No decorative animation. Lowest CPU and battery use.' },
];
const TYPES: { id: Typography; label: string; text: string; sample: string }[] = [
  { id: 'editorial', label: 'Editorial', text: 'Sans-serif body with elegant serif italic accent words.', sample: 'finally explained' },
  { id: 'clean', label: 'Clean', text: 'One sans-serif family everywhere. Most neutral and readable.', sample: 'finally explained' },
];
const SHORTCUTS = [['Ctrl / Cmd + K', 'Search commits and pages'], ['Esc', 'Close dialogs and pinned commit cards'], ['Tab', 'Move between commit blocks, then Enter to pin']];

export function SettingsPage() {
  const { theme, accent, effects, typography, effectiveEffects, update } = useSettings();
  const [health, setHealth] = useState<{ ai: string; version: string } | null>(null);

  useEffect(() => { getHealth().then(setHealth).catch(() => setHealth(null)); }, []);

  return (
    <div className="max-w-3xl">
      <SectionHeader eyebrow="Settings" title="Make it" accent="yours" description="Saved in this browser only. Nothing here is sent to the server." />

      <div className="space-y-6">
        <section className="card p-6" aria-labelledby="set-theme">
          <h3 id="set-theme" className="font-semibold text-fg mb-1">Appearance</h3>
          <p className="text-sm text-muted mb-5">System follows your device and changes automatically.</p>
          <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-3">
            {THEMES.map((t) => (
              <button key={t.id} role="radio" aria-checked={theme === t.id} onClick={() => update({ theme: t.id })} className={`rounded-xl border p-3 text-left transition-colors ${theme === t.id ? 'border-accent bg-accent/10' : 'border-line hover:border-line-strong'}`}>
                <span className="block h-14 rounded-lg border border-line mb-3 relative overflow-hidden" style={{ background: t.bg }}>
                  <span className="absolute left-2 top-2 h-1.5 w-8 rounded-full" style={{ background: t.fg, opacity: 0.8 }} />
                  <span className="absolute left-2 top-5 h-1.5 w-12 rounded-full" style={{ background: t.fg, opacity: 0.35 }} />
                </span>
                <span className="flex items-center gap-2 text-sm text-fg min-h-[24px]"><t.icon className="w-4 h-4" aria-hidden="true" />{t.label}{theme === t.id && <Check className="w-4 h-4 ml-auto text-accent-ink" aria-hidden="true" />}</span>
              </button>
            ))}
          </div>

          <p className="text-sm font-medium text-fg mt-7 mb-3">Accent colour</p>
          <div role="radiogroup" aria-label="Accent colour" className="flex flex-wrap gap-3">
            {ACCENTS.map((a) => (
              <button key={a.id} role="radio" aria-checked={accent === a.id} onClick={() => update({ accent: a.id })} className={`flex items-center gap-2.5 rounded-full border pl-2 pr-4 min-h-[44px] text-sm transition-colors ${accent === a.id ? 'border-accent bg-accent/10 text-fg' : 'border-line text-muted hover:text-fg'}`}>
                <span className="w-7 h-7 rounded-full flex items-center justify-center" style={{ background: a.color }}>{accent === a.id && <Check className="w-4 h-4 text-white" aria-hidden="true" />}</span>{a.label}
              </button>
            ))}
          </div>
        </section>

        <section className="card p-6" aria-labelledby="set-type">
          <h3 id="set-type" className="font-semibold text-fg mb-1">Typography</h3>
          <p className="text-sm text-muted mb-5">Choose how headings look. Body text stays in Geist either way.</p>
          <div role="radiogroup" aria-label="Typography" className="grid sm:grid-cols-2 gap-3">
            {TYPES.map((t) => (
              <button key={t.id} role="radio" aria-checked={typography === t.id} onClick={() => update({ typography: t.id })} className={`text-left rounded-xl border p-4 transition-colors ${typography === t.id ? 'border-accent bg-accent/10' : 'border-line hover:border-line-strong'}`}>
                <span className="block text-2xl text-fg leading-tight tracking-tight font-semibold">Commits, <span className="font-accent italic text-accent-ink" style={t.id === 'clean' ? { fontFamily: 'var(--font-sans)', fontStyle: 'normal', fontWeight: 600 } : { fontFamily: 'var(--font-accent)', fontStyle: 'italic', fontWeight: 400 }}>{t.sample}</span></span>
                <span className="block mt-3 text-sm font-medium text-fg">{t.label}</span>
                <span className="block text-sm text-muted">{t.text}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="card p-6" aria-labelledby="set-fx">
          <h3 id="set-fx" className="font-semibold text-fg mb-1">Motion and performance</h3>
          <p className="text-sm text-muted mb-5">Controls the hero wave, floating commits and background dots.{effectiveEffects !== effects && ' Your device asks for reduced motion, so effects are off.'}</p>
          <div role="radiogroup" aria-label="Effects level" className="space-y-2">
            {EFFECTS.map((e) => (
              <button key={e.id} role="radio" aria-checked={effects === e.id} onClick={() => update({ effects: e.id })} className={`w-full text-left rounded-xl border p-4 min-h-[64px] flex items-start gap-3 transition-colors ${effects === e.id ? 'border-accent bg-accent/10' : 'border-line hover:border-line-strong'}`}>
                <span className={`mt-0.5 w-4 h-4 rounded-full border-2 shrink-0 ${effects === e.id ? 'border-accent bg-accent shadow-[inset_0_0_0_3px_var(--surface)]' : 'border-faint'}`} aria-hidden="true" />
                <span><span className="block text-sm font-medium text-fg">{e.label}</span><span className="block text-sm text-muted">{e.text}</span></span>
              </button>
            ))}
          </div>
        </section>

        <section className="card p-6" aria-labelledby="set-sys">
          <h3 id="set-sys" className="font-semibold text-fg mb-4">System</h3>
          <dl className="grid grid-cols-2 gap-y-3 text-sm">
            <dt className="text-muted">Server</dt><dd className="text-fg">{health ? <><span className="text-good">Online</span> <span className="num text-faint">v{health.version}</span></> : <span className="text-bad">Not reachable</span>}</dd>
            <dt className="text-muted">AI layer</dt><dd className="text-fg">{health ? (health.ai.startsWith('gemini') ? `Gemini (${health.ai.slice(7)})` : 'Rule-based (no API key set)') : 'Unknown'}</dd>
          </dl>
          <h4 className="text-sm font-medium text-fg mt-6 mb-3">Keyboard shortcuts</h4>
          <dl className="space-y-2">
            {SHORTCUTS.map(([k, d]) => <div key={k} className="flex items-center justify-between gap-4 text-sm"><dt className="text-muted">{d}</dt><dd><kbd className="num rounded-md border border-line-strong bg-raised px-2 py-1 text-xs text-fg">{k}</kbd></dd></div>)}
          </dl>
          <button onClick={() => update({ theme: 'system', accent: 'cobalt', effects: 'balanced', typography: 'editorial' })} className="btn btn-ghost mt-6"><RotateCcw className="w-4 h-4" aria-hidden="true" />Reset to defaults</button>
        </section>
      </div>
    </div>
  );
}
