import { Router } from 'express';
import {
  getTask,
  getTasks,
  patchTaskAssign,
  patchTaskStatus,
  postTask,
  putTask,
  removeTask,
} from '../controllers/taskController';
import { authMiddleware } from '../middleware/authMiddleware';
import { validateRequest, validators } from '../middleware/validateRequest';

const router = Router();

router.use(authMiddleware);

router.get(
  '/',
  validateRequest({
    projectId: [{ location: 'query', validate: validators.optionalObjectId('Project id') }],
  }),
  getTasks,
);

router.post(
  '/',
  validateRequest({
    title: [{ validate: validators.required('Title') }, { validate: validators.string('Title', 2, 150) }],
    description: [{ validate: validators.string('Description', 0, 2000) }],
    projectId: [{ validate: validators.required('Project id') }, { validate: validators.objectId('Project id') }],
    assignedTo: [{ validate: validators.optionalObjectId('Assignee id') }],
    priority: [{ validate: validators.enum('Priority', ['Low', 'Medium', 'High']) }],
    status: [{ validate: validators.enum('Status', ['To Do', 'In Progress', 'Done']) }],
    dueDate: [{ validate: validators.optionalDate('Due date') }],
  }),
  postTask,
);

router.get(
  '/:id',
  validateRequest({ id: [{ location: 'params', validate: validators.objectId('Task id') }] }),
  getTask,
);

router.put(
  '/:id',
  validateRequest({
    id: [{ location: 'params', validate: validators.objectId('Task id') }],
    title: [{ validate: validators.string('Title', 2, 150) }],
    description: [{ validate: validators.string('Description', 0, 2000) }],
    assignedTo: [{ validate: validators.optionalObjectId('Assignee id') }],
    priority: [{ validate: validators.enum('Priority', ['Low', 'Medium', 'High']) }],
    status: [{ validate: validators.enum('Status', ['To Do', 'In Progress', 'Done']) }],
    dueDate: [{ validate: validators.optionalDate('Due date') }],
  }),
  putTask,
);

router.delete(
  '/:id',
  validateRequest({ id: [{ location: 'params', validate: validators.objectId('Task id') }] }),
  removeTask,
);

router.patch(
  '/:id/status',
  validateRequest({
    id: [{ location: 'params', validate: validators.objectId('Task id') }],
    status: [
      { validate: validators.required('Status') },
      { validate: validators.enum('Status', ['To Do', 'In Progress', 'Done']) },
    ],
  }),
  patchTaskStatus,
);

router.patch(
  '/:id/assign',
  validateRequest({
    id: [{ location: 'params', validate: validators.objectId('Task id') }],
    assignedTo: [{ validate: validators.optionalObjectId('Assignee id') }],
  }),
  patchTaskAssign,
);

export default router;
