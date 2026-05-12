// src/server/routes/menu.ts
import { Hono } from 'hono';
import { context } from '@devvit/web/server';
import { createPost } from '../core/post';

export const menu = new Hono();

// ── Create Dashboard Post ────────────────────────────────────────
menu.post('/post-create', async (c) => {
  try {
    const post = await createPost();
    return c.json({
      navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${post.id}`,
    }, 200);
  } catch (error) {
    console.error('Error creating dashboard:', error);
    return c.json({ showToast: 'Failed to create ModMind dashboard' }, 400);
  }
});

// ── Log Mod Action ───────────────────────────────────────────────
menu.post('/log-action', async (c) => {
  try {
    const postId = context.postId ?? '';
    const subredditId = context.subredditId ?? '';
    console.log(`ModMind menu log-action: postId=${postId} subredditId=${subredditId}`);

    return c.json({
      showForm: {
        name: 'log-action-form',
        data: { postId, subredditId },
        form: {
          title: 'ModMind: Log Action',
          description: `Recording action for post ${postId}`,
          fields: [
            {
              type: 'string',
              name: 'postId',
              label: 'Post ID (do not edit)',
              defaultValue: postId,
              required: false,
            },
            {
              type: 'string',
              name: 'subredditId',
              label: 'Subreddit ID (do not edit)',
              defaultValue: subredditId,
              required: false,
            },
            {
              type: 'select',
              name: 'action',
              label: 'Action taken',
              options: [
                { label: 'Remove post', value: 'removed' },
                { label: 'Approve post', value: 'approved' },
                { label: 'Ban user', value: 'banned' },
                { label: 'Warn user', value: 'warned' },
                { label: 'No action needed', value: 'ignored' },
              ],
              required: true,
            },
            {
              type: 'select',
              name: 'violationType',
              label: 'Violation type',
              options: [
                { label: 'Spam', value: 'spam' },
                { label: 'Harassment', value: 'harassment' },
                { label: 'Ban Evasion', value: 'ban_evasion' },
                { label: 'Misinformation', value: 'misinformation' },
                { label: 'Self-Promotion', value: 'self_promotion' },
                { label: 'Rule Violation', value: 'rule_violation' },
                { label: 'Other', value: 'other' },
              ],
              required: true,
            },
          ],
        },
      },
    }, 200);
  } catch (error) {
    console.error('Error showing form:', error);
    return c.json({ showToast: 'Failed to open form' }, 400);
  }
});