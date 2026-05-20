import { Router } from 'express';
import { protect } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  getComments,
  createComment,
  updateComment,
  deleteComment,
  toggleReaction
} from '../controllers/comment.controller';
import { createCommentSchema, updateCommentSchema, toggleReactionSchema } from '../schemas/comment.schema';

const router = Router();

// Secure all paths
router.use(protect);

// Specific comment paths
router.patch('/:id', validate(updateCommentSchema), updateComment);
router.delete('/:id', deleteComment);
router.post('/:id/reactions', validate(toggleReactionSchema), toggleReaction);

// Tasks sub-router (mounted as /api/tasks/:id/comments)
export const taskCommentRouter = Router({ mergeParams: true });
taskCommentRouter.use(protect);
taskCommentRouter.get('/', getComments);
taskCommentRouter.post('/', validate(createCommentSchema), createComment);

export default router;
