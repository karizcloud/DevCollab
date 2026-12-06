import { Request, Response } from 'express';
import { config } from '../config';
import { authenticateUser, registerUser } from '../services/authService';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/apiResponse';

export const register = asyncHandler(async (req: Request, res: Response) => {
  const result = await registerUser(req.body);
  setSessionCookie(res, result.token);
  return sendSuccess(res, 201, 'User registered successfully', { user: result.user });
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const result = await authenticateUser(req.body);
  setSessionCookie(res, result.token);
  return sendSuccess(res, 200, 'Logged in successfully', { user: result.user });
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  return sendSuccess(res, 200, 'Authenticated user fetched successfully', req.user?.toSafeObject());
});

export const logout = asyncHandler(async (_req: Request, res: Response) => {
  res.clearCookie('devcollab_session', {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.nodeEnv === 'production',
  });
  return sendSuccess(res, 200, 'Logged out successfully');
});

function setSessionCookie(res: Response, token: string) {
  res.cookie('devcollab_session', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.nodeEnv === 'production',
    maxAge: 24 * 60 * 60 * 1000,
    path: '/',
  });
}
