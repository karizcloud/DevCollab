import { Router } from 'express';
import { authMiddleware } from '../middleware/authMiddleware';
import { validateRequest, validators } from '../middleware/validateRequest';
import {
  getNotifications,
  getUnreadCount,
  readAllNotifications,
  readNotification,
  removeNotification,
} from '../controllers/notificationController';

const router = Router();
router.use(authMiddleware);

router.get('/', getNotifications);
router.get('/unread-count', getUnreadCount);
router.patch('/read-all', readAllNotifications);
router.patch('/:id/read', validateRequest({ id: [{ location: 'params', validate: validators.objectId('Notification id') }] }), readNotification);
router.delete('/:id', validateRequest({ id: [{ location: 'params', validate: validators.objectId('Notification id') }] }), removeNotification);

export default router;
