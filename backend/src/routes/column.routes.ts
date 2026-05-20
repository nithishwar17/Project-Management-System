import { Router } from 'express';
import { protect } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  getColumns,
  createColumn,
  updateColumn,
  deleteColumn,
  reorderColumns
} from '../controllers/column.controller';
import { createColumnSchema, updateColumnSchema, reorderColumnsSchema } from '../schemas/column.schema';

const router = Router();

// Secure all routes
router.use(protect);

// Column paths (need column ID)
router.patch('/:id', validate(updateColumnSchema), updateColumn);
router.delete('/:id', deleteColumn);

// Project columns paths (mounted as /api/projects/:id/columns)
export const projectColumnRouter = Router({ mergeParams: true });
projectColumnRouter.use(protect);
projectColumnRouter.get('/', getColumns);
projectColumnRouter.post('/', validate(createColumnSchema), createColumn);
projectColumnRouter.patch('/reorder', validate(reorderColumnsSchema), reorderColumns);

export default router;
