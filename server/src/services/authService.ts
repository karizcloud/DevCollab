import { AppError } from '../utils/AppError';
import { signToken } from '../utils/jwt';
import { SafeUser, UserModel } from '../models/user.model';

interface RegisterInput {
  name: string;
  email: string;
  password: string;
  bio?: string;
  github?: string;
  skills?: string[];
}

interface LoginInput {
  email: string;
  password: string;
}

interface AuthResult {
  token: string;
  user: SafeUser;
}

export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  const existingUser = await UserModel.findOne({ email: input.email.toLowerCase() });

  if (existingUser) {
    throw new AppError('Email already exists', 409);
  }

  const user = await UserModel.create(input);
  const token = signToken(user._id);

  return { token, user: user.toSafeObject() };
}

export async function authenticateUser(input: LoginInput): Promise<AuthResult> {
  const user = await UserModel.findOne({ email: input.email.toLowerCase() }).select('+password');

  if (!user || !(await user.comparePassword(input.password))) {
    throw new AppError('Invalid email or password', 401);
  }

  const token = signToken(user._id);

  return { token, user: user.toSafeObject() };
}
