import { z } from 'zod';

export const createTaskSchema = z.object({
  body: z.object({
    title: z.string().min(1, 'Task title is required').max(100),
    description: z.string().optional(),
    priority: z.enum(['critical', 'high', 'medium', 'low']).optional(),
    dueDate: z.string().datetime({ precision: 3 }).or(z.string().date()).optional().nullable()
  })
});

export const updateTaskSchema = z.object({
  body: z.object({
    title: z.string().min(1).max(100).optional(),
    description: z.string().optional().nullable(),
    priority: z.enum(['critical', 'high', 'medium', 'low']).optional(),
    dueDate: z.string().optional().nullable(),
    labels: z.array(z.object({
      name: z.string(),
      color: z.string()
    })).optional()
  })
});

export const moveTaskSchema = z.object({
  body: z.object({
    columnId: z.string().min(1, 'Destination columnId is required'),
    order: z.number().int().nonnegative('Order must be non-negative'),
    // Optional array of task IDs in the destination column to easily reorder them
    siblingTaskIds: z.array(z.string()).optional()
  })
});

export const assignUserSchema = z.object({
  body: z.object({
    userId: z.string().min(1, 'UserId is required')
  })
});

export const createSubtaskSchema = z.object({
  body: z.object({
    title: z.string().min(1, 'Subtask title is required').max(100)
  })
});

export const updateSubtaskSchema = z.object({
  body: z.object({
    title: z.string().min(1).optional(),
    done: z.boolean().optional()
  })
});
