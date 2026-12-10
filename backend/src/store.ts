import { randomUUID } from 'node:crypto';
import { prisma } from './prisma.js';
import type {
  AccountStatus,
  CategoryRecord,
  ModerationStatus,
  ReportFilters,
  ReportRecord,
  ResolutionStatus,
  UserRecord,
  UserReportFilters,
} from './types.js';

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

export interface Store {
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<UserRecord | null>;
  createUser(input: CreateUserInput): Promise<UserRecord>;
  updateUser(id: string, input: UpdateUserInput): Promise<UserRecord>;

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
}

export class PrismaStore implements Store {
  async findUserByEmail(email: string) {
    return (await prisma.user.findUnique({ where: { email } })) as unknown as
      | UserRecord
      | null;
  }

  async findUserById(id: string) {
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

    const reports = await prisma.itemReport.findMany({
      where: where as never,
      orderBy: { createdAt: 'desc' },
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

    const reports = await prisma.itemReport.findMany({
      where: where as never,
      orderBy: { createdAt: 'desc' },
    });
    return reports as unknown as ReportRecord[];
  }

  async findReportById(id: string) {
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
}

/** In-memory implementation used by the API tests: no database required. */
export class MemoryStore implements Store {
  readonly users: UserRecord[] = [];
  readonly categories: CategoryRecord[] = [];
  readonly reports: ReportRecord[] = [];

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
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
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
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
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
}
