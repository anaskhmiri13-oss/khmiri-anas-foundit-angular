import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { config } from '../src/config.js';
import { login, makeUser, newApp } from './helpers.js';

describe('auth routes', () => {
  it('normalizes the email and never returns the password hash', async () => {
    const { app, store } = newApp();

    const response = await request(app).post('/api/auth/register').send({
      fullName: 'Anas Khmiri',
      email: '  Anas@Example.COM  ',
      password: 'motdepasse123',
    });

    expect(response.status).toBe(201);
    expect(response.body.user.email).toBe('anas@example.com');
    expect(response.body.user.role).toBe('MEMBER');
    expect(response.body.user).not.toHaveProperty('passwordHash');
    expect((await store.findUserByEmail('anas@example.com'))?.id).toBe(
      response.body.user.id
    );
  });

  it('rejects a duplicate email', async () => {
    const { app } = newApp();
    const payload = {
      fullName: 'Anas Khmiri',
      email: 'anas@example.com',
      password: 'motdepasse123',
    };

    await request(app).post('/api/auth/register').send(payload);
    const response = await request(app).post('/api/auth/register').send(payload);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('rejects invalid credentials and missing tokens', async () => {
    const { app } = newApp();
    const { app: appWithUser, store } = newApp();
    await makeUser(store);

    const wrong = await request(appWithUser)
      .post('/api/auth/login')
      .send({ email: 'member@example.com', password: 'incorrect' });
    expect(wrong.status).toBe(401);

    const me = await request(app).get('/api/auth/me');
    expect(me.status).toBe(401);
  });

  it('returns a token usable on /auth/me', async () => {
    const { app, store } = newApp();
    await makeUser(store);

    const token = await login(app);
    const response = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe('member@example.com');
  });

  it('lets a member update only their public profile fields', async () => {
    const { app, store } = newApp();
    const member = await makeUser(store);
    const token = await login(app);
    const response = await request(app).patch('/api/auth/me').set('Authorization', `Bearer ${token}`).send({ fullName: 'Nouveau Nom', phone: '12345678' });
    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({ id: member.id, fullName: 'Nouveau Nom', phone: '12345678', role: 'MEMBER' });
    expect(response.body.user).not.toHaveProperty('passwordHash');
    const forbiddenFields = await request(app).patch('/api/auth/me').set('Authorization', `Bearer ${token}`).send({ role: 'ADMIN' });
    expect(forbiddenFields.status).toBe(400);
  });

  it('restricts account administration and summary to admins', async () => {
    const { app, store } = newApp();
    const member = await makeUser(store);
    await makeUser(store, { email: 'admin@example.com', role: 'ADMIN' });
    const memberToken = await login(app);
    const adminToken = await login(app, 'admin@example.com');
    expect((await request(app).get('/api/auth/users').set('Authorization', `Bearer ${memberToken}`)).status).toBe(403);
    const users = await request(app).get('/api/auth/users').set('Authorization', `Bearer ${adminToken}`);
    expect(users.status).toBe(200);
    expect(users.body.items).toHaveLength(2);
    const suspended = await request(app).patch(`/api/auth/users/${member.id}/status`).set('Authorization', `Bearer ${adminToken}`).send({ accountStatus: 'SUSPENDED' });
    expect(suspended.body.user.accountStatus).toBe('SUSPENDED');
    expect((await request(app).get('/api/auth/admin/summary').set('Authorization', `Bearer ${adminToken}`)).body.summary.suspendedUsers).toBe(1);
  });

  it('blocks a suspended account', async () => {
    const { app, store } = newApp();
    await makeUser(store, { accountStatus: 'SUSPENDED' });

    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({ email: 'member@example.com', password: 'password123' });
    expect(loginResponse.status).toBe(403);
  });

  it('rejects malformed and expired JWTs', async () => {
    const { app } = newApp();

    const malformed = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer not-a-jwt');
    expect(malformed.status).toBe(401);
    expect(malformed.body.error.message).toBe('Invalid or expired token');

    const expired = jwt.sign(
      { sub: 'user-id', role: 'MEMBER' },
      config.jwtSecret,
      { expiresIn: -60 }
    );
    const response = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expired}`);
    expect(response.status).toBe(401);
    expect(response.body.error.message).toBe('Invalid or expired token');
  });
});
