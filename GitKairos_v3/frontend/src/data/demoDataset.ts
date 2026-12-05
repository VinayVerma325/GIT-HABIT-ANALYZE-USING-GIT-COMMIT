import type { CommitMetadata } from '../types/gitkairos';

/**
 * Realistic sample commit history used on first load so students & reviewers
 * can explore every Layer 1, Layer 2, and Layer 3 insight immediately without login.
 */
const MESSAGES = [
  'feat(auth): implement read-only GitHub OAuth callback',
  'feat(analytics): compute 24x7 circadian commit heatmap',
  'fix(heatmap): resolve IST timezone offset boundary',
  'wip',
  'refactor(ml): extract K-Means centroids into cluster module',
  'docs(synopsis): update 3-tier layered architecture diagram',
  'ui changes',
  'feat(ui): build ReactBits SpotlightCard KPI overview',
  'fix(gemini): validate strict JSON schema before rendering',
  'perf(cache): cache GitHub REST responses for 10 minutes',
  'test(analytics): add unit tests for streak calculation',
  'update files',
  'feat(reports): export weekly habit summary as markdown',
  'style(theme): refine dark obsidian palette and Geist font',
  'fix',
];

const EXT_SETS = [
  ['.tsx', '.css'],
  ['.ts', '.tsx'],
  ['.js', '.json'],
  ['.py'],
  ['.md'],
  ['.tsx', '.ts', '.css'],
];

function generateDemoCommits(): CommitMetadata[] {
  const commits: CommitMetadata[] = [];
  const baseDate = new Date('2026-11-28T17:30:00Z'); // ~23:00 IST

  // Generate 48 realistic commits across 6 weeks (with a crunch week & quiet gap)
  const dayOffsets = [
    0, 0, 1, 1, 2, 2, 3, 4, 4, 5, 6,
    8, 8, 9, 10, 11, 12, 13,
    15, 15, 15, 16, 16, 16, 17, 17, 18, 19, 19, 20, // crunch surge
    // week gap around days 21-27
    28, 29, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 41, 42, 43,
  ];

  // Hour offsets in UTC so IST (+5.5) lands heavily between 21:00–01:30 plus some morning commits
  const utcHours = [17, 18, 19, 16, 17, 18, 5, 17, 18, 19, 16, 6, 17, 18, 17, 19];

  dayOffsets.forEach((dayBack, idx) => {
    const dt = new Date(baseDate);
    dt.setUTCDate(baseDate.getUTCDate() - dayBack);
    dt.setUTCHours(utcHours[idx % utcHours.length], (idx * 17) % 55, 0, 0);

    const msg = MESSAGES[idx % MESSAGES.length];
    const exts = EXT_SETS[idx % EXT_SETS.length];
    const isBulky = idx % 9 === 0;

    commits.push({
      sha: (0x9a10f0 + idx * 7919).toString(16).slice(0, 7),
      author: {
        name: 'Sample Developer',
        login: 'sample-dev',
        date: dt.toISOString(),
      },
      message: msg,
      stats: {
        additions: isBulky ? 260 + idx * 3 : 18 + (idx % 5) * 9,
        deletions: isBulky ? 95 : 4 + (idx % 4) * 5,
        filesChanged: exts.length,
        extensions: exts,
      },
    });
  });

  return commits;
}

export const DEMO_COMMITS: CommitMetadata[] = generateDemoCommits();
