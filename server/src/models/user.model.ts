import bcrypt from 'bcryptjs';
import { Schema, model, Document } from 'mongoose';

export interface UserDocument extends Document {
  name: string;
  email: string;
  password: string;
  bio?: string;
  github?: string;
  skills: string[];
  createdAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
  toSafeObject(): SafeUser;
}

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  bio?: string;
  github?: string;
  skills: string[];
  createdAt: Date;
}

const userSchema = new Schema<UserDocument>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    password: { type: String, required: true, minlength: 8, select: false },
    bio: { type: String, trim: true, maxlength: 500 },
    github: { type: String, trim: true, maxlength: 200 },
    skills: [{ type: String, trim: true }],
  },
  { timestamps: true },
);

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) {
    return next();
  }

  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = function comparePassword(candidatePassword: string) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.toSafeObject = function toSafeObject(): SafeUser {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    bio: this.bio,
    github: this.github,
    skills: this.skills ?? [],
    createdAt: this.createdAt,
  };
};

export const UserModel = model<UserDocument>('User', userSchema);
