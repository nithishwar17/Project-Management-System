import { Response } from 'express';
import { prisma } from '../config/db';
import { AuthenticatedRequest } from '../middleware/auth';

// GET /api/search?q=...&projectId=...
export const globalSearch = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { q, projectId } = req.query;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const searchString = q ? String(q) : '';

    // Find projects the user belongs to
    const memberships = await prisma.projectMember.findMany({
      where: { userId },
      select: { projectId: true }
    });
    const userProjectIds = memberships.map((m) => m.projectId);

    // Apply project filters
    let projectIdsToSearch = userProjectIds;
    if (projectId) {
      const pid = String(projectId);
      if (userProjectIds.includes(pid)) {
        projectIdsToSearch = [pid];
      } else {
        // Requested search in project user is not a member of
        return res.status(403).json({ error: 'Forbidden: Access denied to project' });
      }
    }

    const tasks = await prisma.task.findMany({
      where: {
        column: {
          projectId: { in: projectIdsToSearch }
        },
        OR: [
          { title: { contains: searchString } },
          { description: { contains: searchString } },
          {
            labels: {
              some: {
                name: { contains: searchString }
              }
            }
          }
        ]
      },
      include: {
        column: {
          include: {
            project: {
              select: { name: true, emoji: true }
            }
          }
        },
        assignees: {
          include: {
            user: {
              select: { id: true, name: true, avatarUrl: true }
            }
          }
        }
      },
      take: 20
    }) as any[];

    return res.status(200).json(
      tasks.map((t: any) => ({
        id: t.id,
        title: t.title,
        description: t.description,
        priority: t.priority,
        dueDate: t.dueDate,
        columnId: t.columnId,
        columnName: t.column.name,
        projectId: t.column.projectId,
        projectName: t.column.project.name,
        projectEmoji: t.column.project.emoji,
        assignees: t.assignees.map((a: any) => a.user)
      }))
    );
  } catch (error) {
    console.error('Search error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
