import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/prisma.js';
import { PrismaStore } from '../src/store.js';
import { login, makeCategory, makeReport, makeUser, newApp } from './helpers.js';

function expectNoSensitiveUserFields(participant: Record<string, unknown>) {
  expect(participant).not.toHaveProperty('email');
  expect(participant).not.toHaveProperty('phone');
  expect(participant).not.toHaveProperty('passwordHash');
  expect(participant).not.toHaveProperty('sharePhoneAfterAcceptance');
  expect(Object.keys(participant).sort()).toEqual(['fullName', 'id']);
}

describe('private messaging routes', () => {
  it('requires authentication on all conversation and message endpoints', async () => {
    const { app } = newApp();

    expect((await request(app).get('/api/conversations')).status).toBe(401);
    expect(
      (await request(app).post('/api/conversations').send({ itemReportId: '00000000-0000-4000-8000-000000000000' })).status
    ).toBe(401);
    expect((await request(app).get('/api/conversations/some-id')).status).toBe(401);
    expect((await request(app).get('/api/conversations/some-id/messages')).status).toBe(401);
    expect(
      (await request(app).post('/api/conversations/some-id/messages').send({ content: 'Bonjour' })).status
    ).toBe(401);
    expect(
      (await request(app).patch('/api/conversations/some-id/messages/msg-id/read')).status
    ).toBe(401);
  });

  it('creates a conversation between interested user and report owner without exposing sensitive user fields', async () => {
    const { app, store } = newApp();
    const category = await makeCategory(store);
    const owner = await makeUser(store, {
      fullName: 'Propriétaire Annonce',
      email: 'owner@example.com',
      phone: '+216 20 000 001',
    });
    const interested = await makeUser(store, {
      fullName: 'Membre Intéressé',
      email: 'interested@example.com',
      phone: '+216 20 000 002',
    });
    const report = await makeReport(store, category.id, owner.id);

    const interestedToken = await login(app, 'interested@example.com');
    const ownerToken = await login(app, 'owner@example.com');

    const created = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({
        itemReportId: report.id,
        message: '  Bonjour, je pense que ce téléphone est le mien.  ',
      });

    expect(created.status).toBe(201);
    const conv = created.body.conversation;
    expect(conv.itemReportId).toBe(report.id);
    expect(conv.ownerId).toBe(owner.id);
    expect(conv.interestedUserId).toBe(interested.id);
    expect(conv.lastMessage.content).toBe('Bonjour, je pense que ce téléphone est le mien.');
    expect(conv.lastMessage.senderId).toBe(interested.id);
    expect(conv.lastMessage.readAt).toBeNull();
    expect(conv.unreadCount).toBe(0);
    expect(conv.report.deletedAt).toBeNull();

    expectNoSensitiveUserFields(conv.owner);
    expectNoSensitiveUserFields(conv.interestedUser);
    expectNoSensitiveUserFields(conv.lastMessage.sender);

    const ownerList = await request(app)
      .get('/api/conversations')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerList.status).toBe(200);
    expect(ownerList.body.total).toBe(1);
    expect(ownerList.body.items[0].id).toBe(conv.id);
    expect(ownerList.body.items[0].unreadCount).toBe(1);
    expectNoSensitiveUserFields(ownerList.body.items[0].owner);
    expectNoSensitiveUserFields(ownerList.body.items[0].interestedUser);

    const filteredList = await request(app)
      .get(`/api/conversations?itemReportId=${report.id}`)
      .set('Authorization', `Bearer ${interestedToken}`);
    expect(filteredList.status).toBe(200);
    expect(filteredList.body.total).toBe(1);
  });

  it('ignores client-supplied participant and sender identifiers', async () => {
    const { app, store } = newApp();
    const category = await makeCategory(store);
    const owner = await makeUser(store, { email: 'owner@example.com' });
    const interested = await makeUser(store, { email: 'interested@example.com' });
    const decoy = await makeUser(store, { email: 'decoy@example.com' });
    const report = await makeReport(store, category.id, owner.id);

    const interestedToken = await login(app, 'interested@example.com');

    const created = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({
        itemReportId: report.id,
        ownerId: decoy.id,
        interestedUserId: decoy.id,
        userId: decoy.id,
        senderId: decoy.id,
      });

    expect(created.status).toBe(201);
    expect(created.body.conversation.ownerId).toBe(owner.id);
    expect(created.body.conversation.interestedUserId).toBe(interested.id);

    const sent = await request(app)
      .post(`/api/conversations/${created.body.conversation.id}/messages`)
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({
        content: 'Message légitime',
        senderId: owner.id,
        userId: decoy.id,
      });

    expect(sent.status).toBe(201);
    expect(sent.body.message.senderId).toBe(interested.id);
  });

  it('validates payloads and report eligibility (exists, not deleted, APPROVED, OPEN, not self)', async () => {
    const { app, store } = newApp();
    const category = await makeCategory(store);
    const owner = await makeUser(store, { email: 'owner@example.com' });
    await makeUser(store, { email: 'interested@example.com' });

    const openApproved = await makeReport(store, category.id, owner.id);
    const pendingReport = await makeReport(store, category.id, owner.id, {
      moderationStatus: 'PENDING',
    });
    const rejectedReport = await makeReport(store, category.id, owner.id, {
      moderationStatus: 'REJECTED',
    });
    const inProgressReport = await makeReport(store, category.id, owner.id);
    await store.updateReport(inProgressReport.id, { resolutionStatus: 'IN_PROGRESS' });
    const resolvedReport = await makeReport(store, category.id, owner.id);
    await store.updateReport(resolvedReport.id, { resolutionStatus: 'RESOLVED' });
    const deletedReport = await makeReport(store, category.id, owner.id);
    await store.softDeleteReport(deletedReport.id);

    const ownerToken = await login(app, 'owner@example.com');
    const interestedToken = await login(app, 'interested@example.com');

    // Invalid UUID and blank optional message
    const invalidUuid = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ itemReportId: 'not-a-uuid' });
    expect(invalidUuid.status).toBe(400);
    expect(invalidUuid.body.error.code).toBe('VALIDATION_ERROR');

    const blankInitialMessage = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ itemReportId: openApproved.id, message: '   ' });
    expect(blankInitialMessage.status).toBe(400);
    expect(blankInitialMessage.body.error.code).toBe('VALIDATION_ERROR');

    // Missing and deleted report
    const missing = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ itemReportId: '00000000-0000-4000-8000-000000000000' });
    expect(missing.status).toBe(404);

    const deleted = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ itemReportId: deletedReport.id });
    expect(deleted.status).toBe(404);

    // Non-APPROVED reports
    for (const report of [pendingReport, rejectedReport]) {
      const res = await request(app)
        .post('/api/conversations')
        .set('Authorization', `Bearer ${interestedToken}`)
        .send({ itemReportId: report.id });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('REPORT_NOT_APPROVED');
    }

    // Non-OPEN reports
    for (const report of [inProgressReport, resolvedReport]) {
      const res = await request(app)
        .post('/api/conversations')
        .set('Authorization', `Bearer ${interestedToken}`)
        .send({ itemReportId: report.id });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('REPORT_NOT_OPEN');
    }

    // Self-conversation refused
    const selfConv = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ itemReportId: openApproved.id });
    expect(selfConv.status).toBe(400);
    expect(selfConv.body.error.code).toBe('SELF_CONVERSATION');

    // Empty message content rejected when sending
    const created = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ itemReportId: openApproved.id });
    expect(created.status).toBe(201);

    const emptyMessage = await request(app)
      .post(`/api/conversations/${created.body.conversation.id}/messages`)
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ content: '   ' });
    expect(emptyMessage.status).toBe(400);
    expect(emptyMessage.body.error.code).toBe('VALIDATION_ERROR');

    // Sending new messages stops once the report is resolved
    await store.updateReport(openApproved.id, { resolutionStatus: 'RESOLVED' });
    const afterResolve = await request(app)
      .post(`/api/conversations/${created.body.conversation.id}/messages`)
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ content: 'Toujours disponible ?' });
    expect(afterResolve.status).toBe(400);
    expect(afterResolve.body.error.code).toBe('REPORT_NOT_OPEN');
  });

  it('rejects duplicate conversations per report and interested user, while allowing distinct users', async () => {
    const { app, store } = newApp();
    const category = await makeCategory(store);
    const owner = await makeUser(store, { email: 'owner@example.com' });
    await makeUser(store, { email: 'user1@example.com' });
    await makeUser(store, { email: 'user2@example.com' });
    const report = await makeReport(store, category.id, owner.id);

    const user1Token = await login(app, 'user1@example.com');
    const user2Token = await login(app, 'user2@example.com');

    const first = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ itemReportId: report.id });
    expect(first.status).toBe(201);

    const duplicate = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ itemReportId: report.id });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('CONVERSATION_EXISTS');

    const otherUser = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${user2Token}`)
      .send({ itemReportId: report.id });
    expect(otherUser.status).toBe(201);
    expect(otherUser.body.conversation.id).not.toBe(first.body.conversation.id);
  });

  it('forbids access to non-participants including unrelated admins', async () => {
    const { app, store } = newApp();
    const category = await makeCategory(store);
    const owner = await makeUser(store, { email: 'owner@example.com' });
    await makeUser(store, { email: 'interested@example.com' });
    await makeUser(store, { email: 'stranger@example.com' });
    await makeUser(store, { email: 'admin@example.com', role: 'ADMIN' });
    const report = await makeReport(store, category.id, owner.id);

    const interestedToken = await login(app, 'interested@example.com');
    const strangerToken = await login(app, 'stranger@example.com');
    const adminToken = await login(app, 'admin@example.com');

    const created = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ itemReportId: report.id, message: 'Message privé' });
    expect(created.status).toBe(201);

    const convId = created.body.conversation.id as string;
    const msgId = created.body.conversation.lastMessage.id as string;

    for (const outsiderToken of [strangerToken, adminToken]) {
      const list = await request(app)
        .get('/api/conversations')
        .set('Authorization', `Bearer ${outsiderToken}`);
      expect(list.status).toBe(200);
      expect(list.body.total).toBe(0);

      expect(
        (
          await request(app)
            .get(`/api/conversations/${convId}`)
            .set('Authorization', `Bearer ${outsiderToken}`)
        ).status
      ).toBe(403);

      expect(
        (
          await request(app)
            .get(`/api/conversations/${convId}/messages`)
            .set('Authorization', `Bearer ${outsiderToken}`)
        ).status
      ).toBe(403);

      expect(
        (
          await request(app)
            .post(`/api/conversations/${convId}/messages`)
            .set('Authorization', `Bearer ${outsiderToken}`)
            .send({ content: 'Intrusion' })
        ).status
      ).toBe(403);

      expect(
        (
          await request(app)
            .patch(`/api/conversations/${convId}/messages/${msgId}/read`)
            .set('Authorization', `Bearer ${outsiderToken}`)
        ).status
      ).toBe(403);
    }
  });

  it('sends messages, lists them in order, and marks received messages as read', async () => {
    const { app, store } = newApp();
    const category = await makeCategory(store);
    const owner = await makeUser(store, {
      fullName: 'Anas Propriétaire',
      email: 'owner@example.com',
      phone: '+216 99 999 999',
    });
    const interested = await makeUser(store, {
      fullName: 'Sami Intéressé',
      email: 'interested@example.com',
      phone: '+216 88 888 888',
    });
    const report = await makeReport(store, category.id, owner.id);
    const secondReport = await makeReport(store, category.id, owner.id, { title: 'Autre objet' });

    const ownerToken = await login(app, 'owner@example.com');
    const interestedToken = await login(app, 'interested@example.com');

    const created = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ itemReportId: report.id });
    const convId = created.body.conversation.id as string;

    const otherConv = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ itemReportId: secondReport.id });
    const otherConvMsg = await request(app)
      .post(`/api/conversations/${otherConv.body.conversation.id}/messages`)
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ content: 'Message dans une autre conversation' });

    const msg1 = await request(app)
      .post(`/api/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ content: 'Bonjour, est-ce un modèle noir ?' });
    expect(msg1.status).toBe(201);
    expect(msg1.body.message.readAt).toBeNull();
    expectNoSensitiveUserFields(msg1.body.message.sender);

    const msg2 = await request(app)
      .post(`/api/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ content: 'Oui, avec une coque bleue.' });
    expect(msg2.status).toBe(201);
    expect(msg2.body.message.senderId).toBe(owner.id);
    expectNoSensitiveUserFields(msg2.body.message.sender);

    // Reading messages does not auto-mark them as read
    const messagesList = await request(app)
      .get(`/api/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(messagesList.status).toBe(200);
    expect(messagesList.body.total).toBe(2);
    expect(messagesList.body.items[0].id).toBe(msg1.body.message.id);
    expect(messagesList.body.items[1].id).toBe(msg2.body.message.id);
    expect(messagesList.body.items[0].readAt).toBeNull();
    expectNoSensitiveUserFields(messagesList.body.items[0].sender);

    // Sender cannot mark their own message as read
    const selfRead = await request(app)
      .patch(`/api/conversations/${convId}/messages/${msg1.body.message.id}/read`)
      .set('Authorization', `Bearer ${interestedToken}`);
    expect(selfRead.status).toBe(400);
    expect(selfRead.body.error.code).toBe('CANNOT_READ_OWN_MESSAGE');

    // Message from another conversation returns 404
    const crossConvRead = await request(app)
      .patch(`/api/conversations/${convId}/messages/${otherConvMsg.body.message.id}/read`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(crossConvRead.status).toBe(404);

    // Recipient marks msg1 as read
    const readRes = await request(app)
      .patch(`/api/conversations/${convId}/messages/${msg1.body.message.id}/read`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(readRes.status).toBe(200);
    expect(readRes.body.message.readAt).toEqual(expect.any(String));
    expectNoSensitiveUserFields(readRes.body.message.sender);

    // Idempotent second read preserves readAt
    const readAgain = await request(app)
      .patch(`/api/conversations/${convId}/messages/${msg1.body.message.id}/read`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(readAgain.status).toBe(200);
    expect(readAgain.body.message.readAt).toBe(readRes.body.message.readAt);

    // Unread counts reflect read state per participant
    const ownerDetail = await request(app)
      .get(`/api/conversations/${convId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerDetail.status).toBe(200);
    expect(ownerDetail.body.conversation.unreadCount).toBe(0);

    const interestedDetail = await request(app)
      .get(`/api/conversations/${convId}`)
      .set('Authorization', `Bearer ${interestedToken}`);
    expect(interestedDetail.status).toBe(200);
    expect(interestedDetail.body.conversation.unreadCount).toBe(1);
    expect(interestedDetail.body.conversation.interestedUserId).toBe(interested.id);
  });

  it('handles suspended accounts, unknown ids, max-length validations, pagination, and post-creation report changes', async () => {
    const { app, store } = newApp();
    const category = await makeCategory(store);
    const owner = await makeUser(store, { email: 'owner@example.com' });
    const interested = await makeUser(store, { email: 'interested@example.com' });
    const report1 = await makeReport(store, category.id, owner.id, { title: 'Objet 1' });
    const report2 = await makeReport(store, category.id, owner.id, { title: 'Objet 2' });
    const report3 = await makeReport(store, category.id, owner.id, { title: 'Objet 3' });

    const interestedToken = await login(app, 'interested@example.com');
    const missingId = '00000000-0000-4000-8000-000000000099';

    // Max-length validation
    const tooLongInitial = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ itemReportId: report1.id, message: 'a'.repeat(2001) });
    expect(tooLongInitial.status).toBe(400);
    expect(tooLongInitial.body.error.code).toBe('VALIDATION_ERROR');

    // Unknown conversation & message IDs return 404
    expect(
      (await request(app).get(`/api/conversations/${missingId}`).set('Authorization', `Bearer ${interestedToken}`)).status
    ).toBe(404);
    expect(
      (await request(app).get(`/api/conversations/${missingId}/messages`).set('Authorization', `Bearer ${interestedToken}`)).status
    ).toBe(404);
    expect(
      (
        await request(app)
          .post(`/api/conversations/${missingId}/messages`)
          .set('Authorization', `Bearer ${interestedToken}`)
          .send({ content: 'Bonjour' })
      ).status
    ).toBe(404);

    const conv1 = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ itemReportId: report1.id, message: 'Premier' });
    const conv2 = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ itemReportId: report2.id, message: 'Deuxième' });
    const conv3 = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ itemReportId: report3.id, message: 'Troisième' });

    expect(
      (
        await request(app)
          .patch(`/api/conversations/${conv1.body.conversation.id}/messages/${missingId}/read`)
          .set('Authorization', `Bearer ${interestedToken}`)
      ).status
    ).toBe(404);

    const tooLongMessage = await request(app)
      .post(`/api/conversations/${conv1.body.conversation.id}/messages`)
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ content: 'b'.repeat(2001) });
    expect(tooLongMessage.status).toBe(400);
    expect(tooLongMessage.body.error.code).toBe('VALIDATION_ERROR');

    // Pagination on conversations and messages
    const pagedConvs = await request(app)
      .get('/api/conversations?page=2&pageSize=2')
      .set('Authorization', `Bearer ${interestedToken}`);
    expect(pagedConvs.status).toBe(200);
    expect(pagedConvs.body.total).toBe(3);
    expect(pagedConvs.body.items).toHaveLength(1);
    expect(pagedConvs.body.page).toBe(2);
    expect(pagedConvs.body.pageSize).toBe(2);

    const pagedMsgs = await request(app)
      .get(`/api/conversations/${conv1.body.conversation.id}/messages?page=1&pageSize=1`)
      .set('Authorization', `Bearer ${interestedToken}`);
    expect(pagedMsgs.status).toBe(200);
    expect(pagedMsgs.body.total).toBe(1);
    expect(pagedMsgs.body.items).toHaveLength(1);

    // Post-creation report state changes block new messages
    await store.updateReport(report1.id, { resolutionStatus: 'IN_PROGRESS' });
    const inProgressSend = await request(app)
      .post(`/api/conversations/${conv1.body.conversation.id}/messages`)
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ content: 'Encore là ?' });
    expect(inProgressSend.status).toBe(400);
    expect(inProgressSend.body.error.code).toBe('REPORT_NOT_OPEN');

    await store.updateReport(report2.id, { moderationStatus: 'REJECTED' });
    const rejectedSend = await request(app)
      .post(`/api/conversations/${conv2.body.conversation.id}/messages`)
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ content: 'Encore là ?' });
    expect(rejectedSend.status).toBe(400);
    expect(rejectedSend.body.error.code).toBe('REPORT_NOT_APPROVED');

    await store.softDeleteReport(report3.id);
    const deletedSend = await request(app)
      .post(`/api/conversations/${conv3.body.conversation.id}/messages`)
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ content: 'Encore là ?' });
    expect(deletedSend.status).toBe(404);

    // Suspended user is blocked on messaging routes
    await store.updateUser(interested.id, { accountStatus: 'SUSPENDED' });
    const suspendedList = await request(app)
      .get('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`);
    expect(suspendedList.status).toBe(403);
  });

  it('handles concurrent conversation creation and concurrent messages cleanly', async () => {
    const { app, store } = newApp();
    const category = await makeCategory(store);
    const owner = await makeUser(store, { email: 'owner@example.com' });
    await makeUser(store, { email: 'interested@example.com' });
    const report = await makeReport(store, category.id, owner.id);

    const ownerToken = await login(app, 'owner@example.com');
    const interestedToken = await login(app, 'interested@example.com');

    // Concurrent duplicate conversation creation: exactly one 201 and one 409 CONVERSATION_EXISTS
    const [resA, resB] = await Promise.all([
      request(app)
        .post('/api/conversations')
        .set('Authorization', `Bearer ${interestedToken}`)
        .send({ itemReportId: report.id, message: 'Message A' }),
      request(app)
        .post('/api/conversations')
        .set('Authorization', `Bearer ${interestedToken}`)
        .send({ itemReportId: report.id, message: 'Message B' }),
    ]);

    const statuses = [resA.status, resB.status].sort();
    expect(statuses).toEqual([201, 409]);
    const conflictRes = resA.status === 409 ? resA : resB;
    const createdRes = resA.status === 201 ? resA : resB;
    expect(conflictRes.body.error.code).toBe('CONVERSATION_EXISTS');

    const convId = createdRes.body.conversation.id as string;

    // Concurrent message sends from both participants
    const sends = await Promise.all([
      request(app)
        .post(`/api/conversations/${convId}/messages`)
        .set('Authorization', `Bearer ${interestedToken}`)
        .send({ content: 'Envoi concurrent 1' }),
      request(app)
        .post(`/api/conversations/${convId}/messages`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ content: 'Envoi concurrent 2' }),
      request(app)
        .post(`/api/conversations/${convId}/messages`)
        .set('Authorization', `Bearer ${interestedToken}`)
        .send({ content: 'Envoi concurrent 3' }),
    ]);

    for (const res of sends) {
      expect(res.status).toBe(201);
    }

    const detail = await request(app)
      .get(`/api/conversations/${convId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(detail.status).toBe(200);

    const lastMessageAt = new Date(detail.body.conversation.lastMessageAt).getTime();
    for (const res of sends) {
      expect(lastMessageAt).toBeGreaterThanOrEqual(
        new Date(res.body.message.createdAt).getTime()
      );
    }
  });
});

describe('PrismaStore atomic concurrency guards', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const ownerId = '11111111-1111-4111-8111-111111111111';
  const interestedId = '22222222-2222-4222-8222-222222222222';
  const reportId = '33333333-3333-4333-8333-333333333333';
  const conversationId = '44444444-4444-4444-8444-444444444444';

  function createAuthedPrismaApp(userId = interestedId) {
    const store = new PrismaStore();
    vi.spyOn(store, 'findUserById').mockResolvedValue({
      id: userId,
      fullName: 'Test User',
      email: 'user@example.com',
      passwordHash: 'hash',
      phone: null,
      sharePhoneAfterAcceptance: false,
      role: 'MEMBER',
      accountStatus: 'ACTIVE',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    return { app: createApp(store), store };
  }

  it('converts concurrent P2002 on conversations_report_interested_user_uk into 409 CONVERSATION_EXISTS', async () => {
    const { app } = createAuthedPrismaApp(interestedId);
    const token = await (async () => {
      const jwt = (await import('jsonwebtoken')).default;
      const { config } = await import('../src/config.js');
      return jwt.sign({ sub: interestedId, role: 'MEMBER' }, config.jwtSecret);
    })();

    const p2002Errors = [
      Object.assign(new Error('Unique constraint failed'), {
        code: 'P2002',
        meta: {
          driverAdapterError: {
            cause: { constraint: { index: 'conversations_report_interested_user_uk' } },
          },
        },
      }),
      Object.assign(new Error('Unique constraint failed'), {
        code: 'P2002',
        meta: { target: ['item_report_id', 'interested_user_id'] },
      }),
    ];

    for (const p2002Error of p2002Errors) {
      vi.spyOn(prisma, '$transaction').mockImplementationOnce(async (callback: unknown) => {
        const tx = {
          $queryRaw: vi.fn().mockResolvedValue([
            {
              id: reportId,
              user_id: ownerId,
              moderation_status: 'APPROVED',
              resolution_status: 'OPEN',
              deleted_at: null,
            },
          ]),
          conversation: {
            findUnique: vi.fn().mockResolvedValue(null),
            create: vi.fn().mockRejectedValue(p2002Error),
          },
        };
        return (callback as (t: typeof tx) => Promise<unknown>)(tx);
      });

      const response = await request(app)
        .post('/api/conversations')
        .set('Authorization', `Bearer ${token}`)
        .send({ itemReportId: reportId });

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('CONVERSATION_EXISTS');
    }
  });

  it('locks the report FOR SHARE in createConversation and rejects concurrent ineligible updates', async () => {
    const { app } = createAuthedPrismaApp(interestedId);
    const jwt = (await import('jsonwebtoken')).default;
    const { config } = await import('../src/config.js');
    const token = jwt.sign({ sub: interestedId, role: 'MEMBER' }, config.jwtSecret);

    const querySqlSpy = vi.fn().mockResolvedValue([
      {
        id: reportId,
        user_id: ownerId,
        moderation_status: 'APPROVED',
        resolution_status: 'RESOLVED',
        deleted_at: null,
      },
    ]);
    const createConversationSpy = vi.fn();

    vi.spyOn(prisma, '$transaction').mockImplementationOnce(async (callback: unknown) => {
      const tx = {
        $queryRaw: querySqlSpy,
        conversation: {
          findUnique: vi.fn(),
          create: createConversationSpy,
        },
      };
      return (callback as (t: typeof tx) => Promise<unknown>)(tx);
    });

    const response = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${token}`)
      .send({ itemReportId: reportId });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('REPORT_NOT_OPEN');
    expect(createConversationSpy).not.toHaveBeenCalled();

    const [strings] = querySqlSpy.mock.calls[0] as [TemplateStringsArray];
    expect(strings.join(' ')).toContain('FOR SHARE');
  });

  it('locks conversation and report in createMessage and updates last_message_at monotonically with GREATEST', async () => {
    const { app } = createAuthedPrismaApp(interestedId);
    const jwt = (await import('jsonwebtoken')).default;
    const { config } = await import('../src/config.js');
    const token = jwt.sign({ sub: interestedId, role: 'MEMBER' }, config.jwtSecret);

    const messageCreatedAt = new Date('2026-12-11T00:00:01.000Z');
    const queryRawSpy = vi.fn().mockResolvedValue([
      {
        id: conversationId,
        owner_id: ownerId,
        interested_user_id: interestedId,
        moderation_status: 'APPROVED',
        resolution_status: 'OPEN',
        deleted_at: null,
      },
    ]);
    const executeRawSpy = vi.fn().mockResolvedValue(1);
    const messageCreateSpy = vi.fn().mockResolvedValue({
      id: '55555555-5555-4555-8555-555555555555',
      conversationId,
      senderId: interestedId,
      sender: { id: interestedId, fullName: 'Test User' },
      content: 'Bonjour',
      readAt: null,
      createdAt: messageCreatedAt,
    });

    vi.spyOn(prisma, '$transaction').mockImplementationOnce(async (callback: unknown) => {
      const tx = {
        $queryRaw: queryRawSpy,
        $executeRaw: executeRawSpy,
        message: { create: messageCreateSpy },
      };
      return (callback as (t: typeof tx) => Promise<unknown>)(tx);
    });

    const okResponse = await request(app)
      .post(`/api/conversations/${conversationId}/messages`)
      .set('Authorization', `Bearer ${token}`)
      .send({ content: 'Bonjour' });

    expect(okResponse.status).toBe(201);
    const [selectStrings] = queryRawSpy.mock.calls[0] as [TemplateStringsArray];
    const selectSql = selectStrings.join(' ');
    expect(selectSql).toContain('FOR UPDATE OF c');
    expect(selectSql).toContain('FOR SHARE OF r');

    const [updateStrings, ...updateParams] = executeRawSpy.mock.calls[0] as [
      TemplateStringsArray,
      ...unknown[]
    ];
    const updateSql = updateStrings.join(' ');
    expect(updateSql).toContain('GREATEST(COALESCE(last_message_at');
    expect(updateParams).toContain(messageCreatedAt);

    // Concurrent report deletion blocks insert inside the transaction
    const queryDeletedSpy = vi.fn().mockResolvedValue([
      {
        id: conversationId,
        owner_id: ownerId,
        interested_user_id: interestedId,
        moderation_status: 'APPROVED',
        resolution_status: 'OPEN',
        deleted_at: new Date(),
      },
    ]);
    const blockedCreateSpy = vi.fn();

    vi.spyOn(prisma, '$transaction').mockImplementationOnce(async (callback: unknown) => {
      const tx = {
        $queryRaw: queryDeletedSpy,
        $executeRaw: vi.fn(),
        message: { create: blockedCreateSpy },
      };
      return (callback as (t: typeof tx) => Promise<unknown>)(tx);
    });

    const deletedResponse = await request(app)
      .post(`/api/conversations/${conversationId}/messages`)
      .set('Authorization', `Bearer ${token}`)
      .send({ content: 'Message tardif' });

    expect(deletedResponse.status).toBe(404);
    expect(blockedCreateSpy).not.toHaveBeenCalled();
  });

  it('exposes report.deletedAt after soft-delete, sorts tied messages by id, and guards non-UUID ids in PrismaStore', async () => {
    const { app, store } = newApp();
    const category = await makeCategory(store);
    const owner = await makeUser(store, { email: 'owner@example.com' });
    const interested = await makeUser(store, { email: 'interested@example.com' });
    const report = await makeReport(store, category.id, owner.id);

    const interestedToken = await login(app, 'interested@example.com');
    const created = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ itemReportId: report.id });
    expect(created.status).toBe(201);
    const convId = created.body.conversation.id as string;

    // Insert two messages with the exact same timestamp in reverse ID order
    const tiedTime = new Date('2026-12-11T00:00:00.000Z');
    const msgIdA = '00000000-0000-4000-8000-00000000000a';
    const msgIdB = '00000000-0000-4000-8000-00000000000b';
    store.messages.push(
      {
        id: msgIdB,
        conversationId: convId,
        senderId: interested.id,
        content: 'Message B (id plus grand)',
        readAt: null,
        createdAt: tiedTime,
      },
      {
        id: msgIdA,
        conversationId: convId,
        senderId: owner.id,
        content: 'Message A (id plus petit)',
        readAt: null,
        createdAt: tiedTime,
      }
    );

    const messagesRes = await request(app)
      .get(`/api/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${interestedToken}`);
    expect(messagesRes.status).toBe(200);
    expect(messagesRes.body.items.map((m: { id: string }) => m.id)).toEqual([msgIdA, msgIdB]);

    // Soft-delete report and verify report.deletedAt is exposed in conversation views
    await store.softDeleteReport(report.id);

    const detailAfterDelete = await request(app)
      .get(`/api/conversations/${convId}`)
      .set('Authorization', `Bearer ${interestedToken}`);
    expect(detailAfterDelete.status).toBe(200);
    expect(detailAfterDelete.body.conversation.lastMessage.id).toBe(msgIdB);
    expect(detailAfterDelete.body.conversation.report.deletedAt).toEqual(expect.any(String));

    // PrismaStore.findUserById and findReportById return null for invalid UUIDs without calling Prisma
    const prismaStore = new PrismaStore();
    const userFindSpy = vi.spyOn(prisma.user, 'findUnique');
    const reportFindSpy = vi.spyOn(prisma.itemReport, 'findUnique');

    await expect(prismaStore.findUserById('not-a-uuid')).resolves.toBeNull();
    await expect(prismaStore.findReportById('not-a-uuid')).resolves.toBeNull();
    expect(userFindSpy).not.toHaveBeenCalled();
    expect(reportFindSpy).not.toHaveBeenCalled();
  });
});
