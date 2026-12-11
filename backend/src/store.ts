import { randomUUID } from 'node:crypto';
import { badRequest, conflict, forbidden, notFound } from './errors.js';
import { prisma } from './prisma.js';
import type {
  AccountStatus,
  CategoryRecord,
  ConversationFilters,
  ClaimRecord,
  ClaimStatus,
  ClaimType,
  ContentFlagRecord,
  FlagReason,
  FlagStatus,
  ConversationParticipant,
  ConversationRecord,
  ConversationReportSummary,
  ConversationView,
  MessageRecord,
  MessageView,
  ModerationStatus,
  ReportFilters,
  ReportRecord,
  ResolutionStatus,
  UserRecord,
  UserReportFilters,
} from './types.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

function toParticipant(user: { id: string; fullName: string }): ConversationParticipant {
  return { id: user.id, fullName: user.fullName };
}

function toClaimRecord(value: Record<string, unknown>): ClaimRecord {
  const { itemReport, ...claim } = value;
  return { ...claim, ...(itemReport ? { report: itemReport } : {}) } as unknown as ClaimRecord;
}

function toContentFlagRecord(value: Record<string, unknown>): ContentFlagRecord {
  const { itemReport, ...flag } = value;
  return { ...flag, ...(itemReport ? { report: itemReport } : {}) } as unknown as ContentFlagRecord;
}

function compareConversationRecency(a: ConversationView, b: ConversationView): number {
  const aTime = (a.lastMessageAt ?? a.createdAt).getTime();
  const bTime = (b.lastMessageAt ?? b.createdAt).getTime();
  return bTime - aTime;
}

function compareMessagesAsc(
  a: Pick<MessageRecord, 'createdAt' | 'id'>,
  b: Pick<MessageRecord, 'createdAt' | 'id'>
): number {
  const diff = a.createdAt.getTime() - b.createdAt.getTime();
  if (diff !== 0) return diff;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function assertReportAllowsMessaging(
  report: Pick<ReportRecord, 'deletedAt' | 'moderationStatus' | 'resolutionStatus'> | null
): asserts report is Pick<ReportRecord, 'deletedAt' | 'moderationStatus' | 'resolutionStatus'> {
  if (!report || report.deletedAt) {
    throw notFound('Report not found');
  }
  if (report.moderationStatus !== 'APPROVED') {
    throw badRequest('Only approved reports support messaging', 'REPORT_NOT_APPROVED');
  }
  if (report.resolutionStatus !== 'OPEN') {
    throw badRequest('Only open reports support messaging', 'REPORT_NOT_OPEN');
  }
}

function isConversationUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== 'object' || !('code' in err) || err.code !== 'P2002') {
    return false;
  }
  const meta =
    'meta' in err && err.meta && typeof err.meta === 'object'
      ? (err.meta as Record<string, unknown>)
      : undefined;
  if (!meta) return false;

  const serialized = JSON.stringify(meta);
  return (
    serialized.includes('conversations_report_interested_user_uk') ||
    (serialized.includes('item_report_id') && serialized.includes('interested_user_id')) ||
    (serialized.includes('itemReportId') && serialized.includes('interestedUserId'))
  );
}

export interface CreateUserInput {
  fullName: string;
  email: string;
  passwordHash: string;
  phone?: string | null;
}

export interface UpdateUserInput {
  fullName?: string;
  phone?: string | null;
  accountStatus?: AccountStatus;
}

export interface CreateCategoryInput {
  name: string;
  description?: string | null;
}

export interface UpdateCategoryInput {
  name?: string;
  description?: string | null;
  isActive?: boolean;
}

export interface CreateReportInput {
  title: string;
  description: string;
  type: 'LOST' | 'FOUND';
  country: string;
  city: string;
  locationDetails?: string | null;
  itemDate: Date;
  imageUrl?: string | null;
  userId: string;
  categoryId: string;
  moderationStatus: ModerationStatus;
  resolutionStatus: ResolutionStatus;
}

export type UpdateReportInput = Partial<
  Pick<
    CreateReportInput,
    | 'title'
    | 'description'
    | 'type'
    | 'country'
    | 'city'
    | 'locationDetails'
    | 'itemDate'
    | 'imageUrl'
    | 'categoryId'
    | 'moderationStatus'
    | 'resolutionStatus'
  >
>;

export interface CreateConversationInput {
  itemReportId: string;
  interestedUserId: string;
  initialMessage?: string;
}

export interface CreateMessageInput {
  conversationId: string;
  senderId: string;
  content: string;
}

export interface CreateClaimInput {
  itemReportId: string;
  claimantId: string;
  type: ClaimType;
  message: string;
  proofDetails?: string;
}

export interface Store {
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<UserRecord | null>;
  createUser(input: CreateUserInput): Promise<UserRecord>;
  updateUser(id: string, input: UpdateUserInput): Promise<UserRecord>;
  listUsers(): Promise<UserRecord[]>;

  listCategories(includeInactive: boolean): Promise<CategoryRecord[]>;
  findCategoryById(id: string): Promise<CategoryRecord | null>;
  createCategory(input: CreateCategoryInput): Promise<CategoryRecord>;
  updateCategory(id: string, input: UpdateCategoryInput): Promise<CategoryRecord>;
  hasReportsForCategory(id: string): Promise<boolean>;
  deleteCategory(id: string): Promise<void>;

  listReports(filters: ReportFilters): Promise<ReportRecord[]>;
  listUserReports(userId: string, filters: UserReportFilters): Promise<ReportRecord[]>;
  findReportById(id: string): Promise<ReportRecord | null>;
  createReport(input: CreateReportInput): Promise<ReportRecord>;
  updateReport(id: string, input: UpdateReportInput): Promise<ReportRecord>;
  softDeleteReport(id: string): Promise<void>;
  listModerationReports(status?: ModerationStatus): Promise<ReportRecord[]>;

