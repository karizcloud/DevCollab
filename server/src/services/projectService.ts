import { Types } from 'mongoose';
import { ApplicationModel } from '../models/application.model';
import { ProjectModel, ProjectStatus } from '../models/project.model';
import { TaskModel } from '../models/task.model';
import { AppError } from '../utils/AppError';

interface ProjectInput {
  title: string;
  description: string;
  techStack?: string[];
  status?: ProjectStatus;
}

const userSelect = 'name email bio github skills createdAt';

export function populateOwner() {
  return { path: 'ownerId', select: userSelect };
}

export function populateCollaborators() {
  return { path: 'collaborators', select: userSelect };
}

function populateProjectRelations() {
  return [populateOwner(), populateCollaborators()];
}

export async function getProjectList() {
  return ProjectModel.find()
    .sort({ createdAt: -1 })
    .populate(populateProjectRelations());
}

export async function getProjectsByOwner(ownerId: Types.ObjectId) {
  return ProjectModel.find({ ownerId })
    .sort({ createdAt: -1 })
    .populate(populateProjectRelations());
}

export async function getProjectById(projectId: string) {
  const project = await ProjectModel.findById(projectId).populate(populateProjectRelations());

  if (!project) {
    throw new AppError('Project not found', 404);
  }

  return project;
}

export async function createNewProject(input: ProjectInput, ownerId: Types.ObjectId) {
  const project = await ProjectModel.create({ ...input, ownerId });
  return project.populate(populateProjectRelations());
}

export async function updateProject(projectId: string, input: Partial<ProjectInput>, ownerId: Types.ObjectId) {
  const project = await ProjectModel.findById(projectId);

  if (!project) {
    throw new AppError('Project not found', 404);
  }

  if (!project.ownerId.equals(ownerId)) {
    throw new AppError('Only the project owner can update this project', 403);
  }

  Object.assign(project, input);
  await project.save();
  return project.populate(populateProjectRelations());
}

export async function deleteProject(projectId: string, ownerId: Types.ObjectId) {
  const project = await ProjectModel.findById(projectId);

  if (!project) {
    throw new AppError('Project not found', 404);
  }

  if (!project.ownerId.equals(ownerId)) {
    throw new AppError('Only the project owner can delete this project', 403);
  }

  await ApplicationModel.deleteMany({ projectId: project._id });
  await TaskModel.deleteMany({ projectId: project._id });
  await project.deleteOne();
}
