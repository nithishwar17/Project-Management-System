import { Response } from 'express';
import { prisma } from '../config/db';
import { AuthenticatedRequest } from '../middleware/auth';
import { getMembership } from './project.controller';
import { getIO } from '../sockets/socket.manager';

// GET /api/tasks/:id/comments
export const getComments = async (req: AuthenticatedRequest, res: Response) => {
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
    if (!membership) return res.status(403).json({ error: 'Forbidden: Access denied' });

    const comments = await prisma.comment.findMany({
      where: { taskId },
      orderBy: { createdAt: 'desc' },
      include: {
        author: {
          select: { id: true, name: true, email: true, avatarUrl: true }
        }
      }
    });

    const formattedComments = comments.map(c => ({
      ...c,
      reactions: typeof c.reactions === 'string' ? JSON.parse(c.reactions) : c.reactions
    }));

    return res.status(200).json(formattedComments);
  } catch (error) {
    console.error('Get comments error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// POST /api/tasks/:id/comments
export const createComment = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id: taskId } = req.params;
  const { body } = req.body;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: {
        column: true,
        assignees: true
      }
    });
    if (!task) return res.status(404).json({ error: 'Task not found' });

    const projectId = task.column.projectId;
    const membership = await getMembership(userId, projectId);
    if (!membership) return res.status(403).json({ error: 'Forbidden: Access denied' });

    // 1. Create comment
    const comment = await prisma.$transaction(async (tx) => {
      const c = await tx.comment.create({
        data: {
          body,
          authorId: userId,
          taskId
        },
        include: {
          author: {
            select: { id: true, name: true, email: true, avatarUrl: true }
          }
        }
      });

      // 2. Activity log
      await tx.activity.create({
        data: {
          action: 'added_comment',
          meta: JSON.stringify({ taskTitle: task.title }),
          actorId: userId,
          taskId,
          projectId
        }
      });

      return c;
    });

    // 3. Check @mentions in comment body
    const projectMembers = await prisma.projectMember.findMany({
      where: { projectId },
      include: { user: true }
    });

    const io = getIO();

    // Scan for mentions and notify
    const notifiedUserIds = new Set<string>();

    await Promise.all(
      projectMembers.map(async (member) => {
        // Skip author
        if (member.userId === userId) return;

        const nameMention = `@${member.user.name}`;
        const emailMention = `@${member.user.email}`;

        if (body.includes(nameMention) || body.includes(emailMention)) {
          notifiedUserIds.add(member.userId);
          const notification = await prisma.notification.create({
            data: {
              userId: member.userId,
              type: 'mentioned',
              message: `${req.user?.name} mentioned you in a comment on task "${task.title}"`,
              link: `/projects/${projectId}?task=${taskId}`
            }
          });

          io.emit('notification_new', {
            userId: member.userId,
            notification
          });
        }
      })
    );

    // 4. Send notification to other task assignees (who weren't mentioned)
    await Promise.all(
      task.assignees.map(async (assignee) => {
        if (assignee.userId === userId || notifiedUserIds.has(assignee.userId)) return;

        const notification = await prisma.notification.create({
          data: {
            userId: assignee.userId,
            type: 'commented',
            message: `${req.user?.name} commented on task "${task.title}" (assigned to you)`,
            link: `/projects/${projectId}?task=${taskId}`
          }
        });

        io.emit('notification_new', {
          userId: assignee.userId,
          notification
        });
      })
    );

    // Broadcast comment addition to project room
    const formattedComment = {
      ...comment,
      reactions: typeof comment.reactions === 'string' ? JSON.parse(comment.reactions) : comment.reactions
    };

    io.to(`project_${projectId}`).emit('comment_added', { taskId, comment: formattedComment });

    return res.status(201).json(formattedComment);
  } catch (error) {
    console.error('Create comment error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// PATCH /api/comments/:id
export const updateComment = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id: commentId } = req.params;
  const { body } = req.body;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const comment = await prisma.comment.findUnique({
      where: { id: commentId },
      include: {
        task: {
          include: { column: true }
        }
      }
    });

    if (!comment) return res.status(404).json({ error: 'Comment not found' });
    if (comment.authorId !== userId) {
      return res.status(403).json({ error: 'Forbidden: You can only edit your own comments' });
    }

    const updated = await prisma.comment.update({
      where: { id: commentId },
      data: { body },
      include: {
        author: {
          select: { id: true, name: true, email: true, avatarUrl: true }
        }
      }
    });

    const formattedUpdated = {
      ...updated,
      reactions: typeof updated.reactions === 'string' ? JSON.parse(updated.reactions) : updated.reactions
    };

    const io = getIO();
    io.to(`project_${comment.task.column.projectId}`).emit('comment_updated', {
      commentId,
      comment: formattedUpdated
    });

    return res.status(200).json(formattedUpdated);
  } catch (error) {
    console.error('Update comment error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// DELETE /api/comments/:id
export const deleteComment = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id: commentId } = req.params;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const comment = await prisma.comment.findUnique({
      where: { id: commentId },
      include: {
        task: {
          include: { column: true }
        }
      }
    });

    if (!comment) return res.status(404).json({ error: 'Comment not found' });
    
    // Allow author or project owner/admin to delete comment
    const membership = await getMembership(userId, comment.task.column.projectId);
    const isAuthorized = comment.authorId === userId || 
                         (membership && (membership.role === 'owner' || membership.role === 'admin'));

    if (!isAuthorized) {
      return res.status(403).json({ error: 'Forbidden: You are not authorized to delete this comment' });
    }

    await prisma.comment.delete({ where: { id: commentId } });

    const io = getIO();
    io.to(`project_${comment.task.column.projectId}`).emit('comment_deleted', {
      taskId: comment.taskId,
      commentId
    });

    return res.status(200).json({ message: 'Comment deleted successfully' });
  } catch (error) {
    console.error('Delete comment error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// POST /api/comments/:id/reactions
export const toggleReaction = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id: commentId } = req.params;
  const { emoji } = req.body;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const comment = await prisma.comment.findUnique({
      where: { id: commentId },
      include: {
        task: {
          include: { column: true }
        }
      }
    });

    if (!comment) return res.status(404).json({ error: 'Comment not found' });

    const membership = await getMembership(userId, comment.task.column.projectId);
    if (!membership) return res.status(403).json({ error: 'Forbidden: Access denied' });

    let reactions = (comment.reactions || {}) as Record<string, string[]>;
    if (typeof reactions === 'string') {
      reactions = JSON.parse(reactions);
    }

    const userList = reactions[emoji] || [];
    if (userList.includes(userId)) {
      // Toggle off
      reactions[emoji] = userList.filter((id) => id !== userId);
      if (reactions[emoji].length === 0) {
        delete reactions[emoji];
      }
    } else {
      // Toggle on
      reactions[emoji] = [...userList, userId];
    }

    const updated = await prisma.comment.update({
      where: { id: commentId },
      data: { reactions: JSON.stringify(reactions) },
      include: {
        author: {
          select: { id: true, name: true, email: true, avatarUrl: true }
        }
      }
    });

    const formattedUpdated = {
      ...updated,
      reactions: typeof updated.reactions === 'string' ? JSON.parse(updated.reactions) : updated.reactions
    };

    const io = getIO();
    io.to(`project_${comment.task.column.projectId}`).emit('comment_updated', {
      commentId,
      comment: formattedUpdated
    });

    return res.status(200).json(formattedUpdated);
  } catch (error) {
    console.error('Toggle reaction error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
