import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import {
  login,
  makeCategory,
  makeReport,
  makeUser,
  newApp,
  reportPayload,
} from './helpers.js';

describe('report routes', () => {
  it('routes GET /mine to listUserReports without looking up a report by id', async () => {
    const { app, store } = newApp();
    const owner = await makeUser(store);
    const listUserReports = vi.spyOn(store, 'listUserReports');
    const findReportById = vi.spyOn(store, 'findReportById');
    const ownerToken = await login(app);

    const response = await request(app)
      .get('/api/reports/mine?page=1&pageSize=50')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(response.status).toBe(200);
    expect(listUserReports).toHaveBeenCalledOnce();
    expect(listUserReports).toHaveBeenCalledWith(owner.id, {
      q: undefined,
      type: undefined,
      categoryId: undefined,
      country: undefined,
      city: undefined,
      dateFrom: undefined,
      dateTo: undefined,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      moderationStatus: undefined,
      resolutionStatus: undefined,
    });
    expect(findReportById).not.toHaveBeenCalled();
  });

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

  it('creates a pending report for administrator moderation', async () => {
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
    expect(response.body.report.moderationStatus).toBe('PENDING');
    expect(response.body.report.resolutionStatus).toBe('OPEN');
    expect((await store.findReportById(response.body.report.id))?.userId).toBe(
      author.id
    );

    const publicList = await request(app).get('/api/reports');
    expect(publicList.status).toBe(200);
    expect(publicList.body.items).not.toEqual(expect.arrayContaining([expect.objectContaining({ id: response.body.report.id })]));

    const detail = await request(app).get(`/api/reports/${response.body.report.id}`);
    expect(detail.status).toBe(404);
    const admin = await makeUser(store, { email: 'admin@example.com', role: 'ADMIN' });
    const adminToken = await login(app, admin.email);
    await request(app).patch(`/api/reports/${response.body.report.id}/moderation`).set('Authorization', `Bearer ${adminToken}`).send({moderationStatus:'APPROVED'}).expect(200);
    const publicDetail = await request(app).get(`/api/reports/${response.body.report.id}`);
    expect(publicDetail.status).toBe(200);
    expect(publicDetail.body.report.ownerId).toBe(author.id);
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

    const invalidCalendarDate = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...reportPayload((await store.listCategories(false))[0].id), itemDate: '2026-02-30' });
    expect(invalidCalendarDate.status).toBe(400);
  });

  it('accepts a supported image data URI and rejects mismatched image bytes', async () => {
    const { app, store } = newApp();
    const category = await makeCategory(store);
    await makeUser(store);
    const token = await login(app);
    const validJpeg = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString('base64')}`;

    const accepted = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...reportPayload(category.id), imageUrl: validJpeg });
    expect(accepted.status).toBe(201);
    expect(accepted.body.report.imageUrl).toBe(validJpeg);

    const rejected = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...reportPayload(category.id), imageUrl: 'data:image/png;base64,not-a-png' });
    expect(rejected.status).toBe(400);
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
    expect(updated.body.report.moderationStatus).toBe('PENDING');

    const stillPublic = await request(app).get('/api/reports');
    expect(stillPublic.body.items).not.toEqual(expect.arrayContaining([expect.objectContaining({ id: report.id })]));
    expect((await request(app).get(`/api/reports/${report.id}`)).status).toBe(404);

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

  it('lists all non-deleted reports of the authenticated user with filters', async () => {
    const { app, store } = newApp();
    const category = await makeCategory(store);
    const owner = await makeUser(store);
    const other = await makeUser(store, { email: 'other@example.com' });

    const lostPending = await makeReport(store, category.id, owner.id, {
      title: 'Clés perdues',
      type: 'LOST',
      moderationStatus: 'PENDING',
    });
    const foundApproved = await makeReport(store, category.id, owner.id, {
      title: 'Montre trouvée',
      type: 'FOUND',
      moderationStatus: 'APPROVED',
    });
    const resolved = await makeReport(store, category.id, owner.id, {
      title: 'Sac résolu',
      type: 'FOUND',
      moderationStatus: 'APPROVED',
    });
    await store.updateReport(resolved.id, { resolutionStatus: 'RESOLVED' });
    const rejected = await makeReport(store, category.id, owner.id, {
      title: 'Annonce refusée',
      type: 'LOST',
      moderationStatus: 'REJECTED',
    });
    const deleted = await makeReport(store, category.id, owner.id, {
      title: 'Annonce supprimée',
    });
    await store.softDeleteReport(deleted.id);

    await makeReport(store, category.id, other.id, {
      title: 'Annonce d’un autre membre',
    });

    const anonymous = await request(app).get('/api/reports/mine');
    expect(anonymous.status).toBe(401);

    const ownerToken = await login(app);
    const allMine = await request(app)
      .get('/api/reports/mine')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(allMine.status).toBe(200);
    expect(allMine.body.total).toBe(4);
    expect(allMine.body.items.map((item: { id: string }) => item.id)).toEqual(
      expect.arrayContaining([
        lostPending.id,
        foundApproved.id,
        resolved.id,
        rejected.id,
      ])
    );

    const pendingOnly = await request(app)
      .get('/api/reports/mine?moderationStatus=PENDING&type=LOST')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(pendingOnly.status).toBe(200);
    expect(pendingOnly.body.total).toBe(1);
    expect(pendingOnly.body.items[0].id).toBe(lostPending.id);

    const resolvedOnly = await request(app)
      .get('/api/reports/mine?resolutionStatus=RESOLVED')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(resolvedOnly.status).toBe(200);
    expect(resolvedOnly.body.total).toBe(1);
    expect(resolvedOnly.body.items[0].id).toBe(resolved.id);

    const searchMine = await request(app)
      .get('/api/reports/mine?q=Montre')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(searchMine.status).toBe(200);
    expect(searchMine.body.total).toBe(1);
    expect(searchMine.body.items[0].id).toBe(foundApproved.id);
  });

  it('lets owner or admin fetch a non-approved or resolved report via /mine/:id', async () => {
    const { app, store } = newApp();
    const category = await makeCategory(store);
    const owner = await makeUser(store);
    await makeUser(store, { email: 'other@example.com' });
    await makeUser(store, { email: 'admin@example.com', role: 'ADMIN' });

    const pending = await makeReport(store, category.id, owner.id, {
      moderationStatus: 'PENDING',
    });

    const ownerToken = await login(app);
    const otherToken = await login(app, 'other@example.com');
    const adminToken = await login(app, 'admin@example.com');

    expect((await request(app).get(`/api/reports/mine/${pending.id}`)).status).toBe(401);
    expect(
      (
        await request(app)
          .get(`/api/reports/mine/${pending.id}`)
          .set('Authorization', `Bearer ${otherToken}`)
      ).status
    ).toBe(403);

    const ownerResponse = await request(app)
      .get(`/api/reports/mine/${pending.id}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerResponse.status).toBe(200);
    expect(ownerResponse.body.report.id).toBe(pending.id);
    expect(ownerResponse.body.report.ownerId).toBe(owner.id);

    const adminResponse = await request(app)
      .get(`/api/reports/mine/${pending.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminResponse.status).toBe(200);
    expect(adminResponse.body.report.id).toBe(pending.id);
  });

  it('lets the owner or an admin mark an approved report as resolved and hides it publicly', async () => {
    const { app, store } = newApp();
    const category = await makeCategory(store);
    const owner = await makeUser(store);
    await makeUser(store, { email: 'other@example.com' });
    await makeUser(store, { email: 'admin@example.com', role: 'ADMIN' });

    const approvedByOwner = await makeReport(store, category.id, owner.id, {
      title: 'Annonce approuvée 1',
      moderationStatus: 'APPROVED',
    });
    const approvedForAdmin = await makeReport(store, category.id, owner.id, {
      title: 'Annonce approuvée 2',
      moderationStatus: 'APPROVED',
    });
    const pending = await makeReport(store, category.id, owner.id, {
      title: 'Annonce en attente',
      moderationStatus: 'PENDING',
    });
    const rejected = await makeReport(store, category.id, owner.id, {
      title: 'Annonce refusée',
      moderationStatus: 'REJECTED',
    });
    const deleted = await makeReport(store, category.id, owner.id, {
      title: 'Annonce supprimée',
      moderationStatus: 'APPROVED',
    });
    await store.softDeleteReport(deleted.id);

    const ownerToken = await login(app);
    const otherToken = await login(app, 'other@example.com');
    const adminToken = await login(app, 'admin@example.com');

    const unauth = await request(app).patch(`/api/reports/${approvedByOwner.id}/resolve`);
    expect(unauth.status).toBe(401);

    const otherForbidden = await request(app)
      .patch(`/api/reports/${approvedByOwner.id}/resolve`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(otherForbidden.status).toBe(403);

    const pendingRejected = await request(app)
      .patch(`/api/reports/${pending.id}/resolve`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(pendingRejected.status).toBe(400);
    expect(pendingRejected.body.error.code).toBe('REPORT_NOT_APPROVED');

    const rejectedReport = await request(app)
      .patch(`/api/reports/${rejected.id}/resolve`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(rejectedReport.status).toBe(400);
    expect(rejectedReport.body.error.code).toBe('REPORT_NOT_APPROVED');

    const deletedReport = await request(app)
      .patch(`/api/reports/${deleted.id}/resolve`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(deletedReport.status).toBe(404);

    const ownerResolved = await request(app)
      .patch(`/api/reports/${approvedByOwner.id}/resolve`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerResolved.status).toBe(200);
    expect(ownerResolved.body.report.resolutionStatus).toBe('RESOLVED');

    const ownerResolvedAgain = await request(app)
      .patch(`/api/reports/${approvedByOwner.id}/resolve`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerResolvedAgain.status).toBe(200);
    expect(ownerResolvedAgain.body.report.resolutionStatus).toBe('RESOLVED');

    const publicList = await request(app).get('/api/reports');
    expect(publicList.body.items.map((item: { id: string }) => item.id)).not.toContain(
      approvedByOwner.id
    );
    expect((await request(app).get(`/api/reports/${approvedByOwner.id}`)).status).toBe(404);

    const mineList = await request(app)
      .get('/api/reports/mine')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(mineList.body.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: approvedByOwner.id,
          resolutionStatus: 'RESOLVED',
        }),
      ])
    );

    const adminResolved = await request(app)
      .patch(`/api/reports/${approvedForAdmin.id}/resolve`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminResolved.status).toBe(200);
    expect(adminResolved.body.report.resolutionStatus).toBe('RESOLVED');
    expect((await request(app).get(`/api/reports/${approvedForAdmin.id}`)).status).toBe(404);
  });

});