  createClaim(input: CreateClaimInput): Promise<ClaimRecord>;
  listClaims(userId: string | null, side: 'sent' | 'received' | 'all'): Promise<ClaimRecord[]>;
  changeClaimStatus(id: string, userId: string, role: string, status: 'ACCEPTED' | 'REJECTED' | 'CANCELLED'): Promise<ClaimRecord>;
  confirmClaim(id: string, userId: string): Promise<ClaimRecord>;
  createContentFlag(input: { itemReportId: string; reporterId: string; reason: FlagReason; details?: string }): Promise<ContentFlagRecord>;
  listContentFlags(): Promise<ContentFlagRecord[]>;
  updateContentFlagStatus(id: string, status: FlagStatus): Promise<ContentFlagRecord>;
  getAdminSummary(): Promise<Record<string, number>>;

  listUserConversations(userId: string, filters?: ConversationFilters): Promise<ConversationView[]>;
  findConversationById(id: string): Promise<ConversationRecord | null>;
  findConversationViewById(id: string, viewerId: string): Promise<ConversationView | null>;
  findConversationByReportAndUser(
    itemReportId: string,
    interestedUserId: string
  ): Promise<ConversationRecord | null>;
  createConversation(input: CreateConversationInput): Promise<ConversationView>;
  listConversationMessages(conversationId: string): Promise<MessageView[]>;
  findMessageById(id: string): Promise<MessageRecord | null>;
  createMessage(input: CreateMessageInput): Promise<MessageView>;
  markMessageAsRead(id: string): Promise<MessageView>;
}

export class PrismaStore implements Store {
  async findUserByEmail(email: string) {
    return (await prisma.user.findUnique({ where: { email } })) as unknown as
      | UserRecord
      | null;
  }

  async findUserById(id: string) {
    if (!isUuid(id)) return null;
    return (await prisma.user.findUnique({ where: { id } })) as unknown as
      | UserRecord
      | null;
  }

  async createUser(input: CreateUserInput) {
    return (await prisma.user.create({ data: input as never })) as unknown as UserRecord;
  }

  async updateUser(id: string, input: UpdateUserInput) {
    return (await prisma.user.update({
      where: { id },
      data: input as never,
    })) as unknown as UserRecord;
  }

  async listUsers() {
    return await prisma.user.findMany({ orderBy: { createdAt: 'desc' } }) as unknown as UserRecord[];
  }

  async getAdminSummary() {
    const [users, reports, claims, flags] = await Promise.all([
      prisma.user.groupBy({ by: ['accountStatus'], _count: true }),
      prisma.itemReport.groupBy({ by: ['type', 'moderationStatus', 'resolutionStatus'], where: { deletedAt: null }, _count: true }),
      prisma.claim.groupBy({ by: ['status'], _count: true }),
      prisma.contentFlag.groupBy({ by: ['status'], _count: true }),
    ]);
    const count = (rows: Array<{ _count: number }>) => rows.reduce((n, row) => n + row._count, 0);
    return {
      activeUsers: count(users.filter(row => row.accountStatus === 'ACTIVE')),
      suspendedUsers: count(users.filter(row => row.accountStatus === 'SUSPENDED')),
      totalReports: count(reports),
      lostReports: count(reports.filter(row => row.type === 'LOST')),
      foundReports: count(reports.filter(row => row.type === 'FOUND')),
      pendingReports: count(reports.filter(row => row.moderationStatus === 'PENDING')),
      resolvedReports: count(reports.filter(row => row.resolutionStatus === 'RESOLVED')),
      pendingClaims: count(claims.filter(row => row.status === 'PENDING')),
      pendingFlags: count(flags.filter(row => ['PENDING', 'UNDER_REVIEW'].includes(row.status))),
    };
  }

