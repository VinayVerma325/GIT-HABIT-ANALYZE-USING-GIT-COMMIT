import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Github, KeyRound, Loader2, Lock, LogOut, Search, Star, User, X } from 'lucide-react';
import type { AuthStatus, GitHubUserResult } from '../../types/gitkairos';
import { ApiError, connectToken, fetchUserRepos, getAuthStatus, revokeAccess } from '../../lib/api';
import { SectionHeader } from '../ui/SectionHeader';

type Method = 'public' | 'oauth' | 'token';

interface Props {
  busyRepo: string | null;
  onAnalyze: (fullName: string, owner: string) => void;
  onUseSample: () => void;
  notify: (message: string) => void;
}

const FETCHED = ['Commit SHA and author', 'Timestamp and commit message', 'Number of files changed', 'Lines added and deleted', 'File extensions (for language mix)'];
const NEVER = ['Source code or file contents', 'File names and paths', 'Diffs and patches', 'Your GitHub password'];

export function ConnectPage({ busyRepo, onAnalyze, onUseSample, notify }: Props) {
  const [method, setMethod] = useState<Method>('public');
  const [auth, setAuth] = useState<AuthStatus | null>(null);
  const [username, setUsername] = useState('');
  const [token, setToken] = useState('');
  const [result, setResult] = useState<GitHubUserResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadRepos = useCallback(async (user: string) => {
    setLoading(true);
    setError('');
    try {
      setResult(await fetchUserRepos(user));
    } catch (e) {
      setResult(null);
      setError(e instanceof ApiError ? e.message : 'Could not load repositories.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    getAuthStatus().then((s) => { setAuth(s); if (s.connected && s.login) loadRepos(s.login); }).catch(() => undefined);
  }, [loadRepos]);

  const submitToken = async () => {
    setLoading(true);
    setError('');
    try {
      const s = await connectToken(token);
      setToken(''); // the token never stays in the page
      setAuth({ oauthConfigured: auth?.oauthConfigured ?? false, connected: true, login: s.login, avatar: s.avatar, via: s.via, scopes: s.scopes });
      notify(`Connected as @${s.login}`);
      if (s.login) await loadRepos(s.login);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not connect.');
      setLoading(false);
    }
  };

  const revoke = async () => {
    const r = await revokeAccess().catch(() => null);
    setAuth((a) => (a ? { ...a, connected: false, login: null, avatar: null, via: null, scopes: [] } : a));
    setResult(null);
    notify(r?.note ?? (r?.grantRevoked ? 'Access revoked at GitHub' : 'Access removed'));
  };

  const methods: { id: Method; label: string; icon: typeof User }[] = [
    { id: 'public', label: 'Public username', icon: User },
    { id: 'oauth', label: 'GitHub sign-in', icon: Github },
    { id: 'token', label: 'Read-only token', icon: KeyRound },
  ];

  return (
    <div>
      <SectionHeader eyebrow="Connect" title="Bring your" accent="commit history" description="Three steps: choose how GitKairos may read GitHub, pick a repository, watch it analyse. Access is read-only and you can revoke it at any time." />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          {auth?.connected && (
            <div className="card p-4 flex items-center gap-4 border-good/30">
              {auth.avatar ? <img src={auth.avatar} alt="" width={40} height={40} className="w-10 h-10 rounded-full" /> : <span className="w-10 h-10 rounded-full bg-raised" />}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-fg">Connected as @{auth.login}</p>
                <p className="text-xs text-faint">via {auth.via === 'oauth' ? 'GitHub sign-in' : 'read-only token'}. Token is held on the server, encrypted.</p>
              </div>
              <button onClick={revoke} className="btn btn-ghost !min-h-[40px]"><LogOut className="w-4 h-4" aria-hidden="true" />Revoke</button>
            </div>
          )}

          <div className="card p-5 sm:p-6">
            <p className="eyebrow mb-3">Step 1 · How should we read GitHub?</p>
            <div role="tablist" aria-label="Connection method" className="grid grid-cols-3 gap-2 mb-6">
              {methods.map((m) => (
                <button key={m.id} role="tab" aria-selected={method === m.id} onClick={() => { setMethod(m.id); setError(''); }} className={`rounded-xl border p-3 min-h-[72px] flex flex-col items-center justify-center gap-1.5 text-xs sm:text-sm transition-colors ${method === m.id ? 'border-accent bg-accent/10 text-fg' : 'border-line bg-raised text-muted hover:text-fg'}`}>
                  <m.icon className="w-[18px] h-[18px]" aria-hidden="true" />{m.label}
                </button>
              ))}
            </div>

            {method === 'public' && (
              <form onSubmit={(e) => { e.preventDefault(); if (username.trim()) loadRepos(username.trim()); }} className="flex gap-2">
                <label htmlFor="gh-user" className="sr-only">GitHub username</label>
                <input id="gh-user" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="GitHub username, e.g. octocat" autoComplete="off" spellCheck={false} maxLength={39} className="flex-1 min-h-[48px] rounded-xl bg-raised border border-line px-4 text-fg placeholder:text-faint outline-none focus:border-accent" />
                <button type="submit" disabled={loading || !username.trim()} className="btn btn-primary"><Search className="w-4 h-4" aria-hidden="true" />Find repos</button>
              </form>
            )}
            {method === 'oauth' && (
              <div>
                <p className="text-sm text-muted mb-4">Sign in with GitHub. GitKairos asks for <code className="num text-accent-ink">read:user</code> only. Public repositories need no extra permission.</p>
                {auth?.oauthConfigured ? (
                  <a href="/api/auth/github" className="btn btn-primary"><Github className="w-4 h-4" aria-hidden="true" />Continue with GitHub</a>
                ) : (
                  <p className="rounded-xl bg-raised p-4 text-sm text-muted">GitHub sign-in is not set up on this server. Add <code className="num text-accent-ink">GITHUB_CLIENT_ID</code> and <code className="num text-accent-ink">GITHUB_CLIENT_SECRET</code> to <code className="num">backend/.env</code>, or use a username or token instead.</p>
                )}
              </div>
            )}
            {method === 'token' && (
              <form onSubmit={(e) => { e.preventDefault(); submitToken(); }}>
                <p className="text-sm text-muted mb-4">For private repositories. Create a <strong className="text-fg font-medium">fine-grained token</strong> with read-only access, or a classic token with no scopes. Tokens that can write are rejected.</p>
                <div className="flex gap-2">
                  <label htmlFor="gh-token" className="sr-only">GitHub token</label>
                  <input id="gh-token" type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="github_pat_..." autoComplete="off" spellCheck={false} className="flex-1 min-h-[48px] rounded-xl bg-raised border border-line px-4 num text-fg placeholder:text-faint outline-none focus:border-accent" />
                  <button type="submit" disabled={loading || token.length < 20} className="btn btn-primary"><Lock className="w-4 h-4" aria-hidden="true" />Connect</button>
                </div>
              </form>
            )}
            {error && <p role="alert" className="mt-4 text-sm text-bad">{error}</p>}
          </div>

          <div className="card p-5 sm:p-6" aria-live="polite">
            <p className="eyebrow mb-4">Step 2 · Pick a repository</p>
            {loading && !result ? (
              <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-16" />)}</div>
            ) : result ? (
              <>
                <div className="flex items-center gap-3 mb-4">
                  {result.avatar_url && <img src={result.avatar_url} alt="" width={36} height={36} className="w-9 h-9 rounded-full" />}
                  <p className="text-sm text-fg font-medium">{result.name} <span className="text-faint font-normal">@{result.username}</span></p>
                </div>
                <ul className="grid sm:grid-cols-2 gap-3">
                  {result.repos.map((r) => {
                    const busy = busyRepo === r.full_name;
                    return (
                      <li key={r.full_name}>
                        <button onClick={() => onAnalyze(r.full_name, result.username)} disabled={Boolean(busyRepo)} className="w-full text-left rounded-xl border border-line bg-raised hover:border-accent p-4 min-h-[84px] transition-colors disabled:opacity-60">
                          <span className="flex items-center gap-2 text-sm font-medium text-fg">{r.private && <Lock className="w-3.5 h-3.5 text-warn" aria-label="Private" />}<span className="truncate">{r.name}</span>{busy && <Loader2 className="w-4 h-4 animate-spin ml-auto text-accent-ink" aria-label="Analysing" />}</span>
                          <span className="mt-2 flex items-center gap-3 text-xs text-faint"><span>{r.language}</span><span className="inline-flex items-center gap-1"><Star className="w-3 h-3" aria-hidden="true" />{r.stars}</span></span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {result.repos.length === 0 && <p className="text-sm text-faint">No public repositories found for this account.</p>}
              </>
            ) : (
              <p className="text-sm text-faint">Choose a method above to list repositories.</p>
            )}
          </div>

          <button onClick={onUseSample} className="btn btn-ghost w-full sm:w-auto">Use the sample dataset instead</button>
        </div>

        <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-4" aria-label="What GitKairos reads">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card p-6">
            <h3 className="font-semibold text-fg mb-1">Privacy ledger</h3>
            <p className="text-sm text-muted mb-5">Exactly what leaves GitHub, and what never does.</p>
            <p className="eyebrow mb-2 !text-good">We read</p>
            <ul className="space-y-2 mb-6">{FETCHED.map((s, i) => <motion.li key={s} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + i * 0.06 }} className="flex gap-2.5 text-sm text-fg"><Check className="w-4 h-4 text-good shrink-0 mt-0.5" aria-hidden="true" />{s}</motion.li>)}</ul>
            <p className="eyebrow mb-2 !text-bad">We never touch</p>
            <ul className="space-y-2">{NEVER.map((s, i) => <motion.li key={s} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 + i * 0.06 }} className="flex gap-2.5 text-sm text-muted"><X className="w-4 h-4 text-bad shrink-0 mt-0.5" aria-hidden="true" />{s}</motion.li>)}</ul>
          </motion.div>
          <div className="card p-6 text-sm text-muted leading-relaxed">
            <h3 className="font-semibold text-fg mb-2">Read-only, revocable</h3>
            Tokens stay on the server, encrypted, and are never sent to your browser. Revoke removes them immediately. After GitHub sign-in the grant is also revoked at GitHub.
          </div>
        </aside>
      </div>
    </div>
  );
}
