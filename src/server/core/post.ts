// src/server/core/post.ts
import { reddit } from '@devvit/web/server';

export const createPost = async () => {
  return await reddit.submitCustomPost({
    title: 'ModMind Dashboard — Queue Intelligence',
  });
};
