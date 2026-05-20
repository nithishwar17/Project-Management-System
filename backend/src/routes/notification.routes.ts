import { Router } from 'express';
import { protect } from '../middleware/auth';
import {
  getNotifications,
  readAllNotifications,
  readNotification
} from '../controllers/notification.controller';

const router = Router();

// Secure all paths
router.use(protect);

router.get('/', getNotifications);
router.patch('/read-all', readAllNotifications);
router.patch('/:id/read', readNotification);

export default router;
