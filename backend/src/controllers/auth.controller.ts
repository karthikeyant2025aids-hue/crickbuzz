import type { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { signAuthToken } from '../middleware/auth.middleware.js';
import { AppError } from '../utils/errors.js';
import { toUserDTO } from '../utils/mappers.js';

export async function signup(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { name, email, password } = req.body as { name: string; email: string; password: string };
    const normalizedEmail = email.trim().toLowerCase();

    const existing = await User.findOne({ email: normalizedEmail }).lean();
    if (existing) {
      throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    // Public signup ALWAYS assigns 'fan' role; admin role escalation is blocked!
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'fan',
      tokenVersion: 0,
    });

    const token = signAuthToken({
      id: String(user._id),
      role: user.role,
      tokenVersion: user.tokenVersion,
    });

    res.status(201).json({
      token,
      user: toUserDTO(user),
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email, password } = req.body as { email: string; password: string };
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
    if (!user) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const token = signAuthToken({
      id: String(user._id),
      role: user.role,
      tokenVersion: user.tokenVersion ?? 0,
    });

    res.status(200).json({
      token,
      user: toUserDTO(user),
    });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await User.findById(req.user!.id);
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    }
    res.status(200).json({ user: toUserDTO(user) });
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    // Increment tokenVersion so existing JWTs are invalidated server-side
    await User.updateOne({ _id: req.user!.id }, { $inc: { tokenVersion: 1 } });
    res.status(200).json({ ok: true, message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
}
