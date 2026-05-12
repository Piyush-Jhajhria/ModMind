// src/server/modmind/storage.ts
import { redis } from '@devvit/web/server';
import type { ModAction, QueueCluster, DailyStats, ModStats, ViolationType } from '../../shared/api';
import { getDateKey, getRecentDateKeys } from './utils';

function expiresIn(seconds: number): Date {
  return new Date(Date.now() + seconds * 1000);
}

const NINETY_DAYS_S = 90 * 24 * 60 * 60;
const ONE_DAY_S = 24 * 60 * 60;
const SEVEN_DAYS_S = 7 * 24 * 60 * 60;

// ── Mod Actions ──────────────────────────────────────────────────

export async function saveModAction(
  subredditId: string,
  action: ModAction
): Promise<void> {
  const key = `mod_actions:${subredditId}:${getDateKey()}`;
  let actions: ModAction[] = [];
  try {
    const raw = await redis.get(key);
    if (raw) actions = JSON.parse(raw);
  } catch {}
  actions.push(action);
  await redis.set(key, JSON.stringify(actions), {
    expiration: expiresIn(NINETY_DAYS_S),
  });
  await savePrecedent(subredditId, action);
  await updateModStats(subredditId, action);
}

// ── Precedents ───────────────────────────────────────────────────

async function savePrecedent(
  subredditId: string,
  action: ModAction
): Promise<void> {
  const key = `precedent:${subredditId}:${action.contentHash}`;
  let history: ModAction[] = [];
  try {
    const raw = await redis.get(key);
    if (raw) history = JSON.parse(raw);
  } catch {}
  history.unshift(action);
  if (history.length > 10) history = history.slice(0, 10);
  await redis.set(key, JSON.stringify(history), {
    expiration: expiresIn(NINETY_DAYS_S),
  });
}