  async listCategories(includeInactive: boolean) {
    const categories = await prisma.category.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: { name: 'asc' },
    });
    return categories as unknown as CategoryRecord[];
  }

  async findCategoryById(id: string) {
    return (await prisma.category.findUnique({ where: { id } })) as unknown as
      | CategoryRecord
      | null;
  }

  async createCategory(input: CreateCategoryInput) {
    return (await prisma.category.create({ data: input as never })) as unknown as CategoryRecord;
  }

  async updateCategory(id: string, input: UpdateCategoryInput) {
    return (await prisma.category.update({
      where: { id },
      data: input as never,
    })) as unknown as CategoryRecord;
  }

  async hasReportsForCategory(id: string) {
    return (await prisma.itemReport.count({ where: { categoryId: id } })) > 0;
  }

  async deleteCategory(id: string) {
    await prisma.category.delete({ where: { id } });
  }

  private buildReportWhere(
    baseWhere: Record<string, unknown>,
    filters: ReportFilters
  ): Record<string, unknown> {
    const where: Record<string, unknown> = { ...baseWhere };

    if (filters.type) where.type = filters.type;
    if (filters.categoryId) where.categoryId = filters.categoryId;
    if (filters.country) where.country = { contains: filters.country, mode: 'insensitive' };
    if (filters.city) where.city = { contains: filters.city, mode: 'insensitive' };
    if (filters.q) {
      where.OR = [
        { title: { contains: filters.q, mode: 'insensitive' } },
        { description: { contains: filters.q, mode: 'insensitive' } },
        { city: { contains: filters.q, mode: 'insensitive' } },
        { country: { contains: filters.q, mode: 'insensitive' } },
      ];
    }

    return where;
  }

  async listReports(filters: ReportFilters) {
    const where = this.buildReportWhere(
      {
        moderationStatus: 'APPROVED',
        resolutionStatus: { not: 'RESOLVED' },
        deletedAt: null,
      },
      filters
    );

    const dateFilter = filters.dateFrom || filters.dateTo
      ? { gte: filters.dateFrom, lte: filters.dateTo }
      : undefined;
    if (dateFilter) where.itemDate = dateFilter;
    const reports = await prisma.itemReport.findMany({
      where: where as never,
      orderBy: { [filters.sortBy ?? 'createdAt']: filters.sortOrder ?? 'desc' },
    });
    return reports as unknown as ReportRecord[];
  }

  async listUserReports(userId: string, filters: UserReportFilters) {
    const baseWhere: Record<string, unknown> = {
      userId,
      deletedAt: null,
    };
    if (filters.moderationStatus) baseWhere.moderationStatus = filters.moderationStatus;
    if (filters.resolutionStatus) baseWhere.resolutionStatus = filters.resolutionStatus;

    const where = this.buildReportWhere(baseWhere, filters);
    if (filters.dateFrom || filters.dateTo) {
      where.itemDate = { gte: filters.dateFrom, lte: filters.dateTo };
    }

    const reports = await prisma.itemReport.findMany({
      where: where as never,
      orderBy: { [filters.sortBy ?? 'createdAt']: filters.sortOrder ?? 'desc' },
    });
    return reports as unknown as ReportRecord[];
  }

  async findReportById(id: string) {
    if (!isUuid(id)) return null;
    return (await prisma.itemReport.findUnique({ where: { id } })) as unknown as
      | ReportRecord
      | null;
  }

  async createReport(input: CreateReportInput) {
    return (await prisma.itemReport.create({ data: input as never })) as unknown as ReportRecord;
  }

  async updateReport(id: string, input: UpdateReportInput) {
    return (await prisma.itemReport.update({
      where: { id },
      data: input as never,
    })) as unknown as ReportRecord;
  }

  async softDeleteReport(id: string) {
    await prisma.itemReport.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async listModerationReports(status?: ModerationStatus) {
    return await prisma.itemReport.findMany({
      where: { deletedAt: null, ...(status ? { moderationStatus: status } : {}) },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    }) as unknown as ReportRecord[];
  }

  async createClaim(input: CreateClaimInput) {
    return await prisma.$transaction(async (tx) => {
      const report = await tx.itemReport.findUnique({ where: { id: input.itemReportId } });
      if (!report || report.deletedAt) throw notFound('Report not found');
      if (report.moderationStatus !== 'APPROVED') throw badRequest('Report is not approved', 'REPORT_NOT_APPROVED');
      if (report.resolutionStatus !== 'OPEN') throw badRequest('Report is not open', 'REPORT_NOT_OPEN');
      if (report.userId === input.claimantId) throw badRequest('Cannot claim your own report', 'SELF_CLAIM');
      if ((input.type === 'OWNER_CLAIM' && report.type !== 'FOUND') || (input.type === 'FINDER_SIGNAL' && report.type !== 'LOST')) {
        throw badRequest('Claim type does not match report type', 'CLAIM_TYPE_MISMATCH');
      }
      const existing = await tx.claim.findFirst({ where: { itemReportId: input.itemReportId, claimantId: input.claimantId, status: { in: ['PENDING', 'ACCEPTED'] } } });
      if (existing) throw conflict('An active claim already exists', 'CLAIM_EXISTS');
      return await tx.claim.create({
        data: { ...input },
        include: { itemReport: { select: { id: true, title: true, type: true, city: true, country: true, userId: true } }, claimant: { select: { id: true, fullName: true } } },
      }).then(toClaimRecord);
    });
  }

  async listClaims(userId: string | null, side: 'sent' | 'received' | 'all') {
    return await prisma.claim.findMany({
      where: side === 'all' ? undefined : side === 'sent' ? { claimantId: userId! } : { itemReport: { userId: userId! } },
      orderBy: { createdAt: 'desc' },
      include: { itemReport: { select: { id: true, title: true, type: true, city: true, country: true, userId: true } }, claimant: { select: { id: true, fullName: true } } },
    }).then(rows => rows.map(row => toClaimRecord(row as unknown as Record<string, unknown>)));
  }

  async changeClaimStatus(id: string, userId: string, role: string, status: 'ACCEPTED' | 'REJECTED' | 'CANCELLED') {
    return await prisma.$transaction(async (tx) => {
      const claim = await tx.claim.findUnique({ where: { id }, include: { itemReport: true } });
      if (!claim) throw notFound('Claim not found');
      if (status === 'CANCELLED') {
        if (claim.claimantId !== userId || !['PENDING', 'ACCEPTED'].includes(claim.status)) throw forbidden('Only the claimant can cancel an active claim');
      } else if ((claim.itemReport.userId !== userId && role !== 'ADMIN') || claim.status !== 'PENDING') {
        throw forbidden('Only the report owner or administrator can process a pending claim');
      }
      await tx.claim.update({ where: { id }, data: { status } });
      if (status === 'ACCEPTED') await tx.itemReport.update({ where: { id: claim.itemReportId }, data: { resolutionStatus: 'IN_PROGRESS' } });
      if (status === 'CANCELLED' && claim.status === 'ACCEPTED') await tx.itemReport.update({ where: { id: claim.itemReportId }, data: { resolutionStatus: 'OPEN' } });
      const updated = await tx.claim.findUniqueOrThrow({ where: { id }, include: { itemReport: { select: { id: true, title: true, type: true, city: true, country: true, userId: true } }, claimant: { select: { id: true, fullName: true } } } });
      return toClaimRecord(updated as unknown as Record<string, unknown>);
    });
  }

  async confirmClaim(id: string, userId: string) {
    return await prisma.$transaction(async (tx) => {
      const claim = await tx.claim.findUnique({ where: { id }, include: { itemReport: true } });
      if (!claim) throw notFound('Claim not found');
      if (claim.status !== 'ACCEPTED') throw badRequest('Only accepted claims can be confirmed', 'CLAIM_NOT_ACCEPTED');
      if (claim.claimantId !== userId && claim.itemReport.userId !== userId) throw forbidden('Only claim participants can confirm restitution');
      const now = new Date();
      const updated = await tx.claim.update({ where: { id }, data: claim.claimantId === userId ? { claimantConfirmedAt: now } : { ownerConfirmedAt: now } });
      if (updated.ownerConfirmedAt && updated.claimantConfirmedAt) {
        await tx.itemReport.update({ where: { id: claim.itemReportId }, data: { resolutionStatus: 'RESOLVED' } });
        await tx.claim.update({ where: { id }, data: { status: 'COMPLETED' } });
      }
      const result = await tx.claim.findUniqueOrThrow({ where: { id }, include: { itemReport: { select: { id: true, title: true, type: true, city: true, country: true, userId: true } }, claimant: { select: { id: true, fullName: true } } } });
      return toClaimRecord(result as unknown as Record<string, unknown>);
    });
  }

  async createContentFlag(input: { itemReportId: string; reporterId: string; reason: FlagReason; details?: string }) {
    const report = await prisma.itemReport.findUnique({ where: { id: input.itemReportId } });
    if (!report || report.deletedAt || report.moderationStatus !== 'APPROVED') throw notFound('Public report not found');
    if (report.userId === input.reporterId) throw badRequest('Cannot flag your own report', 'SELF_FLAG');
    return toContentFlagRecord(await prisma.contentFlag.create({ data: input, include: { itemReport: { select: { id: true, title: true } } } }) as unknown as Record<string, unknown>);
  }

  async listContentFlags() {
    return (await prisma.contentFlag.findMany({ orderBy: [{ createdAt: 'asc' }], include: { itemReport: { select: { id: true, title: true } } } })).map(row => toContentFlagRecord(row as unknown as Record<string, unknown>));
  }

  async updateContentFlagStatus(id: string, status: FlagStatus) {
    return toContentFlagRecord(await prisma.contentFlag.update({ where: { id }, data: { status }, include: { itemReport: { select: { id: true, title: true } } } }) as unknown as Record<string, unknown>);
  }

  private static readonly participantSelect = {
    id: true,
    fullName: true,
  } as const;

  private static readonly reportSummarySelect = {
    id: true,
    title: true,
    type: true,
    city: true,
    country: true,
    moderationStatus: true,
    resolutionStatus: true,
    deletedAt: true,
  } as const;

  private conversationInclude(viewerId: string) {
    return {
      itemReport: { select: PrismaStore.reportSummarySelect },
      owner: { select: PrismaStore.participantSelect },
      interestedUser: { select: PrismaStore.participantSelect },
      messages: {
        orderBy: [{ createdAt: 'desc' as const }, { id: 'desc' as const }],
        take: 1,
        include: {
          sender: { select: PrismaStore.participantSelect },
        },
      },
      _count: {
        select: {
          messages: {
            where: {
              senderId: { not: viewerId },
              readAt: null,
            },
          },
        },
      },
    };
  }

  private toPrismaMessageView(message: {
    id: string;
    conversationId: string;
    senderId: string;
    sender: { id: string; fullName: string };
    content: string;
    readAt: Date | null;
    createdAt: Date;
  }): MessageView {
    return {
      id: message.id,
      conversationId: message.conversationId,
      senderId: message.senderId,
      sender: toParticipant(message.sender),
      content: message.content,
      readAt: message.readAt,
      createdAt: message.createdAt,
    };
  }

  private toPrismaConversationView(conversation: {
    id: string;
    itemReportId: string;
    ownerId: string;
    interestedUserId: string;
    lastMessageAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    itemReport: ConversationReportSummary;
    owner: { id: string; fullName: string };
    interestedUser: { id: string; fullName: string };
    messages: Array<{
      id: string;
      conversationId: string;
      senderId: string;
      sender: { id: string; fullName: string };
      content: string;
      readAt: Date | null;
      createdAt: Date;
    }>;
    _count: { messages: number };
  }): ConversationView {
    const last = conversation.messages[0];
    return {
      id: conversation.id,
      itemReportId: conversation.itemReportId,
      report: { ...conversation.itemReport },
      ownerId: conversation.ownerId,
      interestedUserId: conversation.interestedUserId,
      owner: toParticipant(conversation.owner),
      interestedUser: toParticipant(conversation.interestedUser),
      lastMessageAt: conversation.lastMessageAt,
      lastMessage: last ? this.toPrismaMessageView(last) : null,
      unreadCount: conversation._count.messages,
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt,
    };
  }

  async listUserConversations(userId: string, filters: ConversationFilters = {}) {
    const where: Record<string, unknown> = {
      OR: [{ ownerId: userId }, { interestedUserId: userId }],
    };
    if (filters.itemReportId) {
      if (!isUuid(filters.itemReportId)) return [];
      where.itemReportId = filters.itemReportId;
    }

    const conversations = await prisma.conversation.findMany({
      where: where as never,
      include: this.conversationInclude(userId),
    });

    return conversations
      .map((item) => this.toPrismaConversationView(item as never))
      .sort(compareConversationRecency);
  }

  async findConversationById(id: string) {
    if (!isUuid(id)) return null;
    return (await prisma.conversation.findUnique({ where: { id } })) as unknown as
      | ConversationRecord
      | null;
  }

  async findConversationViewById(id: string, viewerId: string) {
    if (!isUuid(id)) return null;
    const conversation = await prisma.conversation.findUnique({
      where: { id },
      include: this.conversationInclude(viewerId),
    });
    return conversation ? this.toPrismaConversationView(conversation as never) : null;
  }

  async findConversationByReportAndUser(itemReportId: string, interestedUserId: string) {
    if (!isUuid(itemReportId) || !isUuid(interestedUserId)) return null;
    return (await prisma.conversation.findUnique({
      where: {
        itemReportId_interestedUserId: { itemReportId, interestedUserId },
      },
    })) as unknown as ConversationRecord | null;
  }

  async createConversation(input: CreateConversationInput) {
    if (!isUuid(input.itemReportId)) {
      throw notFound('Report not found');
    }

    try {
      const conversation = await prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw<
          Array<{
            id: string;
            user_id: string;
            moderation_status: ModerationStatus;
            resolution_status: ResolutionStatus;
            deleted_at: Date | null;
          }>
        >`
          SELECT id, user_id, moderation_status, resolution_status, deleted_at
          FROM item_reports
          WHERE id = ${input.itemReportId}::uuid
          FOR SHARE
        `;

        const report = rows[0] ?? null;
        assertReportAllowsMessaging(
          report
            ? {
                deletedAt: report.deleted_at,
                moderationStatus: report.moderation_status,
                resolutionStatus: report.resolution_status,
              }
            : null
        );

        if (report.user_id === input.interestedUserId) {
          throw badRequest('Cannot start a conversation on your own report', 'SELF_CONVERSATION');
        }

        const existing = await tx.conversation.findUnique({
          where: {
            itemReportId_interestedUserId: {
              itemReportId: report.id,
              interestedUserId: input.interestedUserId,
            },
          },
          select: { id: true },
        });
        if (existing) {
          throw conflict('A conversation already exists for this report', 'CONVERSATION_EXISTS');
        }

        const now = new Date();
        const created = await tx.conversation.create({
          data: {
            itemReportId: report.id,
            ownerId: report.user_id,
            interestedUserId: input.interestedUserId,
            lastMessageAt: input.initialMessage ? now : null,
          },
        });

        if (input.initialMessage) {
          await tx.message.create({
            data: {
              conversationId: created.id,
              senderId: input.interestedUserId,
              content: input.initialMessage,
              createdAt: now,
            },
          });
        }

        return tx.conversation.findUniqueOrThrow({
          where: { id: created.id },
          include: this.conversationInclude(input.interestedUserId),
        });
      });

      return this.toPrismaConversationView(conversation as never);
    } catch (err) {
      if (isConversationUniqueViolation(err)) {
        throw conflict('A conversation already exists for this report', 'CONVERSATION_EXISTS');
      }
      throw err;
    }
  }

  async listConversationMessages(conversationId: string) {
    if (!isUuid(conversationId)) return [];
    const messages = await prisma.message.findMany({
      where: { conversationId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      include: {
        sender: { select: PrismaStore.participantSelect },
      },
    });
    return messages.map((message) => this.toPrismaMessageView(message as never));
  }

  async findMessageById(id: string) {
    if (!isUuid(id)) return null;
    return (await prisma.message.findUnique({ where: { id } })) as unknown as
      | MessageRecord
      | null;
  }

  async createMessage(input: CreateMessageInput) {
    if (!isUuid(input.conversationId)) {
      throw notFound('Conversation not found');
    }

    const message = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<
        Array<{
          id: string;
          owner_id: string;
          interested_user_id: string;
          moderation_status: ModerationStatus;
          resolution_status: ResolutionStatus;
          deleted_at: Date | null;
        }>
      >`
        SELECT
          c.id,
          c.owner_id,
          c.interested_user_id,
          r.moderation_status,
          r.resolution_status,
          r.deleted_at
        FROM conversations c
        INNER JOIN item_reports r ON r.id = c.item_report_id
        WHERE c.id = ${input.conversationId}::uuid
        FOR UPDATE OF c
        FOR SHARE OF r
      `;

      const locked = rows[0] ?? null;
      if (!locked) {
        throw notFound('Conversation not found');
      }

      if (locked.owner_id !== input.senderId && locked.interested_user_id !== input.senderId) {
        throw forbidden('Only conversation participants can access this conversation');
      }

      assertReportAllowsMessaging({
        deletedAt: locked.deleted_at,
        moderationStatus: locked.moderation_status,
        resolutionStatus: locked.resolution_status,
      });

      const created = await tx.message.create({
        data: {
          conversationId: input.conversationId,
          senderId: input.senderId,
          content: input.content,
        },
        include: {
          sender: { select: PrismaStore.participantSelect },
        },
      });

      await tx.$executeRaw`
        UPDATE conversations
        SET last_message_at = GREATEST(COALESCE(last_message_at, ${created.createdAt}), ${created.createdAt})
        WHERE id = ${input.conversationId}::uuid
      `;

      return created;
    });

    return this.toPrismaMessageView(message as never);
  }

  async markMessageAsRead(id: string) {
    await prisma.message.updateMany({
      where: { id, readAt: null },
      data: { readAt: new Date() },
    });

    const message = await prisma.message.findUniqueOrThrow({
      where: { id },
      include: {
        sender: { select: PrismaStore.participantSelect },
      },
    });

    return this.toPrismaMessageView(message as never);
  }
}

