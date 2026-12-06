import { Router } from 'express';
import { authMiddleware } from '../middleware/authMiddleware';
import { validateRequest, validators } from '../middleware/validateRequest';
import { getMyProfile, putMyProfile } from '../controllers/userController';

const router = Router();
router.use(authMiddleware);

router.get('/me', getMyProfile);
router.put(
  '/me',
  validateRequest({
    name: [{ validate: validators.string('Name', 2, 100) }],
    bio: [{ validate: validators.string('Bio', 0, 500) }],
    github: [{ validate: validators.string('GitHub', 0, 200) }],
    skills: [{ validate: validators.stringArray('Skills') }],
  }),
  putMyProfile,
);

export default router;
