import { z } from 'zod';

export const createCommentSchema = z.object({
  body: z.object({
    body: z.string().min(1, 'Comment body is required')
  })
});

export const updateCommentSchema = z.object({
  body: z.object({
    body: z.string().min(1, 'Comment body is required')
  })
});

export const toggleReactionSchema = z.object({
  body: z.object({
    emoji: z.string().min(1, 'Emoji is required')
  })
});