export async function getPrecedents(
  subredditId: string,
  contentHash: string
): Promise<ModAction[]> {
  const key = `precedent:${subredditId}:${contentHash}`;
  try {
    const raw = await redis.get(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

// ── Queue Clusters ───────────────────────────────────────────────

export async function addToCluster(
  subredditId: string,
  postId: string,
  violationType: ViolationType,
  severity: 'low' | 'medium' | 'high'
): Promise<void> {
  const key = `clusters:${subredditId}`;
  let clusters: QueueCluster[] = [];
  try {
    const raw = await redis.get(key);
    if (raw) clusters = JSON.parse(raw);
  } catch {}

  const existing = clusters.find(c => c.violationType === violationType);
  if (existing) {
    existing.count += 1;
    if (!existing.postIds.includes(postId)) existing.postIds.push(postId);
    existing.latestTimestamp = Date.now();
    if (severity === 'high') existing.severity = 'high';
    else if (severity === 'medium' && existing.severity === 'low') {
      existing.severity = 'medium';
    }
  } else {
    clusters.push({
      violationType,
      severity,
      count: 1,
      postIds: [postId],
      latestTimestamp: Date.now(),
    });
  }

  const sevScore = { high: 3, medium: 2, low: 1 };
  clusters.sort(
    (a, b) =>
      sevScore[b.severity] - sevScore[a.severity] || b.count - a.count
  );

  await redis.set(key, JSON.stringify(clusters), {
    expiration: expiresIn(ONE_DAY_S),
  });
}

export async function getClusters(
  subredditId: string
): Promise<QueueCluster[]> {
  const key = `clusters:${subredditId}`;
  try {
    const raw = await redis.get(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function clearPostFromClusters(
  subredditId: string,
  postId: string
): Promise<void> {
  const key = `clusters:${subredditId}`;
  try {
    const raw = await redis.get(key);
    if (!raw) return;
    let clusters: QueueCluster[] = JSON.parse(raw);
    clusters = clusters
      .map(c => ({
        ...c,
        postIds: c.postIds.filter(id => id !== postId),
        count: c.postIds.filter(id => id !== postId).length,
      }))
      .filter(c => c.count > 0);
    await redis.set(key, JSON.stringify(clusters), {
      expiration: expiresIn(ONE_DAY_S),
    });
  } catch {}
}

// ── Daily Stats ──────────────────────────────────────────────────

export async function incrementDailyStats(
  subredditId: string,
  violationType: ViolationType
): Promise<void> {
  const key = `daily_stats:${subredditId}:${getDateKey()}`;
  let stats: DailyStats = {
    date: getDateKey(),
    totalReports: 0,
    byType: {
      spam: 0,
      harassment: 0,
      ban_evasion: 0,
      misinformation: 0,
      self_promotion: 0,
      rule_violation: 0,
      other: 0,
    },
    actionsLogged: 0,
  };
  try {
    const raw = await redis.get(key);
    if (raw) stats = JSON.parse(raw);
  } catch {}
  stats.totalReports += 1;
  stats.byType[violationType] = (stats.byType[violationType] ?? 0) + 1;
  await redis.set(key, JSON.stringify(stats), {
    expiration: expiresIn(NINETY_DAYS_S),
  });
}

export async function getRecentDailyStats(
  subredditId: string,
  days = 7
): Promise<DailyStats[]> {
  const dateKeys = getRecentDateKeys(days);
  const results: DailyStats[] = [];
  for (const date of dateKeys) {
    try {
      const raw = await redis.get(`daily_stats:${subredditId}:${date}`);
      if (raw) results.push(JSON.parse(raw));
    } catch {}
  }
  return results.sort((a, b) => a.date.localeCompare(b.date));
}

// ── Mod Stats ────────────────────────────────────────────────────

async function updateModStats(
  subredditId: string,
  action: ModAction
): Promise<void> {
  const key = `mod_stats:${subredditId}:${action.modUsername}`;
  let stats: ModStats = {
    modUsername: action.modUsername,
    actionsThisWeek: 0,
    removalCount: 0,
    approvalCount: 0,
    banCount: 0,
  };
  try {
    const raw = await redis.get(key);
    if (raw) stats = JSON.parse(raw);
  } catch {}

  stats.actionsThisWeek += 1;
  if (action.action === 'removed') stats.removalCount += 1;
  if (action.action === 'approved') stats.approvalCount += 1;
  if (action.action === 'banned') stats.banCount += 1;

  await redis.set(key, JSON.stringify(stats), {
    expiration: expiresIn(SEVEN_DAYS_S),
  });

  // Track this mod in active mods list so dashboard can find them
  const modsKey = `active_mods:${subredditId}`;
  let activeMods: string[] = [];
  try {
    const raw = await redis.get(modsKey);
    if (raw) activeMods = JSON.parse(raw);
  } catch {}
  if (!activeMods.includes(action.modUsername)) {
    activeMods.push(action.modUsername);
    await redis.set(modsKey, JSON.stringify(activeMods), {
      expiration: expiresIn(SEVEN_DAYS_S),
    });
  }
}

export async function getActiveModUsernames(
  subredditId: string
): Promise<string[]> {
  const modsKey = `active_mods:${subredditId}`;
  try {
    const raw = await redis.get(modsKey);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function getAllModStats(
  subredditId: string,
  modUsernames: string[]
): Promise<ModStats[]> {
  // Merge provided usernames with active mods from Redis
  // so we never miss a mod who logged an action
  const activeFromRedis = await getActiveModUsernames(subredditId);
  const allUsernames = [...new Set([...modUsernames, ...activeFromRedis])];

  const results: ModStats[] = [];
  for (const username of allUsernames) {
    try {
      const raw = await redis.get(`mod_stats:${subredditId}:${username}`);
      if (raw) results.push(JSON.parse(raw));
    } catch {}
  }
  return results.sort((a, b) => b.actionsThisWeek - a.actionsThisWeek);
}