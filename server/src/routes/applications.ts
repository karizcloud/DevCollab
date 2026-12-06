import { Router } from 'express';
import {
  acceptApplication,
  applyToProject,
  myApplications,
  receivedApplications,
  rejectApplication,
} from '../controllers/applicationController';
import { authMiddleware } from '../middleware/authMiddleware';
import { validateRequest, validators } from '../middleware/validateRequest';

const router = Router();

router.use(authMiddleware);

router.post(
  '/',
  validateRequest({
    projectId: [{ validate: validators.required('Project id') }, { validate: validators.objectId('Project id') }],
    message: [{ validate: validators.string('Message', 0, 1000) }],
  }),
  applyToProject,
);

router.get('/mine', myApplications);
router.get('/received', receivedApplications);

router.patch(
  '/:id/accept',
  validateRequest({ id: [{ location: 'params', validate: validators.objectId('Application id') }] }),
  acceptApplication,
);

router.patch(
  '/:id/reject',
  validateRequest({ id: [{ location: 'params', validate: validators.objectId('Application id') }] }),
  rejectApplication,
);

export default router;
