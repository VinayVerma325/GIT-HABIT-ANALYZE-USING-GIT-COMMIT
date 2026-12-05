import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Check, Loader2 } from 'lucide-react';
import { DEMO_COMMITS } from './data/demoDataset';
import type { Analysis, AppTab, CommitMetadata } from './types/gitkairos';
import { analyzeCommits, ApiError, fetchRepoCommits } from './lib/api';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { CommandSearch } from './components/layout/CommandSearch';
import { Hero } from './components/hero/Hero';
import { Story } from './components/dashboard/Story';
import { Reveal } from './components/ui/Reveal';
import { SectionHeader } from './components/ui/SectionHeader';
import { SmoothScroll } from './lib/smoothScroll';
import { useSettings } from './lib/settings';
import { ScorePanel } from './components/dashboard/ScorePanel';
import { CommitWall } from './components/dashboard/CommitWall';
import { Heatmap } from './components/dashboard/Heatmap';
const Charts = lazy(() => import('./components/dashboard/Charts').then((m) => ({ default: m.Charts })));
const AiCoach = lazy(() => import('./components/dashboard/AiCoach').then((m) => ({ default: m.AiCoach })));
const Reports = lazy(() => import('./components/dashboard/Reports').then((m) => ({ default: m.Reports })));
const Architecture = lazy(() => import('./components/dashboard/Architecture').then((m) => ({ default: m.Architecture })));
const ConnectPage = lazy(() => import('./components/pages/ConnectPage').then((m) => ({ default: m.ConnectPage })));
const SettingsPage = lazy(() => import('./components/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));

const TABS: AppTab[] = ['overview', 'analytics', 'ai-coach', 'reports', 'architecture', 'connect', 'settings'];
const tabFromHash = (): AppTab => {
  const h = window.location.hash.replace('#', '') as AppTab;
  return TABS.includes(h) ? h : 'overview';
};

const OAUTH_MESSAGES: Record<string, string> = {
  success: 'Signed in with GitHub',
  error: 'GitHub sign-in failed. Try again.',
  denied: 'GitHub sign-in was cancelled.',
  unconfigured: 'GitHub sign-in is not configured on this server.',
};

export function App() {
  const { effectiveEffects } = useSettings();
  const [tab, setTab] = useState<AppTab>(tabFromHash);
  const [commits, setCommits] = useState<CommitMetadata[]>(DEMO_COMMITS);
  const [owner, setOwner] = useState('sample-dev');
  const [repoName, setRepoName] = useState('sample-dev/sample-project');
  const [isLive, setIsLive] = useState(false);
  const [boardKey, setBoardKey] = useState(0);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyRepo, setBusyRepo] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const go = useCallback((next: AppTab) => {
    setTab(next);
    window.history.replaceState(null, '', `#${next}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Back/forward buttons and manual hash edits
  useEffect(() => {
    const onHash = () => setTab(tabFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Result of the GitHub OAuth redirect (?auth=success|error|denied|unconfigured)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const status = params.get('auth');
    if (!status) return;
    notify(OAUTH_MESSAGES[status] ?? 'GitHub sign-in finished');
    window.history.replaceState(null, '', `${window.location.pathname}#connect`);
    setTab('connect');
  }, [notify]);

  // Whenever the commits change, the server runs Layers 1 to 3
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    analyzeCommits(commits)
      .then((result) => !cancelled && setAnalysis(result))
      .catch((e) => !cancelled && setError(e instanceof ApiError ? e.message : 'Analysis failed.'))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [commits]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const analyzeRepo = async (fullName: string, user: string) => {
    setBusyRepo(fullName);
    try {
      const fetched = await fetchRepoCommits(fullName);
      if (!fetched.length) return notify('No commits found in the last 12 months.');
      setOwner(user);
      setRepoName(fullName);
      setIsLive(true);
      setCommits(fetched);
      setBoardKey((k) => k + 1);
      go('overview');
      notify(`Analysing ${fetched.length} commits from ${fullName}`);
    } catch (e) {
      notify(e instanceof ApiError ? e.message : 'Could not fetch this repository.');
    } finally {
      setBusyRepo(null);
    }
  };

  const useSample = () => {
    setOwner('sample-dev');
    setRepoName('sample-dev/sample-project');
    setIsLive(false);
    setCommits(DEMO_COMMITS);
    setBoardKey((k) => k + 1);
    go('overview');
    notify('Loaded the sample dataset');
  };

  const StatusBar = () => (
    <div className="flex flex-wrap items-center gap-3 mb-6 min-h-8" aria-live="polite">
      {loading && <span className="inline-flex items-center gap-2 rounded-full glass px-3 py-1.5 text-xs text-muted"><Loader2 className="w-3.5 h-3.5 animate-spin text-accent-ink" aria-hidden="true" />Running the three layers</span>}
      {!isLive && !loading && tab === 'overview' && <span className="rounded-full glass px-3 py-1.5 text-xs text-muted">Showing a sample dataset. Connect a repository to see your own habits.</span>}
    </div>
  );
  const ErrorBanner = () => (
    <div role="alert" className="card p-5 mb-6 flex items-start gap-3 border-bad/40">
      <AlertCircle className="w-5 h-5 text-bad shrink-0 mt-0.5" aria-hidden="true" />
      <div className="flex-1"><p className="text-sm text-fg font-medium">Analysis unavailable</p><p className="text-sm text-muted mt-1">{error}</p></div>
      <button onClick={() => setCommits([...commits])} className="btn btn-ghost !min-h-[40px]">Retry</button>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col">
      <SmoothScroll enabled={effectiveEffects !== 'off'} />
      <div className="ambient" aria-hidden="true" />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:btn focus:btn-primary">Skip to content</a>
      <Navbar activeTab={tab} onTabChange={go} repoLabel={isLive ? repoName.split('/')[1] : 'Sample data'} isLive={isLive} onOpenSearch={() => setSearchOpen(true)} />

      <main id="main" className="flex-1">
        {tab === 'overview' ? (
          <>
            <Hero analysis={analysis} commits={commits} boardKey={`${repoName}-${boardKey}`} onConnect={() => go('connect')} onExplore={() => document.getElementById('board')?.scrollIntoView({ behavior: 'smooth' })} />
            <Story analysis={analysis} onNavigate={go} />
            <section id="board" className="max-w-[1280px] mx-auto px-4 sm:px-8 pb-10 scroll-mt-24">
              <Reveal><SectionHeader eyebrow="Your data" title="Your habits," accent="at a glance" description="Hover, focus or tap any commit block to see its details. The wall rises again whenever you analyse a new repository." /></Reveal>
              <StatusBar />
              {error && <ErrorBanner />}
              {analysis ? (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <div className="lg:col-span-5"><ScorePanel analytics={analysis.analytics} ml={analysis.ml} /></div>
                    <div className="lg:col-span-7"><CommitWall commits={commits} boardKey={`${repoName}-${boardKey}`} /></div>
                  </div>
                  <Heatmap analytics={analysis.analytics} />
                </div>
              ) : <div className="skeleton h-[560px]" aria-hidden="true" />}
            </section>
            <section className="max-w-[1280px] mx-auto px-4 sm:px-8 pt-16">
              <Reveal>
                <div className="card p-10 sm:p-16 text-center">
                  <h2 className="text-4xl sm:text-6xl font-semibold tracking-[-0.035em] leading-[1.02]">Ready for <span className="font-accent italic text-accent-ink text-[1.08em]">your own</span> history?</h2>
                  <p className="mt-5 text-muted text-lg max-w-xl mx-auto">Connect a repository in under a minute. Read-only, revocable, and your code is never touched.</p>
                  <button onClick={() => go('connect')} className="btn btn-primary !min-h-[56px] !px-8 mt-9">Connect a repository</button>
                </div>
              </Reveal>
            </section>
          </>
        ) : (
          <div className="max-w-[1280px] mx-auto px-4 sm:px-8 pt-32 sm:pt-40">
            <StatusBar />
            {error && <ErrorBanner />}
            <AnimatePresence mode="wait">
              <motion.div key={tab} initial={{ opacity: 0, y: 16, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0 }} transition={{ duration: 0.28 }}>
                <Suspense fallback={<div className="skeleton h-96" aria-busy="true" />}>
                  {tab === 'analytics' && (analysis ? <div className="space-y-6"><SectionHeader eyebrow="Analytics" title="Your rhythm," accent="in detail" description="When you commit, how big your commits are and which languages you touch." /><Heatmap analytics={analysis.analytics} /><Charts analytics={analysis.analytics} ml={analysis.ml} /></div> : <div className="skeleton h-96" />)}
                  {tab === 'ai-coach' && <AiCoach analysis={analysis} loading={loading} />}
                  {tab === 'reports' && <Reports commits={commits} username={owner} repoName={repoName} />}
                  {tab === 'architecture' && <Architecture />}
                  {tab === 'connect' && <ConnectPage busyRepo={busyRepo} onAnalyze={analyzeRepo} onUseSample={useSample} notify={notify} />}
                  {tab === 'settings' && <SettingsPage />}
                </Suspense>
              </motion.div>
            </AnimatePresence>
          </div>
        )}
      </main>

      <Footer onNavigate={go} />
      <CommandSearch open={searchOpen} onClose={() => setSearchOpen(false)} commits={commits} onNavigate={go} />

      <AnimatePresence>
        {toast && (
          <motion.div role="status" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }} className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] rounded-full bg-fg text-bg px-5 py-3 text-sm font-medium shadow-2xl flex items-center gap-2.5">
            <Check className="w-4 h-4 text-good shrink-0" aria-hidden="true" /><span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
