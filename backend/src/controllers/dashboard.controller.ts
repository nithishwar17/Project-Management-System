import { Response } from 'express';
import { prisma } from '../config/db';
import { AuthenticatedRequest } from '../middleware/auth';

// GET /api/dashboard/summary
export const getSummary = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const totalProjects = await prisma.projectMember.count({
      where: { userId }
    });

    const totalAssignedTasks = await prisma.taskAssignee.count({
      where: { userId }
    });

    const now = new Date();
    const overdueTasks = await prisma.task.count({
      where: {
        assignees: { some: { userId } },
        dueDate: { lt: now },
        column: {
          name: { not: 'Done' }
        }
      }
    });

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    const completedThisWeek = await prisma.task.count({
      where: {
        assignees: { some: { userId } },
        column: { name: 'Done' },
        updatedAt: { gte: sevenDaysAgo }
      }
    });

    return res.status(200).json({
      totalProjects,
      totalAssignedTasks,
      overdueTasks,
      completedThisWeek
    });
  } catch (error) {
    console.error('Get summary error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// GET /api/dashboard/my-tasks
export const getMyTasks = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const assignments = await prisma.taskAssignee.findMany({
      where: { userId },
      include: {
        task: {
          include: {
            column: {
              include: {
                project: {
                  select: { id: true, name: true, emoji: true }
                }
              }
            },
            assignees: {
              include: {
                user: {
                  select: { id: true, name: true, avatarUrl: true }
                }
              }
            },
            subtasks: true,
            comments: { select: { id: true } },
            labels: true
          }
        }
      }
    });

    const tasks = assignments
      .map((a) => ({
        ...a.task,
        projectName: a.task.column.project.name,
        projectEmoji: a.task.column.project.emoji,
        projectId: a.task.column.projectId,
        columnName: a.task.column.name,
        assignees: a.task.assignees.map((as) => as.user),
        commentCount: a.task.comments.length
      }))
      .sort((a, b) => {
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return a.dueDate.getTime() - b.dueDate.getTime();
      });

    return res.status(200).json(tasks);
  } catch (error) {
    console.error('Get my-tasks error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// GET /api/dashboard/activity
export const getActivity = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    // Find all projects the user is part of
    const memberships = await prisma.projectMember.findMany({
      where: { userId },
      select: { projectId: true }
    });
    const projectIds = memberships.map((m) => m.projectId);

    const activities = await prisma.activity.findMany({
      where: {
        projectId: { in: projectIds }
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: {
        actor: {
          select: { id: true, name: true, avatarUrl: true }
        },
        task: {
          select: { id: true, title: true }
        },
        project: {
          select: { id: true, name: true }
        }
      }
    });

    const formattedActivities = activities.map(act => ({
      ...act,
      meta: typeof act.meta === 'string' ? JSON.parse(act.meta) : act.meta
    }));

    return res.status(200).json(formattedActivities);
  } catch (error) {
    console.error('Get activity error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
