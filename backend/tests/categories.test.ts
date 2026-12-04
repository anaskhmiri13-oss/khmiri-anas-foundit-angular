import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { login, makeCategory, makeUser, newApp } from './helpers.js';

describe('category routes', () => {
  it('exposes only active categories publicly', async () => {
    const { app, store } = newApp();
    const active = await makeCategory(store);
    const inactive = await store.createCategory({ name: 'Livres' });
    await store.updateCategory(inactive.id, { isActive: false });

    const response = await request(app).get('/api/categories');

    expect(response.status).toBe(200);
    expect(response.body.items).toHaveLength(1);
    expect(response.body.items[0].id).toBe(active.id);
  });

  it('requires an administrator to list all categories, including inactive ones', async () => {
    const { app, store } = newApp();
    const active = await makeCategory(store);
    const inactive = await store.createCategory({ name: 'Livres' });
    await store.updateCategory(inactive.id, { isActive: false });

    const anonymous = await request(app).get('/api/categories/admin');
    expect(anonymous.status).toBe(401);

    await makeUser(store);
    const memberToken = await login(app);
    const member = await request(app)
      .get('/api/categories/admin')
      .set('Authorization', `Bearer ${memberToken}`);
    expect(member.status).toBe(403);

    await makeUser(store, { email: 'admin@example.com', role: 'ADMIN' });
    const adminToken = await login(app, 'admin@example.com');
    const admin = await request(app)
      .get('/api/categories/admin')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(admin.status).toBe(200);
    expect(admin.body.items).toHaveLength(2);
    expect(admin.body.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: active.id, isActive: true }),
        expect.objectContaining({ id: inactive.id, isActive: false }),
      ])
    );
  });

  it('requires an admin token to create a category', async () => {
    const { app, store } = newApp();
    await makeUser(store);

    const anonymous = await request(app)
      .post('/api/categories')
      .send({ name: 'Livres' });
    expect(anonymous.status).toBe(401);

    const memberToken = await login(app);
    const member = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ name: 'Livres' });
    expect(member.status).toBe(403);

    await makeUser(store, { email: 'admin@example.com', role: 'ADMIN' });
    const adminToken = await login(app, 'admin@example.com');
    const admin = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Livres', description: 'Romans et essais' });
    expect(admin.status).toBe(201);
    expect(admin.body.category.name).toBe('Livres');
  });

  it('rejects a duplicate category name', async () => {
    const { app, store } = newApp();
    await makeCategory(store);
    await makeUser(store, { email: 'admin@example.com', role: 'ADMIN' });
    const token = await login(app, 'admin@example.com');

    const response = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'électronique' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('CATEGORY_TAKEN');
  });
});
