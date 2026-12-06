import { Request, Response } from 'express';
import {
  assignTask,
  createTask,
  deleteTask,
  getTaskById,
  listTasksForUser,
  updateTask,
  updateTaskStatus,
} from '../services/taskService';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const getTasks = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const projectId = typeof req.query.projectId === 'string' ? req.query.projectId : undefined;
  const tasks = await listTasksForUser(req.user._id, projectId);
  return sendSuccess(res, 200, 'Tasks fetched successfully', tasks);
});

export const getTask = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const task = await getTaskById(req.params.id, req.user._id);
  return sendSuccess(res, 200, 'Task fetched successfully', task);
});

export const postTask = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const task = await createTask(req.body, req.user._id);
  return sendSuccess(res, 201, 'Task created successfully', task);
});

export const putTask = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const task = await updateTask(req.params.id, req.body, req.user._id);
  return sendSuccess(res, 200, 'Task updated successfully', task);
});

export const removeTask = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  await deleteTask(req.params.id, req.user._id);
  return sendSuccess(res, 200, 'Task deleted successfully');
});

export const patchTaskStatus = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const task = await updateTaskStatus(req.params.id, req.body.status, req.user._id);
  return sendSuccess(res, 200, 'Task status updated successfully', task);
});

export const patchTaskAssign = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const task = await assignTask(req.params.id, req.body.assignedTo, req.user._id);
  return sendSuccess(res, 200, 'Task assignment updated successfully', task);
});
