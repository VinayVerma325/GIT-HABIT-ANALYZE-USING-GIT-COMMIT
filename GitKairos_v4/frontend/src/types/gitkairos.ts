export type AppTab = 'overview' | 'analytics' | 'ai-coach' | 'reports' | 'architecture' | 'connect' | 'settings';

export interface CommitStats {
  additions: number;
  deletions: number;
  filesChanged: number;
  extensions: string[];
}

export interface CommitMetadata {
  sha: string;
  full_sha?: string;
  author: { name: string; login?: string | null; avatar_url?: string | null; date: string };
  message: string;
  url?: string | null;
  stats?: CommitStats | null;
}

export interface AnalyticsResult {
  totalCommits: number;
  activeDays: number;
  currentStreak: number;
  longestStreak: number;
  heatmap: number[][]; // 7 days (Mon-Sun) x 24 hours
  hourTotals: number[];
  dayTotals: number[];
  peakWindow: string;
  peakWindowPct: number;
  nightRatio: number;
  weekendRatio: number;
  conventionalRatio: number;
  burstiness: number;
  sessionHours: number;
  statsCoverage: number;
  bulkyShare: number;
  sizeBuckets: { atomic: number; moderate: number; bulky: number };
  languageMix: { language: string; count: number; percentage: number }[];
  weeklyCounts: number[];
  weekStarts: string[];
  firstCommit: string;
  lastCommit: string;
  scores: {
    overall: number;
    consistency: number;
    messageClarity: number;
    sessionRegularity: number;
    diffSizing: number;
    languageBreadth: number;
  };
}

export interface MlProfile {
  archetype: string;
  profileId: string;
  description: string;
  confidence: number;
  distance: number;
  elbowK: number;
}

export interface AnomalyFlag {
  week: number;
  weekStart: string;
  type: 'crunch' | 'gap';
  count: number;
  zScore: number;
  message: string;
}

export interface MlResult {
  featureVector: number[];
  profile: MlProfile;
  anomalies: AnomalyFlag[];
  elbowSse: number[] | null;
  source: 'python-sklearn' | 'node-fallback';
}

export interface RubricResult {
  source: string;
  grade: string;
  score: number;
  sampleSize: number;
  breakdown: { clear: number; vague: number; uninformative: number };
  rewrites: { before: string; after: string; reason: string }[];
}

export interface Recommendation {
  title: string;
  metric: string;
  value: number;
  evidence: string;
  action: string;
  component: string;
}

export interface RecommendationSet {
  source: string;
  items: Recommendation[];
}

export interface Analysis {
  analytics: AnalyticsResult;
  ml: MlResult;
  rubric: RubricResult;
  recommendations: RecommendationSet;
}

export interface GitHubRepoSummary {
  name: string;
  full_name: string;
  language: string;
  stars: number;
  updated_at: string;
  private: boolean;
}

export interface GitHubUserResult {
  username: string;
  name: string;
  avatar_url: string | null;
  public_repos: number;
  includesPrivate: boolean;
  repos: GitHubRepoSummary[];
}

export interface AuthStatus {
  oauthConfigured: boolean;
  connected: boolean;
  login: string | null;
  avatar: string | null;
  via: 'oauth' | 'token' | null;
  scopes: string[];
}

export interface ReportResult {
  period: 'weekly' | 'monthly';
  generatedAt: string;
  window: { from: string; to: string };
  filename: string;
  markdown: string;
  json: unknown;
}
