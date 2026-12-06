import { Types } from 'mongoose';
import { AppError } from '../utils/AppError';
import { ApplicationModel } from '../models/application.model';
import { ProjectModel } from '../models/project.model';
import { TaskModel } from '../models/task.model';
import { UserModel } from '../models/user.model';

interface ProfileInput {
  name?: string;
  bio?: string;
  github?: string;
  skills?: string[];
}

export async function getUserProfile(userId: Types.ObjectId) {
  const user = await UserModel.findById(userId);
  if (!user) throw new AppError('User not found', 404);

  const accessibleProjectIds = await ProjectModel.find({ $or: [{ ownerId: userId }, { collaborators: userId }] }).distinct('_id');
  const [projectsCreated, acceptedApplications, completedTasks] = await Promise.all([
    ProjectModel.countDocuments({ ownerId: userId }),
    ApplicationModel.countDocuments({ applicantId: userId, status: 'Accepted' }),
    TaskModel.countDocuments({ projectId: { $in: accessibleProjectIds }, status: 'Done', assignedTo: userId }),
  ]);

  return {
    user: user.toSafeObject(),
    statistics: {
      projectsCreated,
      acceptedCollaborations: acceptedApplications,
      completedTasks,
    },
  };
}

export async function updateUserProfile(userId: Types.ObjectId, input: ProfileInput) {
  const user = await UserModel.findById(userId);
  if (!user) throw new AppError('User not found', 404);

  if (input.name !== undefined) user.name = input.name.trim();
  if (input.bio !== undefined) user.bio = input.bio.trim();
  if (input.github !== undefined) user.github = input.github.trim();
  if (input.skills !== undefined) user.skills = input.skills.map((skill) => skill.trim()).filter(Boolean);

  await user.save();
  return user.toSafeObject();
}
