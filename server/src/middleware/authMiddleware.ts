import { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import { verifyToken } from '../utils/jwt';
import { UserModel } from '../models/user.model';

export async function authMiddleware(req: Request, _res: Response, next: NextFunction) {
  try {
    const authorization = req.headers.authorization;
    const cookieToken = req.headers.cookie
      ?.split(';')
      .map((item) => item.trim())
      .find((item) => item.startsWith('devcollab_session='))
      ?.slice('devcollab_session='.length);
    const token = cookieToken || (authorization?.startsWith('Bearer ') ? authorization.slice(7).trim() : undefined);

    if (!token) {
      throw new AppError('Authentication token is required', 401);
    }
    const payload = verifyToken(token);
    const user = await UserModel.findById(payload.userId);

    if (!user) {
      throw new AppError('User for this token no longer exists', 401);
    }

    req.user = user;
    next();
  } catch {
    next(new AppError('Invalid or expired authentication token', 401));
  }
}
