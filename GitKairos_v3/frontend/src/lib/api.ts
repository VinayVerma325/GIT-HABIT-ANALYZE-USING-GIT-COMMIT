import type {
  Analysis, AuthStatus, CommitMetadata, GitHubUserResult, ReportResult,
} from '../types/gitkairos';

/** Error with a message that is safe to show to the user. */
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const tzOffsetHours = () => -new Date().getTimezoneOffset() / 60;

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let resp: Response;
  try {
    resp = await fetch(path, {
      credentials: 'same-origin',
      ...init,
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        'X-Requested-With': 'gitkairos', // required by the server for POST (CSRF defence)
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError('Cannot reach the GitKairos server. Start it with "npm start" in the backend folder.', 0);
  }
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new ApiError(data.error || `Request failed (${resp.status})`, resp.status);
  return data as T;
}

const post = <T>(path: string, body: unknown) => request<T>(path, { method: 'POST', body: JSON.stringify(body) });

/** Runs all three layers on the server (Layer 1 analytics, Layer 2 profile, Layer 3 grading and advice). */
export const analyzeCommits = (commits: CommitMetadata[]) =>
  post<Analysis>('/api/analyze', { commits, tzOffsetHours: tzOffsetHours() });

export const fetchUserRepos = (username: string) =>
  request<GitHubUserResult>(`/api/github/user/${encodeURIComponent(username)}`);

export async function fetchRepoCommits(fullName: string, refresh = false): Promise<CommitMetadata[]> {
  const [owner, repo] = fullName.split('/');
  const q = new URLSearchParams({ months: '12', max: '300', ...(refresh ? { refresh: 'true' } : {}) });
  const data = await request<{ commits: CommitMetadata[] }>(
    `/api/github/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?${q}`
  );
  return data.commits;
}

export const askKai = (question: string) => post<{ reply: string; source: string }>('/api/gemini/chat', { question });

export const exportReport = (period: 'weekly' | 'monthly', commits: CommitMetadata[], username: string, repository: string) =>
  post<ReportResult>('/api/reports/export', { period, commits, username, repository, tzOffsetHours: tzOffsetHours() });

export const getAuthStatus = () => request<AuthStatus>('/api/auth/status');
export const connectToken = (token: string) => post<AuthStatus & { connected: boolean }>('/api/auth/token', { token });
export const revokeAccess = () => post<{ revoked: boolean; grantRevoked: boolean; note?: string }>('/api/auth/revoke', {});
export const getHealth = () => request<{ status: string; ai: string; version: string }>('/api/health');
