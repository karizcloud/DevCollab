import { Request, Response } from 'express';
import {
  createApplication,
  getApplicationsByApplicant,
  getReceivedApplications,
  updateApplicationStatus,
} from '../services/applicationService';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const applyToProject = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const application = await createApplication(req.body.projectId, req.user._id, req.body.message);
  return sendSuccess(res, 201, 'Application submitted successfully', application);
});

export const myApplications = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const applications = await getApplicationsByApplicant(req.user._id);
  return sendSuccess(res, 200, 'Your applications fetched successfully', applications);
});

export const receivedApplications = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const applications = await getReceivedApplications(req.user._id);
  return sendSuccess(res, 200, 'Received applications fetched successfully', applications);
});

export const acceptApplication = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const application = await updateApplicationStatus(req.params.id, req.user._id, 'Accepted');
  return sendSuccess(res, 200, 'Application accepted successfully', application);
});

export const rejectApplication = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const application = await updateApplicationStatus(req.params.id, req.user._id, 'Rejected');
  return sendSuccess(res, 200, 'Application rejected successfully', application);
});
