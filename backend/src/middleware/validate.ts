import { Request, Response, NextFunction } from 'express';
import { AnyZodObject, ZodError } from 'zod';

export const validate = (schema: AnyZodObject) => async (req: Request, res: Response, next: NextFunction) => {
  try {
    await schema.parseAsync({
      body: req.body,
      query: req.query,
      params: req.params,
    });
    next();
  } catch (error) {
    if (error instanceof ZodError) {
      return res.status(400).json({
        error: 'Validation error',
        details: error.errors.map(err => ({
          path: err.path.slice(1).join('.'), // Remove the "body", "query" or "params" prefix if needed
          message: err.message
        }))
      });
    }
    return res.status(400).json({ error: 'Invalid request data' });
  }
};
