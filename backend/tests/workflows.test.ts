import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { login, makeCategory, makeReport, makeUser, newApp } from './helpers.js';

describe('claim and flag workflows', () => {
  it('validates claim type, enforces owner processing, and resolves only after both confirmations', async () => {
    const { app, store } = newApp();
    const category = await makeCategory(store);
    const owner = await makeUser(store);
    await makeUser(store, { email: 'claimant@example.com' });
    const report = await makeReport(store, category.id, owner.id, { type: 'FOUND' });
    const ownerToken = await login(app);
    const claimantToken = await login(app, 'claimant@example.com');

    const wrongType = await request(app).post(`/api/reports/${report.id}/claims`).set('Authorization', `Bearer ${claimantToken}`).send({ type: 'FINDER_SIGNAL', message: 'J’ai retrouvé ce téléphone.' });
    expect(wrongType.status).toBe(400);
    expect(wrongType.body.error.code).toBe('CLAIM_TYPE_MISMATCH');

    const created = await request(app).post(`/api/reports/${report.id}/claims`).set('Authorization', `Bearer ${claimantToken}`).send({ type: 'OWNER_CLAIM', message: 'C’est mon téléphone.', proofDetails: 'Une marque discrète au dos.' });
    expect(created.status).toBe(201);
    expect(created.body.claim.status).toBe('PENDING');
    expect(created.body.claim.proofDetails).toBe('Une marque discrète au dos.');

    const unauthorized = await request(app).patch(`/api/claims/${created.body.claim.id}/status`).set('Authorization', `Bearer ${claimantToken}`).send({ status: 'ACCEPTED' });
    expect(unauthorized.status).toBe(403);
    const accepted = await request(app).patch(`/api/claims/${created.body.claim.id}/status`).set('Authorization', `Bearer ${ownerToken}`).send({ status: 'ACCEPTED' });
    expect(accepted.body.claim.status).toBe('ACCEPTED');
    expect((await store.findReportById(report.id))?.resolutionStatus).toBe('IN_PROGRESS');

    const ownerConfirmation = await request(app).post(`/api/claims/${created.body.claim.id}/confirm`).set('Authorization', `Bearer ${ownerToken}`).send({});
    expect(ownerConfirmation.body.claim.status).toBe('ACCEPTED');
    const claimantConfirmation = await request(app).post(`/api/claims/${created.body.claim.id}/confirm`).set('Authorization', `Bearer ${claimantToken}`).send({});
    expect(claimantConfirmation.body.claim.status).toBe('COMPLETED');
    expect((await store.findReportById(report.id))?.resolutionStatus).toBe('RESOLVED');
  });

  it('lets a member flag another public report and restricts flag moderation to admins', async () => {
    const { app, store } = newApp();
    const category = await makeCategory(store);
    const owner = await makeUser(store);
    await makeUser(store, { email: 'reporter@example.com' });
    await makeUser(store, { email: 'admin@example.com', role: 'ADMIN' });
    const report = await makeReport(store, category.id, owner.id);
    const reporterToken = await login(app, 'reporter@example.com');
    const adminToken = await login(app, 'admin@example.com');

    const created = await request(app).post(`/api/reports/${report.id}/flags`).set('Authorization', `Bearer ${reporterToken}`).send({ reason: 'FRAUD', details: 'L’annonce semble trompeuse.' });
    expect(created.status).toBe(201);
    expect(created.body.flag.status).toBe('PENDING');
    const forbidden = await request(app).patch(`/api/flags/${created.body.flag.id}/status`).set('Authorization', `Bearer ${reporterToken}`).send({ status: 'DISMISSED' });
    expect(forbidden.status).toBe(403);
    const updated = await request(app).patch(`/api/flags/${created.body.flag.id}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'DISMISSED' });
    expect(updated.body.flag.status).toBe('DISMISSED');
  });
});
