// src/server/routes/api.ts
import { Hono } from 'hono';
import { context, reddit, redis } from '@devvit/web/server';
import {
  getClusters,
  getRecentDailyStats,
  getAllModStats,
  addToCluster,
  incrementDailyStats,
} from '../modmind/storage';
import type { QueueCluster, DailyStats, ModStats } from '../../shared/api';

type ErrorResponse = { status: 'error'; message: string };

type DashboardResponse = {
  status: 'success';
  clusters: QueueCluster[];
  dailyStats: DailyStats[];
  modStats: ModStats[];
};

export const api = new Hono();

// ── Main dashboard data endpoint ─────────────────────────────────
api.get('/dashboard', async (c) => {
  try {
    const subredditId = context.subredditId;
    if (!subredditId) {
      return c.json<ErrorResponse>(
        { status: 'error', message: 'No subreddit context' },
        400
      );
    }

    // Get mod list from Reddit API (may be empty, that's ok)
    let modUsernames: string[] = [];
    try {
      const mods = await reddit.getSubredditModerators({
        subredditName: context.subredditName ?? '',
      });
      modUsernames = mods
        .map((m: { username: string }) => m.username)
        .slice(0, 20);
    } catch {
      // Non-fatal
    }

    const [clusters, dailyStats, modStats] = await Promise.all([
      getClusters(subredditId),
      getRecentDailyStats(subredditId, 7),
      getAllModStats(subredditId, modUsernames),
    ]);

    return c.json<DashboardResponse>(
      { status: 'success', clusters, dailyStats, modStats },
      200
    );
  } catch (error) {
    console.error('Dashboard API error:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: String(error) },
      400
    );
  }
});

// ── Clear all data (remove before publishing) ─────────────────────
api.post('/clear-data', async (c) => {
  try {
    const subredditId = context.subredditId ?? 'unknown';
    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 86400000)
      .toISOString()
      .split('T')[0];

    await redis.del(`clusters:${subredditId}`);
    await redis.del(`daily_stats:${subredditId}:${today}`);
    await redis.del(`daily_stats:${subredditId}:${yesterday}`);
    await redis.del(`active_mods:${subredditId}`);

    console.log(`ModMind: Cleared all data for ${subredditId}`);
    return c.json({ status: 'success', message: 'Data cleared' }, 200);
  } catch (error) {
    return c.json({ status: 'error', message: String(error) }, 400);
  }
});