/** In-memory implementation used by the API tests: no database required. */
export class MemoryStore implements Store {
  readonly users: UserRecord[] = [];
  readonly categories: CategoryRecord[] = [];
  readonly reports: ReportRecord[] = [];
  readonly conversations: ConversationRecord[] = [];
  readonly messages: MessageRecord[] = [];
  readonly claims: ClaimRecord[] = [];
  readonly contentFlags: ContentFlagRecord[] = [];

  private async record<T>(value: T): Promise<T> {
    return value;
  }

  async findUserByEmail(email: string) {
    return this.record(this.users.find((user) => user.email === email) ?? null);
  }

  async findUserById(id: string) {
    return this.record(this.users.find((user) => user.id === id) ?? null);
  }

  async createUser(input: CreateUserInput) {
    const now = new Date();
    const user: UserRecord = {
      id: randomUUID(),
      fullName: input.fullName,
      email: input.email,
      passwordHash: input.passwordHash,
      phone: input.phone ?? null,
      sharePhoneAfterAcceptance: false,
      role: 'MEMBER',
      accountStatus: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    };
    this.users.push(user);
    return this.record(user);
  }

  async updateUser(id: string, input: UpdateUserInput) {
    const user = this.users.find((item) => item.id === id);
    if (!user) throw new Error('User not found');
    Object.assign(user, input, { updatedAt: new Date() });
    return this.record(user);
  }

