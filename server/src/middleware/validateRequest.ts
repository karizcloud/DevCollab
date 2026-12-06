import { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError';

type FieldLocation = 'body' | 'params' | 'query';
type Validator = (value: unknown, req: Request) => string | null;

export interface FieldRule {
  location?: FieldLocation;
  validate: Validator;
}

export type ValidationSchema = Record<string, FieldRule[]>;

export function validateRequest(schema: ValidationSchema) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const errors: string[] = [];

    Object.entries(schema).forEach(([field, rules]) => {
      rules.forEach((rule) => {
        const source = req[rule.location ?? 'body'] as Record<string, unknown>;
        const error = rule.validate(source[field], req);

        if (error) {
          errors.push(error);
        }
      });
    });

    if (errors.length > 0) {
      return next(new AppError(errors.join(', '), 400));
    }

    next();
  };
}

export const validators = {
  required:
    (label: string): Validator =>
    (value) => {
      if (value === undefined || value === null || value === '') {
        return `${label} is required`;
      }
      return null;
    },
  string:
    (label: string, min = 1, max = Number.MAX_SAFE_INTEGER): Validator =>
    (value) => {
      if (value === undefined || value === null) return null;
      if (typeof value !== 'string') return `${label} must be a string`;
      const trimmed = value.trim();
      if (trimmed.length < min) return `${label} must be at least ${min} characters`;
      if (trimmed.length > max) return `${label} must be at most ${max} characters`;
      return null;
    },
  email:
    (): Validator =>
    (value) => {
      if (typeof value !== 'string') return 'Email must be a string';
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? null : 'Email must be valid';
    },
  stringArray:
    (label: string): Validator =>
    (value) => {
      if (value === undefined || value === null) return null;
      if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) {
        return `${label} must be an array of strings`;
      }
      return null;
    },
  objectId:
    (label: string): Validator =>
    (value) => {
      if (typeof value !== 'string' || !/^[0-9a-fA-F]{24}$/.test(value)) {
        return `${label} must be a valid id`;
      }
      return null;
    },
  optionalObjectId:
    (label: string): Validator =>
    (value) => {
      if (value === undefined || value === null || value === '') return null;
      if (typeof value !== 'string' || !/^[0-9a-fA-F]{24}$/.test(value)) {
        return `${label} must be a valid id`;
      }
      return null;
    },
  optionalDate:
    (label: string): Validator =>
    (value) => {
      if (value === undefined || value === null || value === '') return null;
      const parsed = new Date(String(value));
      if (Number.isNaN(parsed.getTime())) {
        return `${label} must be a valid date`;
      }
      return null;
    },
  enum:
    (label: string, values: string[]): Validator =>
    (value) => {
      if (value === undefined || value === null) return null;
      return typeof value === 'string' && values.includes(value)
        ? null
        : `${label} must be one of: ${values.join(', ')}`;
    },
};
