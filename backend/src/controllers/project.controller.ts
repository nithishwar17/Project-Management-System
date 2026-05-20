import { Response } from 'express';
import { prisma } from '../config/db';
import { AuthenticatedRequest } from '../middleware/auth';
import { getIO } from '../sockets/socket.manager';

// Helper to check memberships
export const getMembership = async (userId: string, projectId: string) => {
  return await prisma.projectMember.findUnique({
    where: {
      userId_projectId: { userId, projectId }
    }
  });
};

// GET /api/projects
export const getProjects = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const memberships = await prisma.projectMember.findMany({
      where: { userId },
      include: {
        project: {
          include: {
            members: {
              include: {
                user: {
                  select: { id: true, name: true, email: true, avatarUrl: true }
                }
              }
            },
            columns: {
              include: {
                tasks: true
              }
            }
          }
        }
      }
    });

    const projects = memberships.map((m) => {
      const proj = m.project;
      const totalTasks = proj.columns.reduce((sum, col) => sum + col.tasks.length, 0);
      
      return {
        id: proj.id,
        name: proj.name,
        description: proj.description,
        color: proj.color,
        emoji: proj.emoji,
        createdAt: proj.createdAt,
        archived: proj.archived,
        myRole: m.role,
        members: proj.members.map((mem) => ({
          userId: mem.userId,
          role: mem.role,
          name: mem.user.name,
          email: mem.user.email,
          avatarUrl: mem.user.avatarUrl
        })),
        taskCount: totalTasks
      };
    });

    return res.status(200).json(projects);
  } catch (error) {
    console.error('Get projects error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// GET /api/projects/:id
export const getProjectById = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id: projectId } = req.params;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const membership = await getMembership(userId, projectId);
    if (!membership) {
      return res.status(403).json({ error: 'Forbidden: You are not a member of this project' });
    }

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: {
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true, avatarUrl: true }
            }
          }
        },
        columns: {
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
        }
      }
    });

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Format response
    const formattedProject = {
      ...project,
      members: project.members.map((m) => ({
        userId: m.userId,
        role: m.role,
        name: m.user.name,
        email: m.user.email,
        avatarUrl: m.user.avatarUrl,
        joinedAt: m.joinedAt
      })),
      columns: project.columns.map(col => ({
        ...col,
        tasks: col.tasks.map(task => ({
          ...task,
          assignees: task.assignees.map(a => a.user),
          commentCount: task.comments.length
        }))
      }))
    };

    return res.status(200).json(formattedProject);
  } catch (error) {
    console.error('Get project detail error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// POST /api/projects
export const createProject = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { name, description, color, emoji } = req.body;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const project = await prisma.$transaction(async (tx) => {
      // Create project
      const proj = await tx.project.create({
        data: {
          name,
          description,
          color: color || '#7C6FFF',
          emoji: emoji || '📋'
        }
      });

      // Add creator as owner
      await tx.projectMember.create({
        data: {
          userId,
          projectId: proj.id,
          role: 'owner'
        }
      });

      // Create default columns
      const defaultColumns = ['Backlog', 'In Progress', 'In Review', 'Done'];
      await Promise.all(
        defaultColumns.map((colName, index) =>
          tx.column.create({
            data: {
              name: colName,
              order: index,
              projectId: proj.id
            }
          })
        )
      );

      // Create activity log
      await tx.activity.create({
        data: {
          action: 'create_project',
          meta: JSON.stringify({ projectName: name }),
          actorId: userId,
          projectId: proj.id
        }
      });

      return proj;
    });

    return res.status(201).json(project);
  } catch (error) {
    console.error('Create project error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// PATCH /api/projects/:id
export const updateProject = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id: projectId } = req.params;
  const { name, description, color, emoji, archived } = req.body;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const membership = await getMembership(userId, projectId);
    if (!membership || (membership.role !== 'owner' && membership.role !== 'admin')) {
      return res.status(403).json({ error: 'Forbidden: Admin or Owner role required' });
    }

    const updated = await prisma.project.update({
      where: { id: projectId },
      data: {
        name,
        description,
        color,
        emoji,
        archived
      }
    });

    // Notify rooms
    const io = getIO();
    io.to(`project_${projectId}`).emit('project_updated', updated);

    return res.status(200).json(updated);
  } catch (error) {
    console.error('Update project error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// DELETE /api/projects/:id
export const deleteProject = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id: projectId } = req.params;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const membership = await getMembership(userId, projectId);
    if (!membership || membership.role !== 'owner') {
      return res.status(403).json({ error: 'Forbidden: Only the project owner can delete the project' });
    }

    await prisma.project.delete({
      where: { id: projectId }
    });

    return res.status(200).json({ message: 'Project deleted successfully' });
  } catch (error) {
    console.error('Delete project error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// POST /api/projects/:id/invite
export const inviteMember = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id: projectId } = req.params;
  const { email, role } = req.body;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const senderMembership = await getMembership(userId, projectId);
    if (!senderMembership || (senderMembership.role !== 'owner' && senderMembership.role !== 'admin')) {
      return res.status(403).json({ error: 'Forbidden: Admin or Owner role required to invite members' });
    }

    const invitee = await prisma.user.findUnique({
      where: { email: email.toLowerCase() }
    });

    if (!invitee) {
      return res.status(404).json({ error: 'User not found. They must register first.' });
    }

    const existingMembership = await getMembership(invitee.id, projectId);
    if (existingMembership) {
      return res.status(400).json({ error: 'User is already a member of this project' });
    }

    const project = await prisma.project.findUnique({ where: { id: projectId } });
    if (!project) return res.status(404).json({ error: 'Project not found' });

    // Transaction for member + notification
    const newMember = await prisma.$transaction(async (tx) => {
      const m = await tx.projectMember.create({
        data: {
          userId: invitee.id,
          projectId,
          role: role || 'member'
        },
        include: {
          user: {
            select: { id: true, name: true, email: true, avatarUrl: true }
          }
        }
      });

      const notification = await tx.notification.create({
        data: {
          userId: invitee.id,
          type: 'assigned', // general trigger
          message: `${req.user?.name} invited you to join the project "${project.name}"`,
          link: `/projects/${projectId}`
        }
      });

      // Activity log
      await tx.activity.create({
        data: {
          action: 'invite_user',
          meta: JSON.stringify({ inviteeName: invitee.name }),
          actorId: userId,
          projectId
        }
      });

      return { m, notification };
    });

    // Notify invitee if they are connected
    const io = getIO();
    io.emit('notification_new', {
      userId: invitee.id,
      notification: newMember.notification
    });

    // Notify project members of new addition
    io.to(`project_${projectId}`).emit('member_added', {
      userId: invitee.id,
      role: newMember.m.role,
      name: newMember.m.user.name,
      email: newMember.m.user.email,
      avatarUrl: newMember.m.user.avatarUrl,
      joinedAt: newMember.m.joinedAt
    });

    return res.status(200).json({
      message: 'Member invited and added successfully',
      member: {
        userId: newMember.m.userId,
        role: newMember.m.role,
        name: newMember.m.user.name,
        email: newMember.m.user.email,
        avatarUrl: newMember.m.user.avatarUrl
      }
    });
  } catch (error) {
    console.error('Invite member error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// GET /api/projects/:id/members
export const getProjectMembers = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id: projectId } = req.params;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const membership = await getMembership(userId, projectId);
    if (!membership) {
      return res.status(403).json({ error: 'Forbidden: Access denied' });
    }

    const members = await prisma.projectMember.findMany({
      where: { projectId },
      include: {
        user: {
          select: { id: true, name: true, email: true, avatarUrl: true }
        }
      }
    });

    return res.status(200).json(
      members.map((m) => ({
        userId: m.userId,
        role: m.role,
        name: m.user.name,
        email: m.user.email,
        avatarUrl: m.user.avatarUrl,
        joinedAt: m.joinedAt
      }))
    );
  } catch (error) {
    console.error('Get members error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// DELETE /api/projects/:id/members/:userId
export const removeProjectMember = async (req: AuthenticatedRequest, res: Response) => {
  const actorId = req.user?.id;
  const { id: projectId, userId: targetUserId } = req.params;
  if (!actorId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const actorMembership = await getMembership(actorId, projectId);
    if (!actorMembership) {
      return res.status(403).json({ error: 'Forbidden: Access denied' });
    }

    const targetMembership = await getMembership(targetUserId, projectId);
    if (!targetMembership) {
      return res.status(404).json({ error: 'Target member not found' });
    }

    // Role checks:
    // 1. Members cannot remove anyone.
    // 2. Admins can remove members, but not owners or other admins.
    // 3. Owners can remove anyone (except themselves - they must transfer ownership or delete project).
    // 4. Any user can remove themselves (leave project), unless they are the owner.
    
    const isSelfRemove = actorId === targetUserId;

    if (isSelfRemove) {
      if (targetMembership.role === 'owner') {
        return res.status(400).json({ error: 'Owner cannot leave the project without transferring ownership or deleting it.' });
      }
    } else {
      if (actorMembership.role === 'member') {
        return res.status(403).json({ error: 'Forbidden: Members cannot remove others' });
      }
      if (actorMembership.role === 'admin' && (targetMembership.role === 'admin' || targetMembership.role === 'owner')) {
        return res.status(403).json({ error: 'Forbidden: Admins cannot remove other Admins or Owners' });
      }
    }

    await prisma.projectMember.delete({
      where: {
        userId_projectId: { userId: targetUserId, projectId }
      }
    });

    // Activity log
    await prisma.activity.create({
      data: {
        action: isSelfRemove ? 'left_project' : 'removed_user',
        meta: JSON.stringify({ targetUserId }),
        actorId,
        projectId
      }
    });

    const io = getIO();
    io.to(`project_${projectId}`).emit('member_removed', { userId: targetUserId, projectId });

    return res.status(200).json({ message: 'Member removed successfully' });
  } catch (error) {
    console.error('Remove member error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
