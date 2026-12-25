import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { UserRole } from '@krikbuzz/shared';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/errors.js';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  tokenVersion: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      requestId?: string;
    }
  }
}

export interface JwtPayloadData {
  sub: string;
  role: UserRole;
  tv: number;
}

export function signAuthToken(user: { id: string; role: UserRole; tokenVersion: number }): string {
  const payload: JwtPayloadData = {
    sub: user.id,
    role: user.role,
    tv: user.tokenVersion,
  };
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export function verifyAuthToken(token: string): JwtPayloadData {
  const decoded = jwt.verify(token, env.jwtSecret) as jwt.JwtPayload & Partial<JwtPayloadData>;
  if (!decoded.sub || !decoded.role) {
    throw new AppError(401, 'INVALID_TOKEN', 'Invalid authentication token');
  }
  return {
    sub: decoded.sub,
    role: decoded.role,
    tv: typeof decoded.tv === 'number' ? decoded.tv : 0,
  };
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new AppError(401, 'AUTH_REQUIRED', 'Authentication token is required');
    }
    const payload = verifyAuthToken(token);
    const user = await User.findById(payload.sub).select('name email role tokenVersion');
    if (!user) {
      throw new AppError(401, 'INVALID_TOKEN', 'User account not found');
    }
    if ((user.tokenVersion ?? 0) !== payload.tv) {
      throw new AppError(401, 'SESSION_EXPIRED', 'Session has been invalidated. Please log in again.');
    }
    req.user = {
      id: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role,
      tokenVersion: user.tokenVersion ?? 0,
    };
    next();
  } catch (err) {
    if (err instanceof AppError) {
      next(err);
      return;
    }
    next(new AppError(401, 'INVALID_TOKEN', 'Invalid or expired authentication token'));
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      next();
      return;
    }
    const payload = verifyAuthToken(token);
    const user = await User.findById(payload.sub).select('name email role tokenVersion');
    if (user && (user.tokenVersion ?? 0) === payload.tv) {
      req.user = {
        id: String(user._id),
        email: user.email,
        name: user.name,
        role: user.role,
        tokenVersion: user.tokenVersion ?? 0,
      };
    }
  } catch {
    // Ignore invalid optional tokens
  }
  next();
}
