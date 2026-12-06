import { Schema, model, Document, Types } from 'mongoose';

export type ApplicationStatus = 'Pending' | 'Accepted' | 'Rejected';

export interface ApplicationDocument extends Document {
  projectId: Types.ObjectId;
  applicantId: Types.ObjectId;
  message?: string;
  status: ApplicationStatus;
  appliedAt: Date;
  createdAt: Date;
}

const applicationSchema = new Schema<ApplicationDocument>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    applicantId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    message: { type: String, trim: true, maxlength: 1000 },
    status: { type: String, enum: ['Pending', 'Accepted', 'Rejected'], default: 'Pending' },
    appliedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

applicationSchema.index({ projectId: 1, applicantId: 1 }, { unique: true });

export const ApplicationModel = model<ApplicationDocument>('Application', applicationSchema);