  async listUsers() { return this.record([...this.users]); }
  async getAdminSummary() {
    return {
      activeUsers: this.users.filter(u => u.accountStatus === 'ACTIVE').length,
      suspendedUsers: this.users.filter(u => u.accountStatus === 'SUSPENDED').length,
      totalReports: this.reports.filter(r => !r.deletedAt).length,
      lostReports: this.reports.filter(r => !r.deletedAt && r.type === 'LOST').length,
      foundReports: this.reports.filter(r => !r.deletedAt && r.type === 'FOUND').length,
      pendingReports: this.reports.filter(r => !r.deletedAt && r.moderationStatus === 'PENDING').length,
      resolvedReports: this.reports.filter(r => !r.deletedAt && r.resolutionStatus === 'RESOLVED').length,
      pendingClaims: this.claims.filter(c => c.status === 'PENDING').length,
      pendingFlags: this.contentFlags.filter(f => ['PENDING', 'UNDER_REVIEW'].includes(f.status)).length,
    };
  }

  async listCategories(includeInactive: boolean) {
    return this.record(
      this.categories.filter((category) => includeInactive || category.isActive)
    );
  }

  async findCategoryById(id: string) {
    return this.record(this.categories.find((category) => category.id === id) ?? null);
  }

  async createCategory(input: CreateCategoryInput) {
    const now = new Date();
    const category: CategoryRecord = {
      id: randomUUID(),
      name: input.name,
      description: input.description ?? null,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    this.categories.push(category);
    return this.record(category);
  }

  async updateCategory(id: string, input: UpdateCategoryInput) {
    const category = this.categories.find((item) => item.id === id);
    if (!category) throw new Error('Category not found');
    Object.assign(category, input, { updatedAt: new Date() });
    return this.record(category);
  }

  async hasReportsForCategory(id: string) {
    return this.record(this.reports.some((report) => report.categoryId === id));
  }

  async deleteCategory(id: string) {
    const index = this.categories.findIndex((category) => category.id === id);
    if (index < 0) throw new Error('Category not found');
    this.categories.splice(index, 1);
    await this.record(undefined);
  }

  private matchesReportFilters(report: ReportRecord, filters: ReportFilters): boolean {
    const query = filters.q?.toLowerCase();
    return (
      (!filters.type || report.type === filters.type) &&
      (!filters.categoryId || report.categoryId === filters.categoryId) &&
      (!filters.country || report.country.toLowerCase().includes(filters.country.toLowerCase())) &&
      (!filters.city || report.city.toLowerCase().includes(filters.city.toLowerCase())) &&
        (!filters.dateFrom || report.itemDate >= filters.dateFrom) &&
        (!filters.dateTo || report.itemDate <= filters.dateTo) &&
      (!query ||
        report.title.toLowerCase().includes(query) ||
        report.description.toLowerCase().includes(query) ||
        report.city.toLowerCase().includes(query) ||
        report.country.toLowerCase().includes(query))
    );
  }

  async listReports(filters: ReportFilters) {
    return this.record(
      this.reports
        .filter(
          (report) =>
            report.moderationStatus === 'APPROVED' &&
            report.resolutionStatus !== 'RESOLVED' &&
            !report.deletedAt
        )
        .filter((report) => this.matchesReportFilters(report, filters))
        .filter(report => (!filters.dateFrom || report.itemDate >= filters.dateFrom) && (!filters.dateTo || report.itemDate <= filters.dateTo))
        .sort((a, b) => ((filters.sortBy === 'itemDate' ? a.itemDate : a.createdAt).getTime() - (filters.sortBy === 'itemDate' ? b.itemDate : b.createdAt).getTime()) * (filters.sortOrder === 'asc' ? 1 : -1))
    );
  }

  async listUserReports(userId: string, filters: UserReportFilters) {
    return this.record(
      this.reports
        .filter((report) => report.userId === userId && !report.deletedAt)
        .filter(
          (report) =>
            !filters.moderationStatus || report.moderationStatus === filters.moderationStatus
        )
        .filter(
          (report) =>
            !filters.resolutionStatus || report.resolutionStatus === filters.resolutionStatus
        )
        .filter((report) => this.matchesReportFilters(report, filters))
        .sort((a, b) => ((filters.sortBy === 'itemDate' ? a.itemDate : a.createdAt).getTime() - (filters.sortBy === 'itemDate' ? b.itemDate : b.createdAt).getTime()) * (filters.sortOrder === 'asc' ? 1 : -1))
    );
  }

  async findReportById(id: string) {
    return this.record(this.reports.find((report) => report.id === id) ?? null);
  }

  async createReport(input: CreateReportInput) {
    const now = new Date();
    const report: ReportRecord = {
      id: randomUUID(),
      title: input.title,
      description: input.description,
      type: input.type,
      country: input.country,
      city: input.city,
      locationDetails: input.locationDetails ?? null,
      itemDate: input.itemDate,
      imageUrl: input.imageUrl ?? null,
      moderationStatus: input.moderationStatus,
      resolutionStatus: input.resolutionStatus,
      userId: input.userId,
      categoryId: input.categoryId,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    this.reports.push(report);
    return this.record(report);
  }

  async updateReport(id: string, input: UpdateReportInput) {
    const report = this.reports.find((item) => item.id === id);
    if (!report) throw new Error('Report not found');
    Object.assign(report, input, { updatedAt: new Date() });
    return this.record(report);
  }

  async softDeleteReport(id: string) {
    const report = this.reports.find((item) => item.id === id);
    if (!report) throw new Error('Report not found');
    report.deletedAt = new Date();
    await this.record(undefined);
  }

  async listModerationReports(status?: ModerationStatus) {
    return this.record(this.reports.filter(r => !r.deletedAt && (!status || r.moderationStatus === status)).sort((a,b) => a.createdAt.getTime()-b.createdAt.getTime()));
  }

  async createClaim(input: CreateClaimInput) {
    const report = this.reports.find(r => r.id === input.itemReportId && !r.deletedAt);
    if (!report) throw notFound('Report not found');
    if (report.moderationStatus !== 'APPROVED') throw badRequest('Report is not approved', 'REPORT_NOT_APPROVED');
    if (report.resolutionStatus !== 'OPEN') throw badRequest('Report is not open', 'REPORT_NOT_OPEN');
    if (report.userId === input.claimantId) throw badRequest('Cannot claim your own report', 'SELF_CLAIM');
    if ((input.type === 'OWNER_CLAIM' && report.type !== 'FOUND') || (input.type === 'FINDER_SIGNAL' && report.type !== 'LOST')) throw badRequest('Claim type does not match report type', 'CLAIM_TYPE_MISMATCH');
    if (this.claims.some(c => c.itemReportId === input.itemReportId && c.claimantId === input.claimantId && ['PENDING','ACCEPTED'].includes(c.status))) throw conflict('An active claim already exists', 'CLAIM_EXISTS');
    const now = new Date();
    const claim: ClaimRecord = { id: randomUUID(), ...input, proofDetails: input.proofDetails ?? null, status: 'PENDING', ownerConfirmedAt: null, claimantConfirmedAt: null, createdAt: now, updatedAt: now, report: { id: report.id, title: report.title, type: report.type, city: report.city, country: report.country, userId: report.userId }, claimant: this.getParticipantOrThrow(input.claimantId) };
    this.claims.push(claim); return this.record(claim);
  }

  async listClaims(userId: string | null, side: 'sent' | 'received' | 'all') {
    return this.record(this.claims.filter(c => side === 'all' || (side === 'sent' ? c.claimantId === userId : c.report?.userId === userId)));
  }

  async changeClaimStatus(id: string, userId: string, role: string, status: 'ACCEPTED' | 'REJECTED' | 'CANCELLED') {
    const claim = this.claims.find(c => c.id === id); if (!claim) throw notFound('Claim not found');
    if (status === 'CANCELLED') { if (claim.claimantId !== userId || !['PENDING','ACCEPTED'].includes(claim.status)) throw forbidden(); }
    else if ((claim.report?.userId !== userId && role !== 'ADMIN') || claim.status !== 'PENDING') throw forbidden();
    const previous = claim.status; claim.status = status; claim.updatedAt = new Date();
    const report = this.reports.find(r => r.id === claim.itemReportId);
    if (report && status === 'ACCEPTED') report.resolutionStatus = 'IN_PROGRESS';
    if (report && status === 'CANCELLED' && previous === 'ACCEPTED') report.resolutionStatus = 'OPEN';
    return this.record(claim);
  }

  async confirmClaim(id: string, userId: string) {
    const claim = this.claims.find(c => c.id === id); if (!claim) throw notFound('Claim not found');
    if (claim.status !== 'ACCEPTED') throw badRequest('Only accepted claims can be confirmed', 'CLAIM_NOT_ACCEPTED');
    if (claim.claimantId !== userId && claim.report?.userId !== userId) throw forbidden();
    if (claim.claimantId === userId) claim.claimantConfirmedAt = new Date(); else claim.ownerConfirmedAt = new Date();
    if (claim.claimantConfirmedAt && claim.ownerConfirmedAt) { claim.status = 'COMPLETED'; const report = this.reports.find(r => r.id === claim.itemReportId); if (report) report.resolutionStatus = 'RESOLVED'; }
    return this.record(claim);
  }

  async createContentFlag(input: { itemReportId: string; reporterId: string; reason: FlagReason; details?: string }) {
    const report = this.reports.find(r => r.id === input.itemReportId && !r.deletedAt && r.moderationStatus === 'APPROVED');
    if (!report) throw notFound('Public report not found');
    if (report.userId === input.reporterId) throw badRequest('Cannot flag your own report', 'SELF_FLAG');
    const now = new Date(); const flag: ContentFlagRecord = { id: randomUUID(), ...input, details: input.details ?? null, status: 'PENDING', createdAt: now, updatedAt: now, report: { id: report.id, title: report.title } };
    this.contentFlags.push(flag); return this.record(flag);
  }

  async listContentFlags() { return this.record(this.contentFlags); }
  async updateContentFlagStatus(id: string, status: FlagStatus) { const flag = this.contentFlags.find(f => f.id === id); if (!flag) throw notFound('Flag not found'); flag.status = status; flag.updatedAt = new Date(); return this.record(flag); }

  private getParticipantOrThrow(userId: string): ConversationParticipant {
    const user = this.users.find((item) => item.id === userId);
    if (!user) throw new Error('User not found');
    return toParticipant(user);
  }

  private toMemoryMessageView(message: MessageRecord): MessageView {
    return {
      id: message.id,
      conversationId: message.conversationId,
      senderId: message.senderId,
      sender: this.getParticipantOrThrow(message.senderId),
      content: message.content,
      readAt: message.readAt,
      createdAt: message.createdAt,
    };
  }

  private toMemoryConversationView(
    conversation: ConversationRecord,
    viewerId: string
  ): ConversationView {
    const report = this.reports.find((item) => item.id === conversation.itemReportId);
    if (!report) throw new Error('Report not found');

    const conversationMessages = this.messages
      .filter((message) => message.conversationId === conversation.id)
      .sort(compareMessagesAsc);

    const last = conversationMessages[conversationMessages.length - 1];
    const unreadCount = conversationMessages.filter(
      (message) => message.senderId !== viewerId && message.readAt === null
    ).length;

    return {
      id: conversation.id,
      itemReportId: conversation.itemReportId,
      report: {
        id: report.id,
        title: report.title,
        type: report.type,
        city: report.city,
        country: report.country,
        moderationStatus: report.moderationStatus,
        resolutionStatus: report.resolutionStatus,
        deletedAt: report.deletedAt,
      },
      ownerId: conversation.ownerId,
      interestedUserId: conversation.interestedUserId,
      owner: this.getParticipantOrThrow(conversation.ownerId),
      interestedUser: this.getParticipantOrThrow(conversation.interestedUserId),
      lastMessageAt: conversation.lastMessageAt,
      lastMessage: last ? this.toMemoryMessageView(last) : null,
      unreadCount,
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt,
    };
  }

  async listUserConversations(userId: string, filters: ConversationFilters = {}) {
    return this.record(
      this.conversations
        .filter(
          (conversation) =>
            (conversation.ownerId === userId || conversation.interestedUserId === userId) &&
            (!filters.itemReportId || conversation.itemReportId === filters.itemReportId)
        )
        .map((conversation) => this.toMemoryConversationView(conversation, userId))
        .sort(compareConversationRecency)
    );
  }

  async findConversationById(id: string) {
    return this.record(
      this.conversations.find((conversation) => conversation.id === id) ?? null
    );
  }

  async findConversationViewById(id: string, viewerId: string) {
    const conversation = this.conversations.find((item) => item.id === id);
    return this.record(
      conversation ? this.toMemoryConversationView(conversation, viewerId) : null
    );
  }

  async findConversationByReportAndUser(itemReportId: string, interestedUserId: string) {
    return this.record(
      this.conversations.find(
        (conversation) =>
          conversation.itemReportId === itemReportId &&
          conversation.interestedUserId === interestedUserId
      ) ?? null
    );
  }

  async createConversation(input: CreateConversationInput) {
    const report = this.reports.find((item) => item.id === input.itemReportId) ?? null;
    assertReportAllowsMessaging(report);

    if (report.userId === input.interestedUserId) {
      throw badRequest('Cannot start a conversation on your own report', 'SELF_CONVERSATION');
    }

    const existing = this.conversations.find(
      (item) =>
        item.itemReportId === report.id && item.interestedUserId === input.interestedUserId
    );
    if (existing) {
      throw conflict('A conversation already exists for this report', 'CONVERSATION_EXISTS');
    }

    const now = new Date();
    const conversation: ConversationRecord = {
      id: randomUUID(),
      itemReportId: report.id,
      ownerId: report.userId,
      interestedUserId: input.interestedUserId,
      lastMessageAt: input.initialMessage ? now : null,
      createdAt: now,
      updatedAt: now,
    };
    this.conversations.push(conversation);

    if (input.initialMessage) {
      this.messages.push({
        id: randomUUID(),
        conversationId: conversation.id,
        senderId: input.interestedUserId,
        content: input.initialMessage,
        readAt: null,
        createdAt: now,
      });
    }

    return this.record(this.toMemoryConversationView(conversation, input.interestedUserId));
  }

  async listConversationMessages(conversationId: string) {
    return this.record(
      this.messages
        .filter((message) => message.conversationId === conversationId)
        .sort(compareMessagesAsc)
        .map((message) => this.toMemoryMessageView(message))
    );
  }

  async findMessageById(id: string) {
    return this.record(this.messages.find((message) => message.id === id) ?? null);
  }

  async createMessage(input: CreateMessageInput) {
    const conversation = this.conversations.find(
      (item) => item.id === input.conversationId
    );
    if (!conversation) {
      throw notFound('Conversation not found');
    }

    if (
      conversation.ownerId !== input.senderId &&
      conversation.interestedUserId !== input.senderId
    ) {
      throw forbidden('Only conversation participants can access this conversation');
    }

    const report = this.reports.find((item) => item.id === conversation.itemReportId) ?? null;
    assertReportAllowsMessaging(report);

    const now = new Date();
    const message: MessageRecord = {
      id: randomUUID(),
      conversationId: input.conversationId,
      senderId: input.senderId,
      content: input.content,
      readAt: null,
      createdAt: now,
    };
    this.messages.push(message);
    if (!conversation.lastMessageAt || now.getTime() > conversation.lastMessageAt.getTime()) {
      conversation.lastMessageAt = now;
    }
    conversation.updatedAt = now;

    return this.record(this.toMemoryMessageView(message));
  }

  async markMessageAsRead(id: string) {
    const message = this.messages.find((item) => item.id === id);
    if (!message) throw new Error('Message not found');
    if (!message.readAt) {
      message.readAt = new Date();
    }
    return this.record(this.toMemoryMessageView(message));
  }
}
