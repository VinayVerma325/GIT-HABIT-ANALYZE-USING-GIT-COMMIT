import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';

export type ThemeMode = 'dark' | 'light' | 'system';
export type Accent = 'cobalt' | 'emerald' | 'violet' | 'rose';
export type Effects = 'full' | 'balanced' | 'off';
export type Typography = 'editorial' | 'clean';

interface Settings {
  theme: ThemeMode;
  accent: Accent;
  effects: Effects;
  typography: Typography;
}

interface SettingsContextValue extends Settings {
  resolvedTheme: 'dark' | 'light';
  /** Effects level actually used: the OS "reduce motion" preference always wins. */
  effectiveEffects: Effects;
  update: (patch: Partial<Settings>) => void;
}

const STORAGE_KEY = 'gitkairos.settings';
const DEFAULTS: Settings = { theme: 'system', accent: 'cobalt', effects: 'balanced', typography: 'editorial' };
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

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = resolvedTheme;
    root.dataset.accent = settings.accent;
    root.dataset.effects = effectiveEffects;
    root.dataset.type = settings.typography;
  }, [resolvedTheme, settings.accent, effectiveEffects, settings.typography]);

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

/** Accent text colours, needed by WebGL components that cannot read CSS variables. */
const ACCENT_INK = {
  dark: { cobalt: '#8fb0ff', emerald: '#4fd8ae', violet: '#b9a8ff', rose: '#ff93b3' },
  light: { cobalt: '#2450c8', emerald: '#086b51', violet: '#5b3fd0', rose: '#b02456' },
} as const;
export const accentInk = (theme: 'dark' | 'light', accent: Accent) => ACCENT_INK[theme][accent];
