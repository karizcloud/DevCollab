import { Types } from 'mongoose';
import { ProjectDocument, ProjectModel } from '../models/project.model';
import { TaskModel, TaskPriority, TaskStatus } from '../models/task.model';
import { AppError } from '../utils/AppError';
import { createNotification } from './notificationService';

interface CreateTaskInput {
  title: string;
  description?: string;
  projectId: string;
  assignedTo?: string | null;
  priority?: TaskPriority;
  status?: TaskStatus;
  dueDate?: string | null;
}

interface UpdateTaskInput {
  title?: string;
  description?: string;
  assignedTo?: string | null;
  priority?: TaskPriority;
  status?: TaskStatus;
  dueDate?: string | null;
}

const taskPopulate = [
  {
    path: 'projectId',
    select: 'title status ownerId collaborators',
    populate: [
      { path: 'ownerId', select: 'name email' },
      { path: 'collaborators', select: 'name email' },
    ],
  },
  { path: 'assignedTo', select: 'name email bio skills' },
  { path: 'createdBy', select: 'name email' },
];

function isProjectMember(project: ProjectDocument, userId: Types.ObjectId): boolean {
  if (project.ownerId.equals(userId)) return true;
  return (project.collaborators || []).some((id) => id.equals(userId));
}

function isProjectCollaborator(project: ProjectDocument, userId: string): boolean {
  return (project.collaborators || []).some((id) => String(id) === String(userId));
}

async function assertProjectMember(projectId: string | Types.ObjectId, userId: Types.ObjectId): Promise<ProjectDocument> {
  const project = await ProjectModel.findById(projectId);

  if (!project) {
    throw new AppError('Project not found', 404);
  }

  if (!isProjectMember(project, userId)) {
    throw new AppError('Only the project owner and accepted collaborators can access these tasks', 403);
  }

  return project;
}

function validateAssignee(project: ProjectDocument, assignedTo?: string | null): Types.ObjectId | null {
  if (assignedTo === undefined || assignedTo === null || assignedTo === '') {
    return null;
  }

  if (!isProjectCollaborator(project, assignedTo)) {
    throw new AppError('Tasks can only be assigned to an existing project collaborator', 400);
  }

  return new Types.ObjectId(assignedTo);
}

function parseDueDate(dueDate?: string | null): Date | null | undefined {
  if (dueDate === undefined) return undefined;
  if (dueDate === null || dueDate === '') return null;

  const parsed = new Date(dueDate);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError('Due date must be a valid date', 400);
  }
  return parsed;
}

export async function listTasksForUser(userId: Types.ObjectId, projectId?: string) {
  if (projectId) {
    await assertProjectMember(projectId, userId);
    return TaskModel.find({ projectId }).sort({ createdAt: -1 }).populate(taskPopulate);
  }

  const accessibleProjects = await ProjectModel.find({
    $or: [{ ownerId: userId }, { collaborators: userId }],
  }).select('_id');

  const projectIds = accessibleProjects.map((project) => project._id);
  if (projectIds.length === 0) {
    return [];
  }

  return TaskModel.find({ projectId: { $in: projectIds } })
    .sort({ createdAt: -1 })
    .populate(taskPopulate);
}

export async function getTaskById(taskId: string, userId: Types.ObjectId) {
  const task = await TaskModel.findById(taskId);

  if (!task) {
    throw new AppError('Task not found', 404);
  }

  await assertProjectMember(task.projectId, userId);
  return task.populate(taskPopulate);
}

export async function createTask(input: CreateTaskInput, userId: Types.ObjectId) {
  const project = await assertProjectMember(input.projectId, userId);
  const assignedToId = validateAssignee(project, input.assignedTo);
  const dueDate = parseDueDate(input.dueDate);

  const task = await TaskModel.create({
    title: input.title,
    description: input.description ?? '',
    projectId: project._id,
    assignedTo: assignedToId,
    createdBy: userId,
    priority: input.priority ?? 'Medium',
    status: input.status ?? 'To Do',
    dueDate: dueDate ?? null,
  });

  await task.populate(taskPopulate);
  if (assignedToId) {
    await createNotification({
      recipientId: assignedToId,
      type: 'TaskAssigned',
      title: 'Task assigned',
      message: `You were assigned to ${task.title}.`,
      relatedProjectId: project._id,
      relatedTaskId: task._id,
      dedupeKey: `task:${task._id}:assigned:${assignedToId}`,
    });
  }
  return task;
}

