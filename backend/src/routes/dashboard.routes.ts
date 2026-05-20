import { Router } from 'express';
import { protect } from '../middleware/auth';
import {
  getSummary,
  getMyTasks,
  getActivity
} from '../controllers/dashboard.controller';

const router = Router();

router.use(protect);

router.get('/summary', getSummary);
router.get('/my-tasks', getMyTasks);
router.get('/activity', getActivity);

export default router;
