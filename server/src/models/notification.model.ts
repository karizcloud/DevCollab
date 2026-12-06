import { Document, Schema, model, Types } from 'mongoose';

export type NotificationType =
  | 'Application'
  | 'ApplicationAccepted'
  | 'ApplicationRejected'
  | 'TaskAssigned'
  | 'TaskStatusUpdated'
  | 'CollaboratorAdded'
  | 'CollaboratorRemoved';

export interface NotificationDocument extends Document {
  recipientId: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  relatedProjectId?: Types.ObjectId | null;
  relatedTaskId?: Types.ObjectId | null;
  relatedApplicationId?: Types.ObjectId | null;
  dedupeKey?: string;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<NotificationDocument>(
  {
    recipientId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: ['Application', 'ApplicationAccepted', 'ApplicationRejected', 'TaskAssigned', 'TaskStatusUpdated', 'CollaboratorAdded', 'CollaboratorRemoved'],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    message: { type: String, required: true, trim: true, maxlength: 1000 },
    relatedProjectId: { type: Schema.Types.ObjectId, ref: 'Project', default: null },
    relatedTaskId: { type: Schema.Types.ObjectId, ref: 'Task', default: null },
    relatedApplicationId: { type: Schema.Types.ObjectId, ref: 'Application', default: null },
    dedupeKey: { type: String, trim: true },
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

notificationSchema.index({ recipientId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ dedupeKey: 1 }, { unique: true, sparse: true });

export const NotificationModel = model<NotificationDocument>('Notification', notificationSchema);