export async function updateTask(taskId: string, input: UpdateTaskInput, userId: Types.ObjectId) {
  const task = await TaskModel.findById(taskId);

  if (!task) {
    throw new AppError('Task not found', 404);
  }

  const project = await assertProjectMember(task.projectId, userId);
  const previousStatus = task.status;

  if (input.title !== undefined) task.title = input.title;
  if (input.description !== undefined) task.description = input.description;
  if (input.priority !== undefined) task.priority = input.priority;
  if (input.status !== undefined) task.status = input.status;
  if (input.dueDate !== undefined) task.dueDate = parseDueDate(input.dueDate) ?? null;
  if (input.assignedTo !== undefined) {
    task.assignedTo = validateAssignee(project, input.assignedTo);
  }

  await task.save();
  await task.populate(taskPopulate);

  if (input.assignedTo !== undefined && task.assignedTo) {
    await createNotification({
      recipientId: task.assignedTo as unknown as Types.ObjectId,
      type: 'TaskAssigned',
      title: 'Task assignment updated',
      message: `You were assigned to ${task.title}.`,
      relatedProjectId: project._id,
      relatedTaskId: task._id,
      dedupeKey: `task:${task._id}:assigned:${task.assignedTo}`,
    });
  }

  if (input.status !== undefined && previousStatus !== input.status && task.assignedTo) {
    await createNotification({
      recipientId: task.assignedTo as unknown as Types.ObjectId,
      type: 'TaskStatusUpdated',
      title: 'Task status updated',
      message: `${task.title} moved to ${task.status}.`,
      relatedProjectId: project._id,
      relatedTaskId: task._id,
      dedupeKey: `task:${task._id}:status:${task.status}`,
    });
  }

  return task;
}

export async function updateTaskStatus(taskId: string, status: TaskStatus, userId: Types.ObjectId) {
  const task = await TaskModel.findById(taskId);

  if (!task) {
    throw new AppError('Task not found', 404);
  }

  await assertProjectMember(task.projectId, userId);
  const projectId = task.projectId;
  const previousStatus = task.status;
  task.status = status;
  await task.save();
  await task.populate(taskPopulate);

  if (previousStatus !== status && task.assignedTo && !task.assignedTo.equals(userId)) {
    await createNotification({
      recipientId: typeof task.assignedTo === 'object' && '_id' in task.assignedTo
        ? new Types.ObjectId(String(task.assignedTo._id))
        : task.assignedTo as Types.ObjectId,
      type: 'TaskStatusUpdated',
      title: 'Task status updated',
      message: `${task.title} moved to ${status}.`,
      relatedProjectId: projectId,
      relatedTaskId: task._id,
      dedupeKey: `task:${task._id}:status:${status}`,
    });
  }

  return task;
}

export async function assignTask(taskId: string, assignedTo: string | null | undefined, userId: Types.ObjectId) {
  const task = await TaskModel.findById(taskId);

  if (!task) {
    throw new AppError('Task not found', 404);
  }

  const project = await assertProjectMember(task.projectId, userId);
  const previousAssignee = task.assignedTo?.toString();
  task.assignedTo = validateAssignee(project, assignedTo);
  await task.save();
  await task.populate(taskPopulate);

  if (task.assignedTo && previousAssignee !== task.assignedTo.toString()) {
    await createNotification({
      recipientId: task.assignedTo,
      type: 'TaskAssigned',
      title: 'Task assigned',
      message: `You were assigned to ${task.title}.`,
      relatedProjectId: project._id,
      relatedTaskId: task._id,
      dedupeKey: `task:${task._id}:assigned:${task.assignedTo}`,
    });
  }

  return task;
}

export async function deleteTask(taskId: string, userId: Types.ObjectId) {
  const task = await TaskModel.findById(taskId);

  if (!task) {
    throw new AppError('Task not found', 404);
  }

  const project = await assertProjectMember(task.projectId, userId);
  const canDelete = project.ownerId.equals(userId) || task.createdBy.equals(userId);

  if (!canDelete) {
    throw new AppError('Only the project owner or task creator can delete this task', 403);
  }

  await task.deleteOne();
}
