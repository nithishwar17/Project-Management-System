import { Router } from 'express';
import { protect } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  getTasksInColumn,
  createTask,
  getTaskById,
  updateTask,
  deleteTask,
  moveTask,
  assignUser,
  unassignUser,
  createSubtask,
  updateSubtask,
  deleteSubtask
} from '../controllers/task.controller';
import {
  createTaskSchema,
  updateTaskSchema,
  moveTaskSchema,
  assignUserSchema,
  createSubtaskSchema,
  updateSubtaskSchema
} from '../schemas/task.schema';

const router = Router();

// Protect all paths
router.use(protect);

// Tasks specific routes
router.get('/:id', getTaskById);
router.patch('/:id', validate(updateTaskSchema), updateTask);
router.delete('/:id', deleteTask);
router.patch('/:id/move', validate(moveTaskSchema), moveTask);
router.post('/:id/assignees', validate(assignUserSchema), assignUser);
router.delete('/:id/assignees/:userId', unassignUser);
router.post('/:id/subtasks', validate(createSubtaskSchema), createSubtask);

// Subtask paths
router.patch('/subtasks/:id', validate(updateSubtaskSchema), updateSubtask);
router.delete('/subtasks/:id', deleteSubtask);

// Columns tasks sub-router (mounted as /api/columns/:id/tasks)
export const columnTaskRouter = Router({ mergeParams: true });
columnTaskRouter.use(protect);
columnTaskRouter.get('/', getTasksInColumn);
columnTaskRouter.post('/', validate(createTaskSchema), createTask);

export default router;
