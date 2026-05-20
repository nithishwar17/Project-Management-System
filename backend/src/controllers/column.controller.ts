import { Response } from 'express';
import { prisma } from '../config/db';
import { AuthenticatedRequest } from '../middleware/auth';
import { getMembership } from './project.controller';
import { getIO } from '../sockets/socket.manager';

// GET /api/projects/:id/columns
export const getColumns = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id: projectId } = req.params;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const membership = await getMembership(userId, projectId);
    if (!membership) {
      return res.status(403).json({ error: 'Forbidden: You are not a member of this project' });
    }

    const columns = await prisma.column.findMany({
      where: { projectId },
      orderBy: { order: 'asc' },
      include: {
        tasks: {
          orderBy: { order: 'asc' },
          include: {
            assignees: {
              include: {
                user: {
                  select: { id: true, name: true, email: true, avatarUrl: true }
                }
              }
            },
            subtasks: true,
            comments: {
              select: { id: true }
            },
            labels: true
          }
        }
      }
    });

    const formattedColumns = columns.map(col => ({
      ...col,
      tasks: col.tasks.map(task => ({
        ...task,
        assignees: task.assignees.map(a => a.user),
        commentCount: task.comments.length
      }))
    }));

    return res.status(200).json(formattedColumns);
  } catch (error) {
    console.error('Get columns error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// POST /api/projects/:id/columns
export const createColumn = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id: projectId } = req.params;
  const { name } = req.body;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const membership = await getMembership(userId, projectId);
    if (!membership || (membership.role !== 'owner' && membership.role !== 'admin')) {
      return res.status(403).json({ error: 'Forbidden: Admin or Owner role required' });
    }

    // Get max order
    const columns = await prisma.column.findMany({
      where: { projectId },
      select: { order: true }
    });

    const maxOrder = columns.reduce((max, col) => (col.order > max ? col.order : max), -1);

    const column = await prisma.column.create({
      data: {
        name,
        order: maxOrder + 1,
        projectId
      }
    });

    // Notify project room
    const io = getIO();
    io.to(`project_${projectId}`).emit('column_created', column);

    return res.status(201).json(column);
  } catch (error) {
    console.error('Create column error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// PATCH /api/columns/:id
export const updateColumn = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id: columnId } = req.params;
  const { name } = req.body;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const column = await prisma.column.findUnique({ where: { id: columnId } });
    if (!column) return res.status(404).json({ error: 'Column not found' });

    const membership = await getMembership(userId, column.projectId);
    if (!membership || (membership.role !== 'owner' && membership.role !== 'admin')) {
      return res.status(403).json({ error: 'Forbidden: Admin or Owner role required' });
    }

    const updated = await prisma.column.update({
      where: { id: columnId },
      data: { name }
    });

    const io = getIO();
    io.to(`project_${column.projectId}`).emit('column_updated', updated);

    return res.status(200).json(updated);
  } catch (error) {
    console.error('Update column error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// DELETE /api/columns/:id
export const deleteColumn = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id: columnId } = req.params;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const column = await prisma.column.findUnique({ where: { id: columnId } });
    if (!column) return res.status(404).json({ error: 'Column not found' });

    const membership = await getMembership(userId, column.projectId);
    if (!membership || (membership.role !== 'owner' && membership.role !== 'admin')) {
      return res.status(403).json({ error: 'Forbidden: Admin or Owner role required' });
    }

    await prisma.column.delete({ where: { id: columnId } });

    const io = getIO();
    io.to(`project_${column.projectId}`).emit('column_deleted', { columnId, projectId: column.projectId });

    return res.status(200).json({ message: 'Column deleted successfully' });
  } catch (error) {
    console.error('Delete column error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// PATCH /api/projects/:id/columns/reorder
export const reorderColumns = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id: projectId } = req.params;
  const { columnIds } = req.body; // array of column IDs in new order
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const membership = await getMembership(userId, projectId);
    if (!membership) {
      return res.status(403).json({ error: 'Forbidden: Access denied' });
    }

    // Perform updates in transaction
    await prisma.$transaction(
      columnIds.map((id: string, index: number) =>
        prisma.column.update({
          where: { id, projectId },
          data: { order: index }
        })
      )
    );

    const io = getIO();
    io.to(`project_${projectId}`).emit('columns_reordered', { columnIds, projectId });

    return res.status(200).json({ message: 'Columns reordered successfully' });
  } catch (error) {
    console.error('Reorder columns error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
