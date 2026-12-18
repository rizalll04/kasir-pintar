import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from '../../config/database';
import { authenticate, authorize } from '../../middlewares/auth.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { AppError } from '../../middlewares/error.middleware';

const router = Router();
router.use(authenticate, authorize('admin'));

const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 karakter'),
  username: z
    .string()
    .trim()
    .min(3, 'Username minimal 3 karakter')
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Username hanya boleh huruf, angka, titik, underscore, atau strip'),
  password: z.string().min(6, 'Password minimal 6 karakter'),
  role: z.enum(['admin', 'kasir']),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(2).optional(),
  password: z.string().min(6).optional(),
  role: z.enum(['admin', 'kasir']).optional(),
  is_active: z.boolean().optional(),
});

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const users = await db.query(
      'SELECT id, name, username, role, is_active, created_at FROM users ORDER BY id ASC'
    );
    res.json({ success: true, data: users });
  } catch (err) {
    next(err);
  }
});

router.post('/', validateBody(createUserSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, username, password, role } = req.body as z.infer<typeof createUserSchema>;
    const hash = await bcrypt.hash(password, 10);
    const created = await db.queryOne(
      `INSERT INTO users (name, username, password_hash, role, is_active)
       VALUES ($1, $2, $3, $4, 1)
       RETURNING id, name, username, role, is_active, created_at`,
      [name, username.toLowerCase(), hash, role]
    );
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', validateBody(updateUserSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Number(req.params.id);
    const existing = await db.queryOne<{ id: number; name: string; role: string; is_active: number }>(
      'SELECT id, name, role, is_active FROM users WHERE id = $1',
      [id]
    );
    if (!existing) throw new AppError('Pengguna tidak ditemukan', 404);

    const body = req.body as z.infer<typeof updateUserSchema>;
    if (id === req.user!.id && body.is_active === false) {
      throw new AppError('Tidak dapat menonaktifkan akun sendiri.', 400);
    }

    const name = body.name ?? existing.name;
    const role = body.role ?? existing.role;
    const isActive = body.is_active === undefined ? existing.is_active : body.is_active ? 1 : 0;

    if (body.password) {
      const hash = await bcrypt.hash(body.password, 10);
      await db.execute(
        `UPDATE users SET name = $1, role = $2, is_active = $3, password_hash = $4, updated_at = CURRENT_TIMESTAMP WHERE id = $5`,
        [name, role, isActive, hash, id]
      );
    } else {
      await db.execute(
        `UPDATE users SET name = $1, role = $2, is_active = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $4`,
        [name, role, isActive, id]
      );
    }

    const updated = await db.queryOne(
      'SELECT id, name, username, role, is_active, created_at FROM users WHERE id = $1',
      [id]
    );
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
