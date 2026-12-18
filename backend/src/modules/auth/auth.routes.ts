import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { db } from '../../config/database';
import { env } from '../../config/env';
import { authenticate } from '../../middlewares/auth.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { AppError } from '../../middlewares/error.middleware';

const router = Router();

const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username wajib diisi'),
  password: z.string().min(1, 'Password wajib diisi'),
});

router.post(
  '/login',
  validateBody(loginSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { username, password } = req.body as z.infer<typeof loginSchema>;
      const user = await db.queryOne<{
        id: number;
        name: string;
        username: string;
        password_hash: string;
        role: 'admin' | 'kasir';
        is_active: number;
      }>('SELECT id, name, username, password_hash, role, is_active FROM users WHERE username = $1', [
        username.toLowerCase(),
      ]);

      if (!user || Number(user.is_active) !== 1) {
        throw new AppError('Username atau password salah, atau akun tidak aktif.', 401);
      }

      const valid = await bcrypt.compare(password, user.password_hash);
      if (!valid) {
        throw new AppError('Username atau password salah.', 401);
      }

      const payload = {
        id: Number(user.id),
        username: user.username,
        name: user.name,
        role: user.role,
      };

      const token = jwt.sign(payload, env.jwtSecret, {
        expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
      });

      res.json({
        success: true,
        data: {
          token,
          user: payload,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/me', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await db.queryOne<{
      id: number;
      name: string;
      username: string;
      role: 'admin' | 'kasir';
      is_active: number;
    }>('SELECT id, name, username, role, is_active FROM users WHERE id = $1', [req.user!.id]);

    if (!user || Number(user.is_active) !== 1) {
      throw new AppError('Akun tidak ditemukan atau dinonaktifkan.', 401);
    }

    res.json({
      success: true,
      data: {
        id: Number(user.id),
        name: user.name,
        username: user.username,
        role: user.role,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
