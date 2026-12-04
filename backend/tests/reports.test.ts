import request from 'supertest';
import { describe, expect, it } from 'vitest';
import {
  login,
  makeCategory,
  makeReport,
  makeUser,
  newApp,
  reportPayload,
} from './helpers.js';

describe('report routes', () => {
  it('only lists approved and non-deleted reports publicly', async () => {
    const { app, store } = newApp();
    const category = await makeCategory(store);
    const author = await makeUser(store);
    await makeReport(store, category.id, author.id);
    await makeReport(store, category.id, author.id, {
      moderationStatus: 'PENDING',
      title: 'Annonce en attente',
    });
    const deleted = await makeReport(store, category.id, author.id, {
      title: 'Annonce supprimée',
    });
    await store.softDeleteReport(deleted.id);

    const response = await request(app).get('/api/reports');

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(1);
    expect(response.body.items[0].title).toBe('iPhone 14 Pro noir');
    expect(response.body.items[0]).not.toHaveProperty('userId');
  });

  it('creates an immediately public report for an authenticated member', async () => {
    const { app, store } = newApp();
    const category = await makeCategory(store);
    const author = await makeUser(store);
    const token = await login(app);

    const anonymous = await request(app)
      .post('/api/reports')
      .send(reportPayload(category.id));
    expect(anonymous.status).toBe(401);

    const response = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${token}`)
      .send(reportPayload(category.id));

    expect(response.status).toBe(201);
    expect(response.body.report.moderationStatus).toBe('APPROVED');
    expect(response.body.report.resolutionStatus).toBe('OPEN');
    expect((await store.findReportById(response.body.report.id))?.userId).toBe(
      author.id
    );

    const publicList = await request(app).get('/api/reports');
    expect(publicList.status).toBe(200);
    expect(publicList.body.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: response.body.report.id }),
      ])
    );

    const detail = await request(app).get(
      `/api/reports/${response.body.report.id}`
    );
    expect(detail.status).toBe(200);
    expect(detail.body.report.ownerId).toBe(author.id);
  });

  it('rejects an unknown category and a future date', async () => {
    const { app, store } = newApp();
    await makeCategory(store);
    await makeUser(store);
    const token = await login(app);

    const unknownCategory = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${token}`)
      .send(reportPayload('00000000-0000-4000-8000-000000000000'));
    expect(unknownCategory.status).toBe(400);
    expect(unknownCategory.body.error.code).toBe('CATEGORY_UNAVAILABLE');

    const future = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...reportPayload((await store.listCategories(false))[0].id), itemDate: '2099-01-01' });
    expect(future.status).toBe(400);
  });

  it('enforces ownership on update and delete', async () => {
    const { app, store } = newApp();
    const category = await makeCategory(store);
    const owner = await makeUser(store);
    const report = await makeReport(store, category.id, owner.id);
    await makeUser(store, { email: 'other@example.com' });

    const otherToken = await login(app, 'other@example.com');
    const forbidden = await request(app)
      .patch(`/api/reports/${report.id}`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ title: 'Titre modifié' });
    expect(forbidden.status).toBe(403);

    const ownerToken = await login(app);
    const updated = await request(app)
      .patch(`/api/reports/${report.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Titre modifié par le propriétaire' });
    expect(updated.status).toBe(200);
    expect(updated.body.report.moderationStatus).toBe('APPROVED');

    const stillPublic = await request(app).get('/api/reports');
    expect(stillPublic.body.items).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: report.id })])
    );
    expect((await request(app).get(`/api/reports/${report.id}`)).status).toBe(200);

    const removed = await request(app)
      .delete(`/api/reports/${report.id}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(removed.status).toBe(204);
    expect((await request(app).get('/api/reports')).body.total).toBe(0);
  });

  it('lets an admin approve a report and filters work', async () => {
    const { app, store } = newApp();
    const category = await makeCategory(store);
    const author = await makeUser(store);
    const pending = await makeReport(store, category.id, author.id, {
      moderationStatus: 'PENDING',
      type: 'LOST',
      city: 'Ariana',
    });
    await makeReport(store, category.id, author.id, { city: 'Tunis' });
    await makeUser(store, { email: 'admin@example.com', role: 'ADMIN' });
    const adminToken = await login(app, 'admin@example.com');

    const hiddenBeforeApproval = await request(app).get(
      `/api/reports/${pending.id}`
    );
    expect(hiddenBeforeApproval.status).toBe(404);

    const approved = await request(app)
      .patch(`/api/reports/${pending.id}/moderation`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ moderationStatus: 'APPROVED' });
    expect(approved.status).toBe(200);
    expect(approved.body.report.moderationStatus).toBe('APPROVED');

    const visibleAfterApproval = await request(app).get(
      `/api/reports/${pending.id}`
    );
    expect(visibleAfterApproval.status).toBe(200);
    expect(visibleAfterApproval.body.report.ownerId).toBe(author.id);

    const filtered = await request(app).get('/api/reports?type=LOST&q=Ariana');
    expect(filtered.body.total).toBe(1);
    expect(filtered.body.items[0].city).toBe('Ariana');
  });

  it('filters by keyword, type, category, country and city', async () => {
    const { app, store } = newApp();
    const electronics = await makeCategory(store);
    const books = await store.createCategory({
      name: 'Livres',
      description: 'Romans et manuels',
    });
    const author = await makeUser(store);

    const target = await makeReport(store, electronics.id, author.id, {
      title: 'iPhone perdu',
      type: 'LOST',
      city: 'Ariana',
    });
    await store.createReport({
      title: 'Roman retrouvé',
      description: 'Livre retrouvé en librairie.',
      type: 'FOUND',
      country: 'France',
      city: 'Paris',
      locationDetails: null,
      itemDate: new Date('2026-11-27T00:00:00Z'),
      imageUrl: null,
      userId: author.id,
      categoryId: books.id,
      moderationStatus: 'APPROVED',
      resolutionStatus: 'OPEN',
    });

    const queries = [
      'q=iPhone',
      'type=LOST',
      `categoryId=${electronics.id}`,
      'country=Tunisie',
      'city=Ariana',
    ];

    for (const query of queries) {
      const response = await request(app).get(`/api/reports?${query}`);
      expect(response.status).toBe(200);
      expect(response.body.total).toBe(1);
      expect(response.body.items[0].id).toBe(target.id);
    }

    expect((await store.findReportById(target.id))?.title).toBe('iPhone perdu');
  });

  it('hides resolved reports from public list and detail endpoints', async () => {
    const { app, store } = newApp();
    const category = await makeCategory(store);
    const author = await makeUser(store);

    const open = await makeReport(store, category.id, author.id, {
      title: 'Annonce ouverte',
    });
    const resolved = await makeReport(store, category.id, author.id, {
      title: 'Annonce résolue',
    });
    await store.updateReport(resolved.id, { resolutionStatus: 'RESOLVED' });

    const inProgress = await makeReport(store, category.id, author.id, {
      title: 'Annonce en cours',
    });
    await store.updateReport(inProgress.id, { resolutionStatus: 'IN_PROGRESS' });

    const list = await request(app).get('/api/reports');

    expect(list.status).toBe(200);
    expect(list.body.total).toBe(2);
    const publicIds = list.body.items.map((item: { id: string }) => item.id);
    expect(publicIds).toEqual(expect.arrayContaining([open.id, inProgress.id]));
    expect(publicIds).not.toContain(resolved.id);

    const resolvedDetail = await request(app).get(`/api/reports/${resolved.id}`);
    expect(resolvedDetail.status).toBe(404);

    const inProgressDetail = await request(app).get(
      `/api/reports/${inProgress.id}`
    );
    expect(inProgressDetail.status).toBe(200);
  });

});
