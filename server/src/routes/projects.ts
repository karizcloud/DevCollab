import { Router } from 'express';
import { authMiddleware } from '../middleware/authMiddleware';
import {
  createProject,
  editProject,
  getProject,
  listMyProjects,
  listProjects,
  removeProject,
} from '../controllers/projectController';
import { validateRequest, validators } from '../middleware/validateRequest';

const router = Router();

router.get('/', listProjects);
router.get('/mine', authMiddleware, listMyProjects);
router.get(
  '/:id',
  validateRequest({ id: [{ location: 'params', validate: validators.objectId('Project id') }] }),
  getProject,
);
router.post(
  '/',
  authMiddleware,
  validateRequest({
    title: [{ validate: validators.required('Title') }, { validate: validators.string('Title', 2, 150) }],
    description: [
      { validate: validators.required('Description') },
      { validate: validators.string('Description', 10, 3000) },
    ],
    techStack: [{ validate: validators.stringArray('Tech stack') }],
    status: [{ validate: validators.enum('Status', ['Open', 'Closed']) }],
  }),
  createProject,
);
router.put(
  '/:id',
  authMiddleware,
  validateRequest({
    id: [{ location: 'params', validate: validators.objectId('Project id') }],
    title: [{ validate: validators.string('Title', 2, 150) }],
    description: [{ validate: validators.string('Description', 10, 3000) }],
    techStack: [{ validate: validators.stringArray('Tech stack') }],
    status: [{ validate: validators.enum('Status', ['Open', 'Closed']) }],
  }),
  editProject,
);
router.delete(
  '/:id',
  authMiddleware,
  validateRequest({ id: [{ location: 'params', validate: validators.objectId('Project id') }] }),
  removeProject,
);

export default router;
