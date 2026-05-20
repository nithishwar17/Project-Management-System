import { Router } from 'express';
import { protect } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  getProjects,
  getProjectById,
  createProject,
  updateProject,
  deleteProject,
  inviteMember,
  getProjectMembers,
  removeProjectMember
} from '../controllers/project.controller';
import { createProjectSchema, updateProjectSchema, inviteMemberSchema } from '../schemas/project.schema';

const router = Router();

// Secure all routes
router.use(protect);

router.get('/', getProjects);
router.post('/', validate(createProjectSchema), createProject);
router.get('/:id', getProjectById);
router.patch('/:id', validate(updateProjectSchema), updateProject);
router.delete('/:id', deleteProject);
router.post('/:id/invite', validate(inviteMemberSchema), inviteMember);
router.get('/:id/members', getProjectMembers);
router.delete('/:id/members/:userId', removeProjectMember);

export default router;
