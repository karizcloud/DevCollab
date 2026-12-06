import { Types } from 'mongoose';
import { ApplicationModel } from '../models/application.model';
import { ProjectModel } from '../models/project.model';
import { TaskModel } from '../models/task.model';
import { AppError } from '../utils/AppError';
import { createNotification } from './notificationService';

const applicantPopulate = {
  path: 'applicantId',
  select: 'name email bio github skills createdAt',
};

const projectPopulate = {
  path: 'projectId',
  select: 'title description techStack ownerId collaborators status createdAt',
  populate: [
    { path: 'ownerId', select: 'name email bio github skills createdAt' },
    { path: 'collaborators', select: 'name email bio github skills createdAt' },
  ],
};

export async function createApplication(
  projectId: string,
  applicantId: Types.ObjectId,
  message?: string,
) {
  const project = await ProjectModel.findById(projectId);

  if (!project) {
    throw new AppError('Project not found', 404);
  }

  if (project.ownerId.equals(applicantId)) {
    throw new AppError('You cannot apply to your own project', 400);
  }

  if (project.status === 'Closed') {
    throw new AppError('This project is closed and no longer accepting applications', 400);
  }

  const existingApplication = await ApplicationModel.findOne({ projectId, applicantId });

  if (existingApplication) {
    throw new AppError('You have already applied to this project', 409);
  }

  const application = await ApplicationModel.create({ projectId, applicantId, message });
  await createNotification({
    recipientId: project.ownerId,
    type: 'Application',
    title: 'New project application',
    message: `A developer applied to ${project.title}.`,
    relatedProjectId: project._id,
    relatedApplicationId: application._id,
    dedupeKey: `application:${application._id}:received`,
  });
  return application.populate([applicantPopulate, projectPopulate]);
}

export async function getApplicationsByApplicant(applicantId: Types.ObjectId) {
  return ApplicationModel.find({ applicantId })
    .sort({ appliedAt: -1 })
    .populate([applicantPopulate, projectPopulate]);
}

export async function getReceivedApplications(ownerId: Types.ObjectId) {
  const ownerProjects = await ProjectModel.find({ ownerId }).select('_id');
  const projectIds = ownerProjects.map((project) => project._id);

  return ApplicationModel.find({ projectId: { $in: projectIds } })
    .sort({ appliedAt: -1 })
    .populate([applicantPopulate, projectPopulate]);
}

export async function updateApplicationStatus(
  applicationId: string,
  ownerId: Types.ObjectId,
  status: 'Accepted' | 'Rejected',
) {
  const application = await ApplicationModel.findById(applicationId);

  if (!application) {
    throw new AppError('Application not found', 404);
  }

  const project = await ProjectModel.findById(application.projectId);

  if (!project) {
    throw new AppError('Project not found', 404);
  }

  if (!project.ownerId.equals(ownerId)) {
    throw new AppError('Only the project owner can update this application', 403);
  }

  application.status = status;
  await application.save();

  if (status === 'Accepted') {
    await ProjectModel.findByIdAndUpdate(project._id, {
      $addToSet: { collaborators: application.applicantId },
    });
    await createNotification({
      recipientId: application.applicantId,
      type: 'ApplicationAccepted',
      title: 'Application accepted',
      message: `You were accepted as a collaborator on ${project.title}.`,
      relatedProjectId: project._id,
      relatedApplicationId: application._id,
      dedupeKey: `application:${application._id}:accepted`,
    });
    await createNotification({
      recipientId: application.applicantId,
      type: 'CollaboratorAdded',
      title: 'Collaborator added',
      message: `You were added to ${project.title}.`,
      relatedProjectId: project._id,
      dedupeKey: `project:${project._id}:collaborator-added:${application.applicantId}`,
    });
  } else {
    await ProjectModel.findByIdAndUpdate(project._id, {
      $pull: { collaborators: application.applicantId },
    });
    await TaskModel.updateMany(
      { projectId: project._id, assignedTo: application.applicantId },
      { $set: { assignedTo: null } },
    );
    await createNotification({
      recipientId: application.applicantId,
      type: 'ApplicationRejected',
      title: 'Application rejected',
      message: `Your application to ${project.title} was rejected.`,
      relatedProjectId: project._id,
      relatedApplicationId: application._id,
      dedupeKey: `application:${application._id}:rejected`,
    });
    await createNotification({
      recipientId: application.applicantId,
      type: 'CollaboratorRemoved',
      title: 'Collaborator removed',
      message: `You were removed from ${project.title}.`,
      relatedProjectId: project._id,
      dedupeKey: `project:${project._id}:collaborator-removed:${application.applicantId}`,
    });
  }

  return application.populate([applicantPopulate, projectPopulate]);
}
