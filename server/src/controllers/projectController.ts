import { Request, Response } from 'express';
import {
  createNewProject,
  deleteProject,
  getProjectById,
  getProjectList,
  getProjectsByOwner,
  updateProject,
} from '../services/projectService';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const listProjects = asyncHandler(async (_req: Request, res: Response) => {
  const projects = await getProjectList();
  return sendSuccess(res, 200, 'Projects fetched successfully', projects);
});

export const listMyProjects = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const projects = await getProjectsByOwner(req.user._id);
  return sendSuccess(res, 200, 'Your projects fetched successfully', projects);
});

export const getProject = asyncHandler(async (req: Request, res: Response) => {
  const project = await getProjectById(req.params.id);
  return sendSuccess(res, 200, 'Project fetched successfully', project);
});

export const createProject = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const project = await createNewProject(req.body, req.user._id);
  return sendSuccess(res, 201, 'Project created successfully', project);
});

export const editProject = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const project = await updateProject(req.params.id, req.body, req.user._id);
  return sendSuccess(res, 200, 'Project updated successfully', project);
});

export const removeProject = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  await deleteProject(req.params.id, req.user._id);
  return sendSuccess(res, 200, 'Project deleted successfully');
});
