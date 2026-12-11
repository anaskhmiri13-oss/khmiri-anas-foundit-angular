import type { Express } from 'express';
import { hash } from 'bcryptjs';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { MemoryStore } from '../src/store.js';
import type { UserRecord } from '../src/types.js';

export function newApp() {
  const store = new MemoryStore();
  return { app: createApp(store), store };
}

export async function makeUser(
  store: MemoryStore,
  options: {
    fullName?: string;
    email?: string;
    phone?: string | null;
    role?: 'MEMBER' | 'ADMIN';
    accountStatus?: 'ACTIVE' | 'SUSPENDED';
  } = {}
): Promise<UserRecord> {
  const email = options.email ?? 'member@example.com';
  const user = await store.createUser({
    fullName: options.fullName ?? 'Utilisateur Test',
    email,
    passwordHash: await hash('password123', 10),
    phone: options.phone,
  });
  if (options.role) user.role = options.role;
  if (options.accountStatus) user.accountStatus = options.accountStatus;
  return user;
}

export async function makeCategory(store: MemoryStore) {
  return store.createCategory({ name: 'Électronique', description: 'Téléphones et accessoires' });
}

export async function login(
  app: Express,
  email = 'member@example.com',
  password = 'password123'
): Promise<string> {
  const response = await request(app)
    .post('/api/auth/login')
    .send({ email, password });

  if (response.status !== 200) {
    throw new Error(`Login failed: ${JSON.stringify(response.body)}`);
  }
  return response.body.token as string;
}

export async function makeReport(
  store: MemoryStore,
  categoryId: string,
  userId: string,
  overrides: Partial<{
    title: string;
    type: 'LOST' | 'FOUND';
    city: string;
    moderationStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  }> = {}
) {
  return store.createReport({
    title: 'iPhone 14 Pro noir',
    description: 'Téléphone retrouvé près de la bibliothèque universitaire.',
    type: 'FOUND',
    country: 'Tunisie',
    city: 'Tunis',
    locationDetails: null,
    itemDate: new Date('2026-11-28T00:00:00Z'),
    imageUrl: null,
    userId,
    categoryId,
    moderationStatus: 'APPROVED',
    resolutionStatus: 'OPEN',
    ...overrides,
  });
}

export const reportPayload = (categoryId: string) => ({
  title: 'iPhone 14 Pro noir',
  description: 'Téléphone retrouvé près de la bibliothèque universitaire.',
  type: 'FOUND',
  categoryId,
  country: 'Tunisie',
  city: 'Tunis',
  locationDetails: 'El Manar',
  itemDate: '2026-11-28',
});
