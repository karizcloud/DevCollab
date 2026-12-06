import { Types } from 'mongoose';
import { AppError } from '../utils/AppError';
import { NotificationDocument, NotificationModel, NotificationType } from '../models/notification.model';

interface CreateNotificationInput {
  recipientId: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  relatedProjectId?: Types.ObjectId | string | null;
  relatedTaskId?: Types.ObjectId | string | null;
  relatedApplicationId?: Types.ObjectId | string | null;
  dedupeKey?: string;
}

export async function createNotification(input: CreateNotificationInput) {
  if (input.dedupeKey) {
    const existing = await NotificationModel.findOne({ dedupeKey: input.dedupeKey });
    if (existing) return existing;
  }

  try {
    return await NotificationModel.create({
      ...input,
      recipientId: new Types.ObjectId(String(input.recipientId)),
      relatedProjectId: input.relatedProjectId ? new Types.ObjectId(String(input.relatedProjectId)) : null,
      relatedTaskId: input.relatedTaskId ? new Types.ObjectId(String(input.relatedTaskId)) : null,
      relatedApplicationId: input.relatedApplicationId ? new Types.ObjectId(String(input.relatedApplicationId)) : null,
    });
  } catch (error: unknown) {
    const mongoError = error as { code?: number };
    if (mongoError.code === 11000 && input.dedupeKey) {
      return NotificationModel.findOne({ dedupeKey: input.dedupeKey });
    }
    throw error;
  }
}

export function listNotifications(userId: Types.ObjectId) {
  return NotificationModel.find({ recipientId: userId }).sort({ createdAt: -1 }).limit(100);
}

export function getUnreadNotificationCount(userId: Types.ObjectId) {
  return NotificationModel.countDocuments({ recipientId: userId, isRead: false });
}

export async function markNotificationRead(notificationId: string, userId: Types.ObjectId) {
  const notification = await NotificationModel.findOne({ _id: notificationId, recipientId: userId });
  if (!notification) throw new AppError('Notification not found', 404);
  notification.isRead = true;
  await notification.save();
  return notification;
}

export function markAllNotificationsRead(userId: Types.ObjectId) {
  return NotificationModel.updateMany({ recipientId: userId, isRead: false }, { $set: { isRead: true } });
}

export async function deleteNotification(notificationId: string, userId: Types.ObjectId) {
  const notification = await NotificationModel.findOneAndDelete({ _id: notificationId, recipientId: userId });
  if (!notification) throw new AppError('Notification not found', 404);
  return notification;
}
