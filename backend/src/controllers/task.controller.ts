import { Response } from 'express';
import { prisma } from '../config/db';
import { AuthenticatedRequest } from '../middleware/auth';
import { getMembership } from './project.controller';
import { getIO } from '../sockets/socket.manager';

// GET /api/columns/:id/tasks
export const getTasksInColumn = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id: columnId } = req.params;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const column = await prisma.column.findUnique({ where: { id: columnId } });
    if (!column) return res.status(404).json({ error: 'Column not found' });

    const membership = await getMembership(userId, column.projectId);
    if (!membership) return res.status(403).json({ error: 'Forbidden: Access denied' });

    const tasks = await prisma.task.findMany({
      where: { columnId },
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
        comments: { select: { id: true } },
        labels: true
      }
    });

    const formattedTasks = tasks.map(t => ({
      ...t,
      assignees: t.assignees.map(a => a.user),
      commentCount: t.comments.length
    }));

    return res.status(200).json(formattedTasks);
  } catch (error) {
    console.error('Get tasks error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// POST /api/columns/:id/tasks
export const createTask = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id: columnId } = req.params;
  const { title, description, priority, dueDate } = req.body;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const column = await prisma.column.findUnique({ where: { id: columnId } });
    if (!column) return res.status(404).json({ error: 'Column not found' });

    const membership = await getMembership(userId, column.projectId);
    if (!membership) return res.status(403).json({ error: 'Forbidden: Access denied' });

    // Get max order
    const tasks = await prisma.task.findMany({
      where: { columnId },
      select: { order: true }
    });

    const maxOrder = tasks.reduce((max, t) => (t.order > max ? t.order : max), -1);

    const task = await prisma.$transaction(async (tx) => {
      const t = await tx.task.create({
        data: {
          title,
          description,
          priority: priority || 'medium',
          dueDate: dueDate ? new Date(dueDate) : null,
          order: maxOrder + 1,
          columnId
        },
        include: {
          assignees: true,
          subtasks: true,
          labels: true
        }
      });

      // Log activity
      await tx.activity.create({
        data: {
          action: 'create_task',
          meta: JSON.stringify({ taskTitle: title }),
          actorId: userId,
          taskId: t.id,
          projectId: column.projectId
        }
      });

      return t;
    });

    const io = getIO();
    io.to(`project_${column.projectId}`).emit('task_created', {
      ...task,
      assignees: [],
      commentCount: 0
    });

    return res.status(201).json({
      ...task,
      assignees: [],
      commentCount: 0
    });
  } catch (error) {
    console.error('Create task error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// GET /api/tasks/:id
export const getTaskById = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id: taskId } = req.params;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: {
        column: true,
        assignees: {
          include: {
            user: {
              select: { id: true, name: true, email: true, avatarUrl: true }
            }
          }
        },
        subtasks: true,
        comments: {
          orderBy: { createdAt: 'desc' },
          include: {
            author: {
              select: { id: true, name: true, email: true, avatarUrl: true }
            }
          }
        },
        labels: true,
        activities: {
          orderBy: { createdAt: 'desc' },
          include: {
            actor: {
              select: { id: true, name: true, avatarUrl: true }
            }
          }
        }
      }
    });

    if (!task) return res.status(404).json({ error: 'Task not found' });

    const membership = await getMembership(userId, task.column.projectId);
    if (!membership) return res.status(403).json({ error: 'Forbidden: Access denied' });

    const formattedTask = {
      ...task,
      projectId: task.column.projectId,
      assignees: task.assignees.map(a => a.user),
      commentCount: task.comments.length,
      comments: task.comments.map(c => ({
        ...c,
        reactions: typeof c.reactions === 'string' ? JSON.parse(c.reactions) : c.reactions
      }))
    };

    return res.status(200).json(formattedTask);
  } catch (error) {
    console.error('Get task detail error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// PATCH /api/tasks/:id
export const updateTask = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id: taskId } = req.params;
  const { title, description, priority, dueDate, labels } = req.body;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: { column: true }
    });
    if (!task) return res.status(404).json({ error: 'Task not found' });

    const membership = await getMembership(userId, task.column.projectId);
    if (!membership) return res.status(403).json({ error: 'Forbidden: Access denied' });

    const updated = await prisma.$transaction(async (tx) => {
      // Manage labels if provided
      let labelConnects = undefined;
      if (labels) {
        // Disconnect existing labels first
        await tx.task.update({
          where: { id: taskId },
          data: { labels: { set: [] } }
        });

        // Ensure labels exist, then connect
        const labelObjs = await Promise.all(
          labels.map(async (lbl: { name: string; color: string }) => {
            return tx.label.upsert({
              where: { id: `${lbl.name}_${lbl.color}`.replace(/\s+/g, '_') }, // unique constraint fallback or just create
              create: {
                id: `${lbl.name}_${lbl.color}`.replace(/\s+/g, '_'),
                name: lbl.name,
                color: lbl.color
              },
              update: {}
            });
          })
        );
        labelConnects = { connect: labelObjs.map(l => ({ id: l.id })) };
      }

      const t = await tx.task.update({
        where: { id: taskId },
        data: {
          title,
          description: description === null ? null : description,
          priority,
          dueDate: dueDate === null ? null : dueDate ? new Date(dueDate) : undefined,
          labels: labelConnects
        },
        include: {
          assignees: {
            include: {
              user: {
                select: { id: true, name: true, email: true, avatarUrl: true }
              }
            }
          },
          subtasks: true,
          labels: true
        }
      });

      // Check differences for activity log
      const changes: string[] = [];
      if (title && title !== task.title) changes.push(`renamed task to "${title}"`);
      if (priority && priority !== task.priority) changes.push(`changed priority to ${priority}`);
      
      if (changes.length > 0) {
        await tx.activity.create({
          data: {
            action: 'update_task',
            meta: JSON.stringify({ message: `${req.user?.name} ${changes.join(', ')}` }),
            actorId: userId,
            taskId,
            projectId: task.column.projectId
          }
        });
      }

      return t;
    });

    const formattedTask = {
      ...updated,
      assignees: updated.assignees.map(a => a.user),
      projectId: task.column.projectId
    };

    const io = getIO();
    io.to(`project_${task.column.projectId}`).emit('task_updated', {
      taskId,
      changes: formattedTask
    });

    return res.status(200).json(formattedTask);
  } catch (error) {
    console.error('Update task error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// DELETE /api/tasks/:id
export const deleteTask = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id: taskId } = req.params;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: { column: true }
    });
    if (!task) return res.status(404).json({ error: 'Task not found' });

    const membership = await getMembership(userId, task.column.projectId);
    if (!membership || (membership.role !== 'owner' && membership.role !== 'admin')) {
      return res.status(403).json({ error: 'Forbidden: Admin or Owner role required to delete tasks' });
    }

    await prisma.$transaction(async (tx) => {
      // Delete task
      await tx.task.delete({ where: { id: taskId } });

      // Activity log
      await tx.activity.create({
        data: {
          action: 'delete_task',
          meta: JSON.stringify({ taskTitle: task.title }),
          actorId: userId,
          projectId: task.column.projectId
        }
      });
    });

    const io = getIO();
    io.to(`project_${task.column.projectId}`).emit('task_deleted', {
      taskId,
      columnId: task.columnId,
      projectId: task.column.projectId
    });

    return res.status(200).json({ message: 'Task deleted successfully' });
  } catch (error) {
    console.error('Delete task error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// PATCH /api/tasks/:id/move
export const moveTask = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id: taskId } = req.params;
  const { columnId, order, siblingTaskIds } = req.body;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: { column: true }
    });
    if (!task) return res.status(404).json({ error: 'Task not found' });

    const targetColumn = await prisma.column.findUnique({ where: { id: columnId } });
    if (!targetColumn) return res.status(404).json({ error: 'Target column not found' });

    const membership = await getMembership(userId, task.column.projectId);
    if (!membership) return res.status(403).json({ error: 'Forbidden: Access denied' });

    const sameProject = task.column.projectId === targetColumn.projectId;
    if (!sameProject) return res.status(400).json({ error: 'Columns must belong to the same project' });

    // Update in transaction
    await prisma.$transaction(async (tx) => {
      // If siblingTaskIds are provided, reorder them all
      if (siblingTaskIds && Array.isArray(siblingTaskIds)) {
        await Promise.all(
          siblingTaskIds.map((id: string, idx: number) => {
            if (id === taskId) {
              return tx.task.update({
                where: { id: taskId },
                data: { columnId, order: idx }
              });
            } else {
              return tx.task.update({
                where: { id },
                data: { order: idx }
              });
            }
          })
        );
      } else {
        // Fallback: move task to new position, shift others
        await tx.task.update({
          where: { id: taskId },
          data: { columnId, order }
        });
      }

      // Activity log if moved to another column
      if (task.columnId !== columnId) {
        await tx.activity.create({
          data: {
            action: 'moved_task',
            meta: JSON.stringify({
              taskTitle: task.title,
              fromColumnName: task.column.name,
              toColumnName: targetColumn.name
            }),
            actorId: userId,
            taskId,
            projectId: task.column.projectId
          }
        });
      }
    });

    const io = getIO();
    io.to(`project_${task.column.projectId}`).emit('task_moved', {
      taskId,
      fromColumnId: task.columnId,
      toColumnId: columnId,
      order,
      siblingTaskIds
    });

    return res.status(200).json({ message: 'Task moved successfully' });
  } catch (error) {
    console.error('Move task error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// POST /api/tasks/:id/assignees
export const assignUser = async (req: AuthenticatedRequest, res: Response) => {
  const actorId = req.user?.id;
  const { id: taskId } = req.params;
  const { userId } = req.body;
  if (!actorId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: { column: true }
    });
    if (!task) return res.status(404).json({ error: 'Task not found' });

    const project = await prisma.project.findUnique({ where: { id: task.column.projectId } });
    if (!project) return res.status(404).json({ error: 'Project not found' });

    const actorMembership = await getMembership(actorId, project.id);
    if (!actorMembership) return res.status(403).json({ error: 'Forbidden: Access denied' });

    const targetMembership = await getMembership(userId, project.id);
    if (!targetMembership) return res.status(400).json({ error: 'Assigned user must be a member of the project' });

    // Try finding existing assignee
    const existing = await prisma.taskAssignee.findUnique({
      where: {
        taskId_userId: { taskId, userId }
      }
    });

    if (existing) {
      return res.status(400).json({ error: 'User is already assigned to this task' });
    }

    const result = await prisma.$transaction(async (tx) => {
      const assignee = await tx.taskAssignee.create({
        data: { taskId, userId },
        include: {
          user: {
            select: { id: true, name: true, email: true, avatarUrl: true }
          }
        }
      });

      // Notification to assigned user (if not the actor itself)
      let notification = null;
      if (userId !== actorId) {
        notification = await tx.notification.create({
          data: {
            userId,
            type: 'assigned',
            message: `${req.user?.name} assigned you to the task "${task.title}"`,
            link: `/projects/${project.id}?task=${taskId}`
          }
        });
      }

      // Log activity
      await tx.activity.create({
        data: {
          action: 'assigned_user',
          meta: JSON.stringify({ assigneeName: assignee.user.name, taskTitle: task.title }),
          actorId: actorId,
          taskId,
          projectId: project.id
        }
      });

      return { assignee, notification };
    });

    const io = getIO();
    // Notify room of changes
    io.to(`project_${project.id}`).emit('task_assignee_added', {
      taskId,
      user: result.assignee.user
    });

    if (result.notification) {
      io.emit('notification_new', {
        userId,
        notification: result.notification
      });
    }

    return res.status(200).json(result.assignee.user);
  } catch (error) {
    console.error('Assign user error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// DELETE /api/tasks/:id/assignees/:userId
export const unassignUser = async (req: AuthenticatedRequest, res: Response) => {
  const actorId = req.user?.id;
  const { id: taskId, userId } = req.params;
  if (!actorId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: { column: true }
    });
    if (!task) return res.status(404).json({ error: 'Task not found' });

    const actorMembership = await getMembership(actorId, task.column.projectId);
    if (!actorMembership) return res.status(403).json({ error: 'Forbidden: Access denied' });

    const targetUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!targetUser) return res.status(404).json({ error: 'User not found' });

    await prisma.$transaction(async (tx) => {
      await tx.taskAssignee.delete({
        where: {
          taskId_userId: { taskId, userId }
        }
      });

      // Log activity
      await tx.activity.create({
        data: {
          action: 'unassigned_user',
          meta: JSON.stringify({ assigneeName: targetUser.name, taskTitle: task.title }),
          actorId,
          taskId,
          projectId: task.column.projectId
        }
      });
    });

    const io = getIO();
    io.to(`project_${task.column.projectId}`).emit('task_assignee_removed', {
      taskId,
      userId
    });

    return res.status(200).json({ message: 'User unassigned successfully' });
  } catch (error) {
    console.error('Unassign user error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// POST /api/tasks/:id/subtasks
export const createSubtask = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id: taskId } = req.params;
  const { title } = req.body;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: { column: true }
    });
    if (!task) return res.status(404).json({ error: 'Task not found' });

    const membership = await getMembership(userId, task.column.projectId);
    if (!membership) return res.status(403).json({ error: 'Forbidden: Access denied' });

    const subtask = await prisma.subtask.create({
      data: {
        title,
        taskId
      }
    });

    const io = getIO();
    io.to(`project_${task.column.projectId}`).emit('subtask_created', { taskId, subtask });

    return res.status(201).json(subtask);
  } catch (error) {
    console.error('Create subtask error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// PATCH /api/subtasks/:id
export const updateSubtask = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id: subtaskId } = req.params;
  const { title, done } = req.body;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const subtask = await prisma.subtask.findUnique({
      where: { id: subtaskId },
      include: {
        task: {
          include: { column: true }
        }
      }
    });
    if (!subtask) return res.status(404).json({ error: 'Subtask not found' });

    const membership = await getMembership(userId, subtask.task.column.projectId);
    if (!membership) return res.status(403).json({ error: 'Forbidden: Access denied' });

    const updated = await prisma.subtask.update({
      where: { id: subtaskId },
      data: { title, done }
    });

    const io = getIO();
    io.to(`project_${subtask.task.column.projectId}`).emit('subtask_updated', {
      taskId: subtask.taskId,
      subtask: updated
    });

    return res.status(200).json(updated);
  } catch (error) {
    console.error('Update subtask error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// DELETE /api/subtasks/:id
export const deleteSubtask = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id: subtaskId } = req.params;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const subtask = await prisma.subtask.findUnique({
      where: { id: subtaskId },
      include: {
        task: {
          include: { column: true }
        }
      }
    });
    if (!subtask) return res.status(404).json({ error: 'Subtask not found' });

    const membership = await getMembership(userId, subtask.task.column.projectId);
    if (!membership) return res.status(403).json({ error: 'Forbidden: Access denied' });

    await prisma.subtask.delete({ where: { id: subtaskId } });

    const io = getIO();
    io.to(`project_${subtask.task.column.projectId}`).emit('subtask_deleted', {
      taskId: subtask.taskId,
      subtaskId
    });

    return res.status(200).json({ message: 'Subtask deleted successfully' });
  } catch (error) {
    console.error('Delete subtask error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
