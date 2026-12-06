import { Router } from 'express';
import { login, logout, me, register } from '../controllers/authController';
import { authMiddleware } from '../middleware/authMiddleware';
import { validateRequest, validators } from '../middleware/validateRequest';

const router = Router();

router.post(
  '/register',
  validateRequest({
    name: [{ validate: validators.required('Name') }, { validate: validators.string('Name', 2, 100) }],
    email: [{ validate: validators.required('Email') }, { validate: validators.email() }],
    password: [
      { validate: validators.required('Password') },
      { validate: validators.string('Password', 8, 128) },
    ],
    bio: [{ validate: validators.string('Bio', 0, 500) }],
    github: [{ validate: validators.string('GitHub', 0, 200) }],
    skills: [{ validate: validators.stringArray('Skills') }],
  }),
  register,
);

router.post(
  '/login',
  validateRequest({
    email: [{ validate: validators.required('Email') }, { validate: validators.email() }],
    password: [{ validate: validators.required('Password') }],
  }),
  login,
);

router.get('/me', authMiddleware, me);
router.post('/logout', logout);

export default router;
