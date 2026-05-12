// src/server/routes/triggers.ts
import { Hono } from 'hono';
import type { TriggerResponse } from '@devvit/web/shared';
import { context, reddit } from '@devvit/web/server';
import { classifyContent } from '../modmind/classifier';
import { hashContent, truncate } from '../modmind/utils';
import {
  addToCluster,
  getPrecedents,
  incrementDailyStats,
} from '../modmind/storage';
import { violationLabel } from '../../shared/api';
import { createPost } from '../core/post';

export const triggers = new Hono();

// Devvit 0.12 wraps event data in a nested object
// PostSubmit/PostReport: body.post.id
// CommentReport: body.comment.id
interface DevvitPost {
  id: string;
  title: string;
  selftext: string;
  subredditId: string;
}

interface DevvitComment {
  id: string;
  body: string;
  subredditId: string;
}

interface PostSubmitBody {
  post?: DevvitPost;
  type?: string;
}

interface PostReportBody {
  post?: DevvitPost;
  reason?: string;
  type?: string;
}

interface CommentReportBody {
  comment?: DevvitComment;
  reason?: string;
  type?: string;
}

// ── App Install ──────────────────────────────────────────────────
triggers.post('/on-app-install', async (c) => {
  try {
    const post = await createPost();
    return c.json<TriggerResponse>({
      status: 'success',
      message: `ModMind dashboard created: ${post.id}`,
    }, 200);
  } catch (error) {
    console.error('Error on app install:', error);
    return c.json<TriggerResponse>({
      status: 'error',
      message: 'Install failed',
    }, 400);
  }
});

// ── Post Submitted: proactive detection ──────────────────────────
triggers.post('/on-post-submit', async (c) => {
  try {
    const body = await c.req.json<PostSubmitBody>();

    // postId is nested in body.post.id
    const postId = body.post?.id;
    const title = body.post?.title ?? '';
    const selftext = body.post?.selftext ?? '';
    const subredditId = context.subredditId ?? body.post?.subredditId ?? 'unknown';

    console.log(`ModMind PostSubmit: postId=${postId} title="${title.slice(0, 50)}" subredditId=${subredditId}`);

    if (!postId) {
      return c.json<TriggerResponse>({
        status: 'success',
        message: 'No postId in body.post.id, skipping',
      }, 200);
    }

    const classification = classifyContent(title, selftext, '');
    console.log(`ModMind PostSubmit: classified=${classification.violationType} confidence=${classification.confidence}%`);

    if (classification.confidence >= 50) {
      await addToCluster(
        subredditId,
        postId,
        classification.violationType,
        classification.severity
      );
      await incrementDailyStats(subredditId, classification.violationType);
      console.log(`ModMind: Proactively flagged ${postId} as ${classification.violationType} (${classification.confidence}%)`);
    }

    return c.json<TriggerResponse>({
      status: 'success',
      message: 'Post scanned',
    }, 200);
  } catch (error) {
    console.error('PostSubmit error:', error);
    return c.json<TriggerResponse>({
      status: 'success',
      message: `Handled: ${String(error)}`,
    }, 200);
  }
});

// ── Post Reported ────────────────────────────────────────────────
triggers.post('/on-post-report', async (c) => {
  try {
    const body = await c.req.json<PostReportBody>();

    // postId is nested in body.post.id
    const postId = body.post?.id;
    const title = body.post?.title ?? '';
    const selftext = body.post?.selftext ?? '';
    const subredditId = context.subredditId ?? body.post?.subredditId ?? 'unknown';
    const subredditName = context.subredditName ?? '';

    console.log(`ModMind PostReport: postId=${postId} title="${title.slice(0, 50)}" subredditId=${subredditId}`);

    if (!postId) {
      console.log('ModMind PostReport: no postId found in body.post.id, skipping');
      return c.json<TriggerResponse>({
        status: 'success',
        message: 'No postId found',
      }, 200);
    }

    const classification = classifyContent(
      title,
      selftext,
      body.reason ?? ''
    );

    console.log(`ModMind PostReport: classified=${classification.violationType} confidence=${classification.confidence}% severity=${classification.severity}`);

    await addToCluster(
      subredditId,
      postId,
      classification.violationType,
      classification.severity
    );

    console.log(`ModMind PostReport: cluster updated subredditId=${subredditId} type=${classification.violationType}`);

    await incrementDailyStats(subredditId, classification.violationType);

    // Check precedents
    const contentHash = hashContent(title);
    const precedents = await getPrecedents(subredditId, contentHash);

    if (precedents.length > 0 && subredditName) {
      const last = precedents[0];
      try {
        await reddit.sendPrivateMessage({
          to: `/r/${subredditName}`,
          subject: `ModMind: Precedent found — ${violationLabel(classification.violationType)}`,
          text: [
            `A reported post matches content your team has acted on before.`,
            ``,
            `**New post:** "${truncate(title, 100)}"`,
            `**Detected as:** ${violationLabel(classification.violationType)} (${classification.confidence}% confidence)`,
            ``,
            `**Previous action by u/${last.modUsername}:**`,
            `→ "${truncate(last.postTitle, 100)}"`,
            `→ Action: **${last.action}** on ${new Date(last.timestamp).toDateString()}`,
            ``,
            `Use "ModMind: Log Action" on the post to record your decision.`,
          ].join('\n'),
        });
        console.log('ModMind PostReport: precedent modmail sent');
      } catch (mailErr) {
        console.error('Modmail error (non-fatal):', mailErr);
      }
    }

    return c.json<TriggerResponse>({
      status: 'success',
      message: 'Report processed',
    }, 200);
  } catch (error) {
    console.error('PostReport error:', error);
    return c.json<TriggerResponse>({
      status: 'success',
      message: `Handled: ${String(error)}`,
    }, 200);
  }
});

// ── Comment Reported ─────────────────────────────────────────────
triggers.post('/on-comment-report', async (c) => {
  try {
    const body = await c.req.json<CommentReportBody>();

    // commentId is nested in body.comment.id
    const commentId = body.comment?.id;
    const commentBody = body.comment?.body ?? '';
    const subredditId = context.subredditId ?? body.comment?.subredditId ?? 'unknown';

    console.log(`ModMind CommentReport: commentId=${commentId} subredditId=${subredditId}`);

    if (!commentId) {
      return c.json<TriggerResponse>({
        status: 'success',
        message: 'No commentId in body.comment.id, skipping',
      }, 200);
    }

    const classification = classifyContent(
      '',
      commentBody,
      body.reason ?? ''
    );

    console.log(`ModMind CommentReport: classified=${classification.violationType} confidence=${classification.confidence}%`);

    if (classification.confidence >= 40) {
      await addToCluster(
        subredditId,
        commentId,
        classification.violationType,
        classification.severity
      );
      await incrementDailyStats(subredditId, classification.violationType);
      console.log(`ModMind: Comment cluster updated — ${classification.violationType}`);
    }

    return c.json<TriggerResponse>({
      status: 'success',
      message: 'Comment report processed',
    }, 200);
  } catch (error) {
    console.error('CommentReport error:', error);
    return c.json<TriggerResponse>({
      status: 'success',
      message: `Handled: ${String(error)}`,
    }, 200);
  }
});