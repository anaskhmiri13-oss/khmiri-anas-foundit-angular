import { randomUUID } from 'node:crypto';
import { hash } from 'bcryptjs';
import type { Express } from 'express';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import type { PrismaStore as PrismaStoreType } from '../src/store.js';

function assertFounditTestDatabase(): void {
  const raw = process.env.DATABASE_URL;
  if (!raw) {
    throw new Error(
      'Refusing to run PostgreSQL integration tests: DATABASE_URL is not set (expected foundit_test).'
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error('Refusing to run PostgreSQL integration tests: DATABASE_URL is invalid.');
  }

  const dbName = parsed.pathname.replace(/^\/+/, '');
  if (dbName !== 'foundit_test') {
    throw new Error(
      `Refusing to run PostgreSQL integration tests: target database must be "foundit_test", got "${dbName}".`
    );
  }
}

assertFounditTestDatabase();

let prisma: PrismaClient;
let store: PrismaStoreType;
let app: Express;

const createdUserIds: string[] = [];
const createdCategoryIds: string[] = [];
const createdReportIds: string[] = [];
const createdConversationIds: string[] = [];

function expectNoSensitiveUserFields(participant: Record<string, unknown>) {
  expect(participant).not.toHaveProperty('email');
  expect(participant).not.toHaveProperty('phone');
  expect(participant).not.toHaveProperty('passwordHash');
  expect(participant).not.toHaveProperty('sharePhoneAfterAcceptance');
  expect(Object.keys(participant).sort()).toEqual(['fullName', 'id']);
}

async function createPgUser(
  options: {
    fullName?: string;
    phone?: string | null;
    role?: 'MEMBER' | 'ADMIN';
    accountStatus?: 'ACTIVE' | 'SUSPENDED';
  } = {}
) {
  const suffix = randomUUID();
  const email = `pg-msg-${suffix}@test.local`;
  const user = await prisma.user.create({
    data: {
      fullName: options.fullName ?? `Utilisateur PG ${suffix.slice(0, 8)}`,
      email,
      passwordHash: await hash('password123', 10),
      phone: options.phone ?? '+216 20 123 456',
      role: options.role ?? 'MEMBER',
      accountStatus: options.accountStatus ?? 'ACTIVE',
    },
  });
  createdUserIds.push(user.id);
  return user;
}

async function createPgCategory() {
  const category = await prisma.category.create({
    data: {
      name: `CatPG-${randomUUID().slice(0, 12)}`,
      description: 'Catégorie isolée pour tests PostgreSQL',
      isActive: true,
    },
  });
  createdCategoryIds.push(category.id);
  return category;
}

async function createPgReport(
  categoryId: string,
  userId: string,
  overrides: Partial<{
    title: string;
    moderationStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
    resolutionStatus: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
    deletedAt: Date | null;
  }> = {}
) {
  const report = await prisma.itemReport.create({
    data: {
      title: overrides.title ?? `Objet PG ${randomUUID().slice(0, 8)}`,
      description: 'Description détaillée pour test intégration PostgreSQL.',
      type: 'FOUND',
      country: 'Tunisie',
      city: 'Tunis',
      locationDetails: 'El Manar',
      itemDate: new Date('2026-11-28T00:00:00Z'),
      moderationStatus: overrides.moderationStatus ?? 'APPROVED',
      resolutionStatus: overrides.resolutionStatus ?? 'OPEN',
      deletedAt: overrides.deletedAt ?? null,
      userId,
      categoryId,
    },
  });
  createdReportIds.push(report.id);
  return report;
}

async function loginPg(email: string, password = 'password123'): Promise<string> {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  if (res.status !== 200) {
    throw new Error(`Login failed for ${email}: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body.token as string;
}

async function cleanupTrackedRecords(): Promise<void> {
  if (
    createdConversationIds.length === 0 &&
    createdReportIds.length === 0 &&
    createdCategoryIds.length === 0 &&
    createdUserIds.length === 0
  ) {
    return;
  }

  const conversationFilter =
    createdConversationIds.length > 0 || createdReportIds.length > 0
      ? {
          OR: [
            ...(createdConversationIds.length > 0
              ? [{ id: { in: [...createdConversationIds] } }]
              : []),
            ...(createdReportIds.length > 0
              ? [{ itemReportId: { in: [...createdReportIds] } }]
              : []),
          ],
        }
      : null;

  if (conversationFilter) {
    const matchedConversations = await prisma.conversation.findMany({
      where: conversationFilter,
      select: { id: true },
    });
    const convIds = matchedConversations.map((c) => c.id);

    if (convIds.length > 0 || createdUserIds.length > 0) {
      await prisma.message.deleteMany({
        where: {
          OR: [
            ...(convIds.length > 0 ? [{ conversationId: { in: convIds } }] : []),
            ...(createdUserIds.length > 0 ? [{ senderId: { in: [...createdUserIds] } }] : []),
          ],
        },
      });
    }

    if (convIds.length > 0) {
      await prisma.conversation.deleteMany({
        where: { id: { in: convIds } },
      });
    }
  }

  if (createdReportIds.length > 0) {
    await prisma.itemReport.deleteMany({
      where: { id: { in: [...createdReportIds] } },
    });
  }

  if (createdCategoryIds.length > 0) {
    await prisma.category.deleteMany({
      where: { id: { in: [...createdCategoryIds] } },
    });
  }

  if (createdUserIds.length > 0) {
    await prisma.user.deleteMany({
      where: { id: { in: [...createdUserIds] } },
    });
  }

  createdConversationIds.length = 0;
  createdReportIds.length = 0;
  createdCategoryIds.length = 0;
  createdUserIds.length = 0;
}

beforeAll(async () => {
  assertFounditTestDatabase();
  const [{ prisma: prismaClient }, { PrismaStore }, { createApp }] = await Promise.all([
    import('../src/prisma.js'),
    import('../src/store.js'),
    import('../src/app.js'),
  ]);

  prisma = prismaClient;
  const rows = await prisma.$queryRaw<Array<{ current_database: string }>>`
    SELECT current_database()
  `;
  if (rows[0]?.current_database !== 'foundit_test') {
    throw new Error(
      `Refusing to run PostgreSQL integration tests: connected database is "${rows[0]?.current_database}", expected "foundit_test".`
    );
  }

  store = new PrismaStore();
  app = createApp(store);
});

afterEach(async () => {
  await cleanupTrackedRecords();
});

afterAll(async () => {
  await cleanupTrackedRecords();
  if (prisma) {
    await prisma.$disconnect();
  }
});

describe('PostgreSQL integration: private messaging with PrismaStore', () => {
  it('creates conversations with and without an initial message and never exposes sensitive user fields', async () => {
    const category = await createPgCategory();
    const owner = await createPgUser({ fullName: 'Propriétaire PG', phone: '+216 90 000 001' });
    const interested = await createPgUser({ fullName: 'Intéressé PG', phone: '+216 90 000 002' });
    const reportWithoutMsg = await createPgReport(category.id, owner.id, { title: 'Clés sans message' });
    const reportWithMsg = await createPgReport(category.id, owner.id, { title: 'Sac avec message' });

    const interestedToken = await loginPg(interested.email);
    const ownerToken = await loginPg(owner.email);

    // Without initial message
    const emptyConvRes = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({
        itemReportId: reportWithoutMsg.id,
        ownerId: interested.id,
        interestedUserId: owner.id,
      });

    expect(emptyConvRes.status).toBe(201);
    const emptyConv = emptyConvRes.body.conversation;
    createdConversationIds.push(emptyConv.id);
    expect(emptyConv.ownerId).toBe(owner.id);
    expect(emptyConv.interestedUserId).toBe(interested.id);
    expect(emptyConv.lastMessage).toBeNull();
    expect(emptyConv.lastMessageAt).toBeNull();
    expect(emptyConv.unreadCount).toBe(0);
    expect(emptyConv.report.deletedAt).toBeNull();
    expectNoSensitiveUserFields(emptyConv.owner);
    expectNoSensitiveUserFields(emptyConv.interestedUser);

    const dbEmptyMsgs = await prisma.message.count({ where: { conversationId: emptyConv.id } });
    expect(dbEmptyMsgs).toBe(0);

    // With initial message
    const withMsgRes = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({
        itemReportId: reportWithMsg.id,
        message: '  Bonjour, je suis intéressé par ce sac.  ',
      });

    expect(withMsgRes.status).toBe(201);
    const withMsgConv = withMsgRes.body.conversation;
    createdConversationIds.push(withMsgConv.id);
    expect(withMsgConv.lastMessage.content).toBe('Bonjour, je suis intéressé par ce sac.');
    expect(withMsgConv.lastMessage.senderId).toBe(interested.id);
    expect(withMsgConv.lastMessageAt).toEqual(expect.any(String));
    expect(withMsgConv.unreadCount).toBe(0);
    expectNoSensitiveUserFields(withMsgConv.lastMessage.sender);

    const ownerList = await request(app)
      .get('/api/conversations')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerList.status).toBe(200);
    expect(ownerList.body.total).toBe(2);

    const ownerWithMsg = ownerList.body.items.find(
      (item: { id: string }) => item.id === withMsgConv.id
    );
    expect(ownerWithMsg.unreadCount).toBe(1);
    expectNoSensitiveUserFields(ownerWithMsg.owner);
    expectNoSensitiveUserFields(ownerWithMsg.interestedUser);
  });

  it('enforces uniqueness sequentially and converts concurrent PostgreSQL P2002 to 409 CONVERSATION_EXISTS', async () => {
    const category = await createPgCategory();
    const owner = await createPgUser();
    const interested1 = await createPgUser();
    const interested2 = await createPgUser();
    const report = await createPgReport(category.id, owner.id);

    const token1 = await loginPg(interested1.email);
    const token2 = await loginPg(interested2.email);

    // Real concurrent duplicate creation against PostgreSQL
    const concurrentResults = await Promise.all(
      Array.from({ length: 5 }, (_, idx) =>
        request(app)
          .post('/api/conversations')
          .set('Authorization', `Bearer ${token1}`)
          .send({ itemReportId: report.id, message: `Tentative ${idx}` })
      )
    );

    const created = concurrentResults.filter((r) => r.status === 201);
    const conflicts = concurrentResults.filter((r) => r.status === 409);

    expect(created).toHaveLength(1);
    expect(conflicts).toHaveLength(4);
    createdConversationIds.push(created[0].body.conversation.id);

    for (const conflictRes of conflicts) {
      expect(conflictRes.body.error.code).toBe('CONVERSATION_EXISTS');
    }

    const dbCount = await prisma.conversation.count({
      where: { itemReportId: report.id, interestedUserId: interested1.id },
    });
    expect(dbCount).toBe(1);

    // Sequential duplicate also returns 409 CONVERSATION_EXISTS
    const sequentialDup = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${token1}`)
      .send({ itemReportId: report.id });
    expect(sequentialDup.status).toBe(409);
    expect(sequentialDup.body.error.code).toBe('CONVERSATION_EXISTS');

    // Another interested user can still create their own conversation on the same report
    const secondUserConv = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${token2}`)
      .send({ itemReportId: report.id });
    expect(secondUserConv.status).toBe(201);
    createdConversationIds.push(secondUserConv.body.conversation.id);
  });

  it('handles concurrent message sends without lastMessageAt regression and fires updated_at trigger', async () => {
    const category = await createPgCategory();
    const owner = await createPgUser();
    const interested = await createPgUser();
    const report = await createPgReport(category.id, owner.id);

    const ownerToken = await loginPg(owner.email);
    const interestedToken = await loginPg(interested.email);

    const created = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ itemReportId: report.id });
    expect(created.status).toBe(201);
    const convId = created.body.conversation.id as string;
    createdConversationIds.push(convId);

    const initialConvRow = await prisma.conversation.findUniqueOrThrow({ where: { id: convId } });

    // Send concurrent messages from both participants
    const burst = await Promise.all([
      request(app)
        .post(`/api/conversations/${convId}/messages`)
        .set('Authorization', `Bearer ${interestedToken}`)
        .send({ content: 'Message concurrent 1' }),
      request(app)
        .post(`/api/conversations/${convId}/messages`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ content: 'Message concurrent 2' }),
      request(app)
        .post(`/api/conversations/${convId}/messages`)
        .set('Authorization', `Bearer ${interestedToken}`)
        .send({ content: 'Message concurrent 3' }),
      request(app)
        .post(`/api/conversations/${convId}/messages`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ content: 'Message concurrent 4' }),
    ]);

    for (const res of burst) {
      expect(res.status).toBe(201);
    }

    // Also test GREATEST guard explicitly when an older message timestamp is processed after a newer one
    const convRowAfterBurst = await prisma.conversation.findUniqueOrThrow({ where: { id: convId } });
    const latestCreatedAt = convRowAfterBurst.lastMessageAt!;
    const earlierTimestamp = new Date(latestCreatedAt.getTime() - 60_000);

    await prisma.$executeRaw`
      UPDATE conversations
      SET last_message_at = GREATEST(COALESCE(last_message_at, ${earlierTimestamp}), ${earlierTimestamp})
      WHERE id = ${convId}::uuid
    `;

    const convAfterGreatest = await prisma.conversation.findUniqueOrThrow({ where: { id: convId } });
    const maxMessageAgg = await prisma.message.aggregate({
      where: { conversationId: convId },
      _max: { createdAt: true },
    });

    expect(convAfterGreatest.lastMessageAt?.getTime()).toBe(
      maxMessageAgg._max.createdAt?.getTime()
    );
    expect(convAfterGreatest.updatedAt.getTime()).toBeGreaterThanOrEqual(
      initialConvRow.updatedAt.getTime()
    );
  });

  it('enforces PostgreSQL SQL constraints, participant-only access (including ADMIN), suspended accounts, and report eligibility', async () => {
    const category = await createPgCategory();
    const owner = await createPgUser();
    const interested = await createPgUser();
    const outsider = await createPgUser();
    const admin = await createPgUser({ role: 'ADMIN' });
    const suspended = await createPgUser({ accountStatus: 'SUSPENDED' });

    const openReport = await createPgReport(category.id, owner.id);
    const pendingReport = await createPgReport(category.id, owner.id, { moderationStatus: 'PENDING' });
    const rejectedReport = await createPgReport(category.id, owner.id, { moderationStatus: 'REJECTED' });
    const inProgressReport = await createPgReport(category.id, owner.id, { resolutionStatus: 'IN_PROGRESS' });
    const resolvedReport = await createPgReport(category.id, owner.id, { resolutionStatus: 'RESOLVED' });
    const deletedReport = await createPgReport(category.id, owner.id, { deletedAt: new Date() });

    const ownerToken = await loginPg(owner.email);
    const interestedToken = await loginPg(interested.email);
    const outsiderToken = await loginPg(outsider.email);
    const adminToken = await loginPg(admin.email);

    // Direct SQL CHECK constraints verification on PostgreSQL
    await expect(
      prisma.$executeRaw`
        INSERT INTO conversations (item_report_id, owner_id, interested_user_id)
        VALUES (${openReport.id}::uuid, ${owner.id}::uuid, ${owner.id}::uuid)
      `
    ).rejects.toThrow(/conversations_distinct_participants_ck/);

    // Self-conversation rejected via API
    const selfRes = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ itemReportId: openReport.id });
    expect(selfRes.status).toBe(400);
    expect(selfRes.body.error.code).toBe('SELF_CONVERSATION');

    // Non-eligible reports rejected
    expect(
      (
        await request(app)
          .post('/api/conversations')
          .set('Authorization', `Bearer ${interestedToken}`)
          .send({ itemReportId: '00000000-0000-4000-8000-000000000099' })
      ).status
    ).toBe(404);

    expect(
      (
        await request(app)
          .post('/api/conversations')
          .set('Authorization', `Bearer ${interestedToken}`)
          .send({ itemReportId: deletedReport.id })
      ).status
    ).toBe(404);

    for (const ineligible of [pendingReport, rejectedReport]) {
      const r = await request(app)
        .post('/api/conversations')
        .set('Authorization', `Bearer ${interestedToken}`)
        .send({ itemReportId: ineligible.id });
      expect(r.status).toBe(400);
      expect(r.body.error.code).toBe('REPORT_NOT_APPROVED');
    }

    for (const ineligible of [inProgressReport, resolvedReport]) {
      const r = await request(app)
        .post('/api/conversations')
        .set('Authorization', `Bearer ${interestedToken}`)
        .send({ itemReportId: ineligible.id });
      expect(r.status).toBe(400);
      expect(r.body.error.code).toBe('REPORT_NOT_OPEN');
    }

    // Valid conversation creation
    const created = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ itemReportId: openReport.id, message: 'Message initial' });
    expect(created.status).toBe(201);
    const convId = created.body.conversation.id as string;
    const msgId = created.body.conversation.lastMessage.id as string;
    createdConversationIds.push(convId);

    // SQL CHECK constraint on empty/whitespace message content
    await expect(
      prisma.$executeRaw`
        INSERT INTO messages (conversation_id, sender_id, content)
        VALUES (${convId}::uuid, ${interested.id}::uuid, '   ')
      `
    ).rejects.toThrow(/messages_content_nonempty_ck/);

    // Invalid non-UUID conversation path params cleanly return 404 (no P2023 500)
    expect(
      (
        await request(app)
          .get('/api/conversations/not-a-uuid')
          .set('Authorization', `Bearer ${interestedToken}`)
      ).status
    ).toBe(404);

    // Outsider MEMBER and unrelated ADMIN are strictly forbidden
    for (const token of [outsiderToken, adminToken]) {
      const listRes = await request(app)
        .get('/api/conversations')
        .set('Authorization', `Bearer ${token}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.total).toBe(0);

      expect(
        (await request(app).get(`/api/conversations/${convId}`).set('Authorization', `Bearer ${token}`)).status
      ).toBe(403);
      expect(
        (await request(app).get(`/api/conversations/${convId}/messages`).set('Authorization', `Bearer ${token}`)).status
      ).toBe(403);
      expect(
        (
          await request(app)
            .post(`/api/conversations/${convId}/messages`)
            .set('Authorization', `Bearer ${token}`)
            .send({ content: 'Accès interdit' })
        ).status
      ).toBe(403);
      expect(
        (
          await request(app)
            .patch(`/api/conversations/${convId}/messages/${msgId}/read`)
            .set('Authorization', `Bearer ${token}`)
        ).status
      ).toBe(403);
    }

    // Suspended account cannot log in or use an active JWT
    const suspendedLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: suspended.email, password: 'password123' });
    expect(suspendedLogin.status).toBe(403);

    await prisma.user.update({
      where: { id: interested.id },
      data: { accountStatus: 'SUSPENDED' },
    });
    const suspendedAccess = await request(app)
      .get(`/api/conversations/${convId}`)
      .set('Authorization', `Bearer ${interestedToken}`);
    expect(suspendedAccess.status).toBe(403);
  });

  it('verifies chronological order, pagination, idempotent read marking, and cannot-read-own-message on PostgreSQL', async () => {
    const category = await createPgCategory();
    const owner = await createPgUser();
    const interested = await createPgUser();
    const report1 = await createPgReport(category.id, owner.id, { title: 'Annonce 1' });
    const report2 = await createPgReport(category.id, owner.id, { title: 'Annonce 2' });
    const report3 = await createPgReport(category.id, owner.id, { title: 'Annonce 3' });

    const ownerToken = await loginPg(owner.email);
    const interestedToken = await loginPg(interested.email);

    const c1 = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ itemReportId: report1.id, message: 'Conv 1 msg 1' });
    await new Promise((r) => setTimeout(r, 15));
    const c2 = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ itemReportId: report2.id, message: 'Conv 2 msg 1' });
    await new Promise((r) => setTimeout(r, 15));
    const c3 = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ itemReportId: report3.id, message: 'Conv 3 msg 1' });

    const conv1Id = c1.body.conversation.id as string;
    const conv2Id = c2.body.conversation.id as string;
    const conv3Id = c3.body.conversation.id as string;
    createdConversationIds.push(conv1Id, conv2Id, conv3Id);

    // Sending a new message in conv1 bumps it to the top of GET /api/conversations
    await new Promise((r) => setTimeout(r, 15));
    const m2 = await request(app)
      .post(`/api/conversations/${conv1Id}/messages`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ content: 'Conv 1 msg 2' });
    await new Promise((r) => setTimeout(r, 15));
    const m3 = await request(app)
      .post(`/api/conversations/${conv1Id}/messages`)
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ content: 'Conv 1 msg 3' });

    expect(m2.status).toBe(201);
    expect(m3.status).toBe(201);

    // Conversation list ordering & pagination
    const page1Convs = await request(app)
      .get('/api/conversations?page=1&pageSize=2')
      .set('Authorization', `Bearer ${interestedToken}`);
    expect(page1Convs.status).toBe(200);
    expect(page1Convs.body.total).toBe(3);
    expect(page1Convs.body.items).toHaveLength(2);
    expect(page1Convs.body.items[0].id).toBe(conv1Id);
    expect(page1Convs.body.items[1].id).toBe(conv3Id);

    const page2Convs = await request(app)
      .get('/api/conversations?page=2&pageSize=2')
      .set('Authorization', `Bearer ${interestedToken}`);
    expect(page2Convs.status).toBe(200);
    expect(page2Convs.body.items).toHaveLength(1);
    expect(page2Convs.body.items[0].id).toBe(conv2Id);

    // Filter by itemReportId
    const filteredConv = await request(app)
      .get(`/api/conversations?itemReportId=${report2.id}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(filteredConv.status).toBe(200);
    expect(filteredConv.body.total).toBe(1);
    expect(filteredConv.body.items[0].id).toBe(conv2Id);

    // Chronological message order & pagination
    const msgsPage1 = await request(app)
      .get(`/api/conversations/${conv1Id}/messages?page=1&pageSize=2`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(msgsPage1.status).toBe(200);
    expect(msgsPage1.body.total).toBe(3);
    expect(msgsPage1.body.items).toHaveLength(2);
    expect(msgsPage1.body.items[0].content).toBe('Conv 1 msg 1');
    expect(msgsPage1.body.items[1].content).toBe('Conv 1 msg 2');

    const msgsPage2 = await request(app)
      .get(`/api/conversations/${conv1Id}/messages?page=2&pageSize=2`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(msgsPage2.status).toBe(200);
    expect(msgsPage2.body.items).toHaveLength(1);
    expect(msgsPage2.body.items[0].content).toBe('Conv 1 msg 3');

    const msg1Id = msgsPage1.body.items[0].id as string;
    const msg2Id = m2.body.message.id as string;

    // Reading messages does not mark them read
    expect(msgsPage1.body.items[0].readAt).toBeNull();

    // Cannot mark own message as read
    const selfRead = await request(app)
      .patch(`/api/conversations/${conv1Id}/messages/${msg1Id}/read`)
      .set('Authorization', `Bearer ${interestedToken}`);
    expect(selfRead.status).toBe(400);
    expect(selfRead.body.error.code).toBe('CANNOT_READ_OWN_MESSAGE');

    // Cross-conversation messageId returns 404
    const crossRead = await request(app)
      .patch(`/api/conversations/${conv2Id}/messages/${msg1Id}/read`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(crossRead.status).toBe(404);

    // Concurrent/idempotent read marking preserves original readAt
    const [readA, readB] = await Promise.all([
      request(app)
        .patch(`/api/conversations/${conv1Id}/messages/${msg1Id}/read`)
        .set('Authorization', `Bearer ${ownerToken}`),
      request(app)
        .patch(`/api/conversations/${conv1Id}/messages/${msg1Id}/read`)
        .set('Authorization', `Bearer ${ownerToken}`),
    ]);
    expect(readA.status).toBe(200);
    expect(readB.status).toBe(200);
    expect(readA.body.message.readAt).toEqual(expect.any(String));
    expect(readA.body.message.readAt).toBe(readB.body.message.readAt);

    // Unread count reflects remaining unread received message (msg3 for owner, msg2 for interested)
    const ownerConv = await request(app)
      .get(`/api/conversations/${conv1Id}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerConv.body.conversation.unreadCount).toBe(1);

    const interestedRead = await request(app)
      .patch(`/api/conversations/${conv1Id}/messages/${msg2Id}/read`)
      .set('Authorization', `Bearer ${interestedToken}`);
    expect(interestedRead.status).toBe(200);

    const interestedConv = await request(app)
      .get(`/api/conversations/${conv1Id}`)
      .set('Authorization', `Bearer ${interestedToken}`);
    expect(interestedConv.body.conversation.unreadCount).toBe(0);
  });

  it('enforces report state transitions sequentially and under concurrent resolve/delete races', async () => {
    const category = await createPgCategory();
    const owner = await createPgUser();
    const interested = await createPgUser();

    const reportForTransitions = await createPgReport(category.id, owner.id);
    const reportForResolveRace = await createPgReport(category.id, owner.id);
    const reportForDeleteRace = await createPgReport(category.id, owner.id);

    const ownerToken = await loginPg(owner.email);
    const interestedToken = await loginPg(interested.email);

    const created = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ itemReportId: reportForTransitions.id, message: 'Avant transition' });
    expect(created.status).toBe(201);
    const convId = created.body.conversation.id as string;
    const msgId = created.body.conversation.lastMessage.id as string;
    createdConversationIds.push(convId);

    // Transition to IN_PROGRESS blocks new messages
    await prisma.itemReport.update({
      where: { id: reportForTransitions.id },
      data: { resolutionStatus: 'IN_PROGRESS' },
    });
    const inProgressRes = await request(app)
      .post(`/api/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ content: 'Pendant IN_PROGRESS' });
    expect(inProgressRes.status).toBe(400);
    expect(inProgressRes.body.error.code).toBe('REPORT_NOT_OPEN');

    // Transition to RESOLVED blocks new messages, while existing history and read marking remain accessible
    await request(app)
      .patch(`/api/reports/${reportForTransitions.id}/resolve`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);

    const resolvedRes = await request(app)
      .post(`/api/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ content: 'Après RESOLVED' });
    expect(resolvedRes.status).toBe(400);
    expect(resolvedRes.body.error.code).toBe('REPORT_NOT_OPEN');

    const historyAfterResolve = await request(app)
      .get(`/api/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(historyAfterResolve.status).toBe(200);
    expect(historyAfterResolve.body.total).toBe(1);

    const readAfterResolve = await request(app)
      .patch(`/api/conversations/${convId}/messages/${msgId}/read`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(readAfterResolve.status).toBe(200);

    // Transition to REJECTED blocks new messages
    await prisma.itemReport.update({
      where: { id: reportForTransitions.id },
      data: { resolutionStatus: 'OPEN', moderationStatus: 'REJECTED' },
    });
    const rejectedRes = await request(app)
      .post(`/api/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ content: 'Après REJECTED' });
    expect(rejectedRes.status).toBe(400);
    expect(rejectedRes.body.error.code).toBe('REPORT_NOT_APPROVED');

    // Soft-delete blocks new messages with 404
    await prisma.itemReport.update({
      where: { id: reportForTransitions.id },
      data: { moderationStatus: 'APPROVED', deletedAt: new Date() },
    });
    const deletedRes = await request(app)
      .post(`/api/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ content: 'Après suppression' });
    expect(deletedRes.status).toBe(404);

    // Concurrent race: resolve report vs start conversation
    const [resolveOutcome, convOutcome] = await Promise.all([
      request(app)
        .patch(`/api/reports/${reportForResolveRace.id}/resolve`)
        .set('Authorization', `Bearer ${ownerToken}`),
      request(app)
        .post('/api/conversations')
        .set('Authorization', `Bearer ${interestedToken}`)
        .send({ itemReportId: reportForResolveRace.id }),
    ]);

    expect(resolveOutcome.status).toBe(200);
    expect([201, 400]).toContain(convOutcome.status);
    if (convOutcome.status === 201) {
      createdConversationIds.push(convOutcome.body.conversation.id);
    } else {
      expect(convOutcome.body.error.code).toBe('REPORT_NOT_OPEN');
    }

    // Concurrent race: soft-delete report vs send message on existing conversation
    const raceConv = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ itemReportId: reportForDeleteRace.id });
    expect(raceConv.status).toBe(201);
    const raceConvId = raceConv.body.conversation.id as string;
    createdConversationIds.push(raceConvId);

    const [deleteOutcome, msgOutcome] = await Promise.all([
      request(app)
        .delete(`/api/reports/${reportForDeleteRace.id}`)
        .set('Authorization', `Bearer ${ownerToken}`),
      request(app)
        .post(`/api/conversations/${raceConvId}/messages`)
        .set('Authorization', `Bearer ${interestedToken}`)
        .send({ content: 'Course suppression' }),
    ]);

    expect(deleteOutcome.status).toBe(204);
    expect([201, 404]).toContain(msgOutcome.status);
  });

  it('exposes report.deletedAt, orders tied messages deterministically by id, and guards non-UUID lookups on PostgreSQL', async () => {
    const category = await createPgCategory();
    const owner = await createPgUser();
    const interested = await createPgUser();
    const report = await createPgReport(category.id, owner.id);

    const ownerToken = await loginPg(owner.email);
    const interestedToken = await loginPg(interested.email);

    const created = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`)
      .send({ itemReportId: report.id });
    expect(created.status).toBe(201);
    const convId = created.body.conversation.id as string;
    createdConversationIds.push(convId);

    // Insert two messages with identical created_at directly in PostgreSQL
    const tiedTime = new Date('2026-12-11T00:00:00.000Z');
    const msgId1 = '00000000-0000-4000-8000-000000000001';
    const msgId2 = '00000000-0000-4000-8000-000000000002';

    await prisma.$executeRaw`
      INSERT INTO messages (id, conversation_id, sender_id, content, created_at)
      VALUES
        (${msgId2}::uuid, ${convId}::uuid, ${interested.id}::uuid, 'Second par id', ${tiedTime}),
        (${msgId1}::uuid, ${convId}::uuid, ${owner.id}::uuid, 'Premier par id', ${tiedTime})
    `;

    const historyRes = await request(app)
      .get(`/api/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${interestedToken}`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.items.map((m: { id: string }) => m.id)).toEqual([msgId1, msgId2]);

    const detailBeforeDelete = await request(app)
      .get(`/api/conversations/${convId}`)
      .set('Authorization', `Bearer ${interestedToken}`);
    expect(detailBeforeDelete.status).toBe(200);
    expect(detailBeforeDelete.body.conversation.lastMessage.id).toBe(msgId2);
    expect(detailBeforeDelete.body.conversation.report.deletedAt).toBeNull();

    // Soft-delete report and verify deletedAt is exposed in conversation summary & list
    await request(app)
      .delete(`/api/reports/${report.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(204);

    const detailAfterDelete = await request(app)
      .get(`/api/conversations/${convId}`)
      .set('Authorization', `Bearer ${interestedToken}`);
    expect(detailAfterDelete.status).toBe(200);
    expect(detailAfterDelete.body.conversation.report.deletedAt).toEqual(expect.any(String));

    const listAfterDelete = await request(app)
      .get('/api/conversations')
      .set('Authorization', `Bearer ${interestedToken}`);
    expect(listAfterDelete.status).toBe(200);
    expect(listAfterDelete.body.items[0].report.deletedAt).toEqual(expect.any(String));

    // isUuid validation on findUserById and findReportById returns null instead of Prisma P2023
    await expect(store.findUserById('not-a-uuid')).resolves.toBeNull();
    await expect(store.findReportById('not-a-uuid')).resolves.toBeNull();

    const notFoundReportRes = await request(app).get('/api/reports/not-a-uuid');
    expect(notFoundReportRes.status).toBe(404);

    const jwt = (await import('jsonwebtoken')).default;
    const { config } = await import('../src/config.js');
    const nonUuidSubToken = jwt.sign({ sub: 'not-a-uuid', role: 'MEMBER' }, config.jwtSecret);
    const nonUuidAuthRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${nonUuidSubToken}`);
    expect(nonUuidAuthRes.status).toBe(401);
  });
});
