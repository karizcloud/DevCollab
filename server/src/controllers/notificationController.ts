import { Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/apiResponse';
import {
  deleteNotification,
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService';

export const getNotifications = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);
  const notifications = await listNotifications(req.user._id);
  return sendSuccess(res, 200, 'Notifications fetched successfully', notifications);
});

export const getUnreadCount = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);
  const count = await getUnreadNotificationCount(req.user._id);
  return sendSuccess(res, 200, 'Unread notification count fetched successfully', { count });
});

export const readNotification = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);
  const notification = await markNotificationRead(req.params.id, req.user._id);
  return sendSuccess(res, 200, 'Notification marked as read', notification);
});

export const readAllNotifications = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);
  await markAllNotificationsRead(req.user._id);
  return sendSuccess(res, 200, 'All notifications marked as read', null);
});

export const removeNotification = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);
  await deleteNotification(req.params.id, req.user._id);
  return sendSuccess(res, 200, 'Notification deleted successfully');
});
