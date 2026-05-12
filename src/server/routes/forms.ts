// src/server/routes/forms.ts
import { Hono } from 'hono';
import { context, reddit } from '@devvit/web/server';
import { hashContent, truncate } from '../modmind/utils';
import { saveModAction, clearPostFromClusters } from '../modmind/storage';
import type { ModAction, ModActionType, ViolationType } from '../../shared/api';

export const forms = new Hono();

type LogActionFormValues = {
  action?: string | string[];
  violationType?: string | string[];
  ruleNumber?: number;
  postId?: string;
  subredditId?: string;
};

forms.post('/log-action-form', async (c) => {
  try {
    const body = await c.req.json<LogActionFormValues>();

    console.log(`ModMind Form body: ${JSON.stringify(body)}`);
    console.log(`ModMind Form context: postId=${context.postId} subredditId=${context.subredditId}`);

    // Try context first, then body (data field gets merged into body by Devvit)
    const postId = context.postId ?? body.postId ?? undefined;
    const subredditId = context.subredditId ?? body.subredditId ?? 'unknown';

    console.log(`ModMind Form resolved: postId=${postId} subredditId=${subredditId}`);

    if (!postId) {
      console.log('ModMind Form: no postId found in context or body');
      return c.json(
        { showToast: 'Error: could not find post. Please try again from the post page.' },
        400
      );
    }

    // Handle both string and array from select fields
    const actionRaw = Array.isArray(body.action)
      ? body.action[0]
      : body.action;
    const violationRaw = Array.isArray(body.violationType)
      ? body.violationType[0]
      : body.violationType;

    if (!actionRaw || !violationRaw) {
      return c.json(
        { showToast: 'Please fill in all required fields' },
        400
      );
    }

    // Fetch post title for storage
    let postTitle = postId;
    try {
      const post = await reddit.getPostById(postId);
      postTitle = truncate(post.title ?? postId, 150);
    } catch {
      // Non-fatal — use postId as fallback
    }

    const username = await reddit.getCurrentUsername() ?? 'unknown';

    const modAction: ModAction = {
      postId,
      postTitle,
      contentHash: hashContent(postTitle),
      action: actionRaw as ModActionType,
      violationType: violationRaw as ViolationType,
      ruleNumber: body.ruleNumber,
      modUsername: username,
      subredditId,
      timestamp: Date.now(),
    };

    console.log(`ModMind Form: saving action=${modAction.action} type=${modAction.violationType} mod=${username} postId=${postId}`);

    await saveModAction(subredditId, modAction);
    await clearPostFromClusters(subredditId, postId);

    // Actually remove the post if mod chose removed
    if (modAction.action === 'removed') {
      try {
        await reddit.remove(postId, false);
        console.log(`ModMind Form: post ${postId} removed`);
      } catch (e) {
        console.error('Remove post error (non-fatal):', e);
      }
    }

    console.log('ModMind Form: action logged successfully');

    return c.json(
      { showToast: `ModMind logged: ${modAction.action}. Dashboard updated.` },
      200
    );
  } catch (error) {
    console.error('Form submit error:', error);
    return c.json(
      { showToast: 'Error saving action. Try again.' },
      400
    );
  }
});