import { Schema, model, Document, Types } from 'mongoose';

export type ProjectStatus = 'Open' | 'Closed';

export interface ProjectDocument extends Document {
  title: string;
  description: string;
  techStack: string[];
  ownerId: Types.ObjectId;
  collaborators: Types.ObjectId[];
  status: ProjectStatus;
  createdAt: Date;
}

const projectSchema = new Schema<ProjectDocument>(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, required: true, trim: true, maxlength: 3000 },
    techStack: [{ type: String, trim: true }],
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    collaborators: { type: [{ type: Schema.Types.ObjectId, ref: 'User' }], default: [] },
    status: { type: String, enum: ['Open', 'Closed'], default: 'Open' },
  },
  { timestamps: true },
);

export const ProjectModel = model<ProjectDocument>('Project', projectSchema);
