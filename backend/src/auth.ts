import type { NextFunction, Request, Response } from 'express';
import { Router } from 'express';
import { compare, hash } from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { config } from './config.js';
import {
  asyncHandler,
  badRequest,
  conflict,
  forbidden,
  notFound,
  unauthorized,
} from './errors.js';
import type { Store } from './store.js';
import type { PublicUser, UserRecord, UserRole } from './types.js';

export interface AuthInfo {
  userId: string;
  role: UserRole;
}

export type AuthedRequest = Request & { auth: AuthInfo };

const emailField = z.string().trim().toLowerCase().pipe(z.email());

export const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: emailField,
  password: z.string().min(8).max(128),
  phone: z.string().trim().max(30).optional(),
});

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(30).nullable().optional(),
}).refine(value => Object.keys(value).length > 0, 'Provide at least one profile field');

const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1),
});

export function publicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    accountStatus: user.accountStatus,
    createdAt: user.createdAt,
  };
}

export function requireAuth(store: Store) {
  return asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
    const header = req.header('authorization');
    if (!header?.startsWith('Bearer ')) {
      throw unauthorized();
    }

    let payload: jwt.JwtPayload;
    try {
      const decoded = jwt.verify(header.slice(7), config.jwtSecret);
      if (typeof decoded === 'string') throw new Error('Invalid payload');
      payload = decoded;
    } catch {
      throw unauthorized('Invalid or expired token');
    }

    if (!payload.sub) throw unauthorized();

    const user = await store.findUserById(payload.sub);
    if (!user) throw unauthorized();
    if (user.accountStatus !== 'ACTIVE') {
      throw forbidden('Account suspended');
    }

    (req as AuthedRequest).auth = { userId: user.id, role: user.role };
    next();
  });
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  const auth = (req as Partial<AuthedRequest>).auth;
  if (!auth || auth.role !== 'ADMIN') {
    next(forbidden('Administrator role required'));
    return;
  }
  next();
}

export function authRouter(store: Store): Router {
  const router = Router();

  router.post(
    '/register',
    asyncHandler(async (req, res) => {
      const data = registerSchema.parse(req.body);

      if (await store.findUserByEmail(data.email)) {
        throw conflict('Email already registered', 'EMAIL_TAKEN');
      }

      const user = await store.createUser({
        fullName: data.fullName,
        email: data.email,
        passwordHash: await hash(data.password, 10),
        phone: data.phone,
      });

      res.status(201).json({ user: publicUser(user) });
    })
  );

  router.post(
    '/login',
    asyncHandler(async (req, res) => {
      const data = loginSchema.parse(req.body);
      const user = await store.findUserByEmail(data.email);

      if (!user || !(await compare(data.password, user.passwordHash))) {
        throw unauthorized('Invalid email or password');
      }
      if (user.accountStatus !== 'ACTIVE') {
        throw forbidden('Account suspended');
      }

      const token = jwt.sign(
        { sub: user.id, role: user.role },
        config.jwtSecret,
        { expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'] }
      );

      res.json({ token, user: publicUser(user) });
    })
  );

  router.post('/logout', requireAuth(store), (_req, res) => {
    // JWT is stateless: the client must discard its token.
    res.json({ message: 'Logged out. Discard the token on the client side.' });
  });

  router.get(
    '/me',
    requireAuth(store),
    asyncHandler(async (req, res) => {
      const auth = (req as AuthedRequest).auth;
      const user = await store.findUserById(auth.userId);
      if (!user) throw notFound('User not found');
      res.json({ user: publicUser(user) });
    })
  );

  router.patch('/me', requireAuth(store), asyncHandler(async (req, res) => {
    const data = updateProfileSchema.parse(req.body);
    const auth = (req as AuthedRequest).auth;
    const user = await store.updateUser(auth.userId, data);
    res.json({ user: publicUser(user) });
  }));

  router.get('/users', requireAuth(store), requireAdmin, asyncHandler(async (_req, res) => {
    res.json({ items: (await store.listUsers()).map(publicUser) });
  }));

  router.patch('/users/:id/status', requireAuth(store), requireAdmin, asyncHandler(async (req, res) => {
    const { accountStatus } = z.object({ accountStatus: z.enum(['ACTIVE', 'SUSPENDED']) }).parse(req.body);
    const id = req.params.id as string;
    const user = await store.findUserById(id);
    if (!user) throw notFound('User not found');
    if (user.id === (req as AuthedRequest).auth.userId && accountStatus === 'SUSPENDED') {
      throw badRequest('Administrators cannot suspend their own account', 'CANNOT_SUSPEND_SELF');
    }
    res.json({ user: publicUser(await store.updateUser(id, { accountStatus })) });
  }));

  router.get('/admin/summary', requireAuth(store), requireAdmin, asyncHandler(async (_req, res) => {
    res.json({ summary: await store.getAdminSummary() });
  }));

  return router;
}
