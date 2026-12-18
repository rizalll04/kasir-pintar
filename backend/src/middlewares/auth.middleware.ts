import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from './error.middleware';

export interface AuthUser {
  id: number;
  username: string;
  name: string;
  role: 'admin' | 'kasir';
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new AppError('Akses ditolak. Silakan login terlebih dahulu.', 401));
    return;
  }

  const token = authHeader.slice(7).trim();
  try {
    const decoded = jwt.verify(token, env.jwtSecret) as AuthUser;
    req.user = {
      id: Number(decoded.id),
      username: decoded.username,
      name: decoded.name,
      role: decoded.role,
    };
    next();
  } catch {
    next(new AppError('Sesi login tidak valid atau telah berakhir.', 401));
  }
}

export function authorize(...allowedRoles: Array<'admin' | 'kasir'>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Autentikasi diperlukan.', 401));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError('Anda tidak memiliki izin untuk mengakses fitur ini.', 403));
      return;
    }
    next();
  };
}
