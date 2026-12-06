import { Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/apiResponse';
import { getUserProfile, updateUserProfile } from '../services/userService';

export const getMyProfile = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);
  const profile = await getUserProfile(req.user._id);
  return sendSuccess(res, 200, 'Profile fetched successfully', profile);
});

export const putMyProfile = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);
  const user = await updateUserProfile(req.user._id, req.body);
  return sendSuccess(res, 200, 'Profile updated successfully', user);
});
