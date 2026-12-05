import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type ThemeMode = 'dark' | 'light' | 'system';
export type Accent = 'cobalt' | 'emerald' | 'violet' | 'rose';
export type Effects = 'full' | 'balanced' | 'off';

interface Settings {
  theme: ThemeMode;
  accent: Accent;
  effects: Effects;
}

interface SettingsContextValue extends Settings {
  resolvedTheme: 'dark' | 'light';
  /** Effects level actually used: the OS "reduce motion" preference always wins. */
  effectiveEffects: Effects;
  update: (patch: Partial<Settings>) => void;
}

const STORAGE_KEY = 'gitkairos.settings';
const DEFAULTS: Settings = { theme: 'system', accent: 'cobalt', effects: 'balanced' };
const SettingsContext = createContext<SettingsContextValue | null>(null);

function load(): Settings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') };
  } catch {
    return DEFAULTS;
  }
}

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(load);
  const prefersLight = useMediaQuery('(prefers-color-scheme: light)');
  const prefersReduced = useMediaQuery('(prefers-reduced-motion: reduce)');

  const resolvedTheme = settings.theme === 'system' ? (prefersLight ? 'light' : 'dark') : settings.theme;
  const effectiveEffects: Effects = prefersReduced ? 'off' : settings.effects;

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = resolvedTheme;
    root.dataset.accent = settings.accent;
    root.dataset.effects = effectiveEffects;
  }, [resolvedTheme, settings.accent, effectiveEffects]);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // private mode: the setting still applies for this visit
      }
      return next;
    });
  }, []);

  const value = useMemo(() => ({ ...settings, resolvedTheme, effectiveEffects, update }), [settings, resolvedTheme, effectiveEffects, update]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}

/** Reads a CSS variable, e.g. for canvas and Chart.js which cannot use Tailwind classes. */
export const cssVar = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
