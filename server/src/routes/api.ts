import { Router } from 'express';
import applicationRouter from './applications';
import authRouter from './auth';
import notificationRouter from './notifications';
import projectRouter from './projects';
import taskRouter from './tasks';
import userRouter from './users';

const router = Router();

router.use('/auth', authRouter);
router.use('/projects', projectRouter);
router.use('/applications', applicationRouter);
router.use('/tasks', taskRouter);
router.use('/users', userRouter);
router.use('/notifications', notificationRouter);

router.get('/', (req, res) => {
  res.json({ success: true, message: 'DevCollab API', data: { status: 'ok' } });
});

export default router;
