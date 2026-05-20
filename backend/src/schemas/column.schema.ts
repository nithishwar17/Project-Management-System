import { z } from 'zod';

export const createColumnSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Column name is required').max(50)
  })
});

export const updateColumnSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Column name is required').max(50)
  })
});

export const reorderColumnsSchema = z.object({
  body: z.object({
    columnIds: z.array(z.string()).min(1, 'At least one column is required')
  })
});
