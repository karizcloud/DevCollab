import { NextFunction, Request, Response } from 'express';
import { Error as MongooseError } from 'mongoose';
import { config } from '../config';
import { AppError } from '../utils/AppError';

interface MongoServerError extends Error {
  code?: number;
  keyValue?: Record<string, unknown>;
}

export function notFoundHandler(req: Request, _res: Response, next: NextFunction) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

export function errorHandler(err: Error, _req: Request, res: Response, _next: NextFunction) {
  let statusCode = err instanceof AppError ? err.statusCode : 500;
  let message = err.message || 'Internal server error';

  if (err instanceof MongooseError.ValidationError) {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((error) => error.message)
      .join(', ');
  }

  if (err instanceof MongooseError.CastError) {
    statusCode = 400;
    message = 'Invalid resource id';
  }

  const mongoError = err as MongoServerError;
  if (mongoError.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(mongoError.keyValue ?? {}).join(', ') || 'field';
    message = `${fields} already exists`;
  }

  if (statusCode >= 500) {
    console.error(err);
    message = 'Internal server error';
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(config.nodeEnv === 'development' ? { stack: err.stack } : {}),
  });
}
