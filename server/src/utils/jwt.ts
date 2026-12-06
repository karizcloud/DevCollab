import jwt from 'jsonwebtoken';
import type { SignOptions } from 'jsonwebtoken';
import { Types } from 'mongoose';
import { config } from '../config';

export interface JwtPayload {
  userId: string;
}

export function signToken(userId: string | Types.ObjectId) {
  const options: SignOptions = { expiresIn: config.jwtExpiresIn as SignOptions['expiresIn'] };
  return jwt.sign({ userId: userId.toString() }, config.jwtSecret, options);
}

export function verifyToken(token: string) {
  return jwt.verify(token, config.jwtSecret) as JwtPayload;
}
