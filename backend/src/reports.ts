import { Router } from 'express';
import { z } from 'zod';
import { requireAdmin, requireAuth, type AuthedRequest } from './auth.js';
import { asyncHandler, badRequest, forbidden, notFound, pathParam } from './errors.js';
import type { Store } from './store.js';
import type {
  ItemType,
  ModerationStatus,
  ReportFilters,
  ReportRecord,
  ResolutionStatus,
  UserReportFilters,
} from './types.js';

const MAX_IMAGE_BYTES = 512 * 1024;
const imageValueSchema = z.string().max(700_000).refine((value) => {
  if (!value.startsWith('data:')) {
    try {
      const url = new URL(value);
      return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
      return false;
    }
  }
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) return false;
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.toString('base64') !== match[2]) return false;
  if (bytes.length > MAX_IMAGE_BYTES) return false;
  if (match[1] === 'jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (match[1] === 'png') return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
}, 'Expected an HTTP(S) image URL or a JPEG, PNG, or WebP image (max 512 KB)');

const createSchema = z.object({
  title: z.string().trim().min(5).max(160),
  description: z.string().trim().min(10),
  type: z.enum(['LOST', 'FOUND']),
  categoryId: z.string().uuid(),
  country: z.string().trim().min(2).max(100),
  city: z.string().trim().min(2).max(100),
  locationDetails: z.string().trim().max(500).optional(),
  itemDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD'),
  imageUrl: imageValueSchema.optional(),
});

const updateSchema = createSchema.partial();

const moderationSchema = z.object({
  moderationStatus: z.enum(['PENDING', 'APPROVED', 'REJECTED']),
});

function parseItemDate(value: string): Date {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw badRequest('itemDate is not a valid date');
  }
  if (date.getTime() > Date.now()) {
    throw badRequest('itemDate cannot be in the future');
  }
  return date;
}

function publicReport(report: ReportRecord) {
  const { userId: _userId, ...rest } = report;
  return rest;
}

function parsePositiveInt(value: unknown, fallback: number, max: number): number {
  const parsed = Number(value ?? fallback);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(1, Math.trunc(parsed)));
}

function isOwnerOrAdmin(report: ReportRecord, auth: { userId: string; role: string }) {
  return report.userId === auth.userId || auth.role === 'ADMIN';
}

function parseReportFilters(query: Record<string, unknown>): ReportFilters {
  const dateValue = (value: unknown, name: string) => {
    if (typeof value !== 'string' || !value) return undefined;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw badRequest(`${name} must use YYYY-MM-DD`);
    const date = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw badRequest(`${name} is not a valid date`);
    if (name === 'dateTo') date.setUTCHours(23, 59, 59, 999);
    return date;
  };
  const dateFrom = dateValue(query.dateFrom, 'dateFrom');
  const dateTo = dateValue(query.dateTo, 'dateTo');
  if (dateFrom && dateTo && dateFrom > dateTo) throw badRequest('dateFrom must be on or before dateTo');
  return {
    q: typeof query.q === 'string' ? query.q : undefined,
    type:
      query.type === 'LOST' || query.type === 'FOUND'
        ? (query.type as ItemType)
        : undefined,
    categoryId: typeof query.categoryId === 'string' ? query.categoryId : undefined,
    country: typeof query.country === 'string' ? query.country : undefined,
    city: typeof query.city === 'string' ? query.city : undefined,
    dateFrom,
    dateTo,
    sortBy: query.sortBy === 'itemDate' ? 'itemDate' : 'createdAt',
    sortOrder: query.sortOrder === 'asc' ? 'asc' : 'desc',
  };
}

function parseEnumParam<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  return typeof value === 'string' && allowed.includes(value as T) ? (value as T) : undefined;
}

function paginateReports(reports: ReportRecord[], query: Record<string, unknown>) {
  const page = parsePositiveInt(query.page, 1, 10_000);
  const pageSize = parsePositiveInt(query.pageSize, 20, 50);
  const start = (page - 1) * pageSize;

  return {
    items: reports.slice(start, start + pageSize).map(publicReport),
    total: reports.length,
    page,
    pageSize,
  };
}

export function reportsRouter(store: Store): Router {
  const router = Router();

  router.get('/admin/queue', requireAuth(store), requireAdmin, asyncHandler(async (req, res) => {
    const status = parseEnumParam<ModerationStatus>(req.query.status, ['PENDING', 'APPROVED', 'REJECTED']);
    res.json({ items: (await store.listModerationReports(status)).map(publicReport) });
  }));

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const filters = parseReportFilters(req.query);
      const reports = await store.listReports(filters);
      res.json(paginateReports(reports, req.query));
    })
  );

  router.get(
    '/mine',
    requireAuth(store),
    asyncHandler(async (req, res) => {
      const auth = (req as AuthedRequest).auth;
      const filters: UserReportFilters = {
        ...parseReportFilters(req.query),
        moderationStatus: parseEnumParam<ModerationStatus>(req.query.moderationStatus, [
          'PENDING',
          'APPROVED',
          'REJECTED',
        ]),
        resolutionStatus: parseEnumParam<ResolutionStatus>(req.query.resolutionStatus, [
          'OPEN',
          'IN_PROGRESS',
          'RESOLVED',
        ]),
      };

      const reports = await store.listUserReports(auth.userId, filters);
      res.json(paginateReports(reports, req.query));
    })
  );

  router.get(
    '/mine/:id',
    requireAuth(store),
    asyncHandler(async (req, res) => {
      const auth = (req as AuthedRequest).auth;
      const report = await store.findReportById(pathParam(req, 'id'));
      if (!report || report.deletedAt) throw notFound('Report not found');
      if (!isOwnerOrAdmin(report, auth)) throw forbidden();

      res.json({ report: { ...publicReport(report), ownerId: report.userId } });
    })
  );

  router.post(
    '/',
    requireAuth(store),
    asyncHandler(async (req, res) => {
      const data = createSchema.parse(req.body);
      const category = await store.findCategoryById(data.categoryId);
      if (!category || !category.isActive) {
        throw badRequest('Category is not available', 'CATEGORY_UNAVAILABLE');
      }

      const auth = (req as AuthedRequest).auth;
      const itemDate = parseItemDate(data.itemDate);
      const report = await store.createReport({
        title: data.title,
        description: data.description,
        type: data.type,
        country: data.country,
        city: data.city,
        locationDetails: data.locationDetails ?? null,
        itemDate,
        imageUrl: data.imageUrl ?? null,
        userId: auth.userId,
        categoryId: data.categoryId,
        // New reports remain private until an administrator approves them.
        moderationStatus: 'PENDING',
        resolutionStatus: 'OPEN',
      });

      res.status(201).json({ report: publicReport(report) });
    })
  );

  router.patch(
    '/:id/moderation',
    requireAuth(store),
    requireAdmin,
    asyncHandler(async (req, res) => {
      const { moderationStatus } = moderationSchema.parse(req.body);
      const report = await store.findReportById(pathParam(req, 'id'));
      if (!report) throw notFound('Report not found');

      res.json({
        report: publicReport(
          await store.updateReport(report.id, { moderationStatus })
        ),
      });
    })
  );

  router.patch(
    '/:id/resolve',
    requireAuth(store),
    asyncHandler(async (req, res) => {
      const auth = (req as AuthedRequest).auth;
      const report = await store.findReportById(pathParam(req, 'id'));
      if (!report || report.deletedAt) throw notFound('Report not found');
      if (!isOwnerOrAdmin(report, auth)) throw forbidden();
      if (report.moderationStatus !== 'APPROVED') {
        throw badRequest(
          'Only approved reports can be marked as resolved',
          'REPORT_NOT_APPROVED'
        );
      }

      const updated =
        report.resolutionStatus === 'RESOLVED'
          ? report
          : await store.updateReport(report.id, { resolutionStatus: 'RESOLVED' });

      res.json({ report: publicReport(updated) });
    })
  );

  router.get(
    '/:id',
    asyncHandler(async (req, res) => {
      const report = await store.findReportById(pathParam(req, 'id'));
      if (
        !report ||
        report.moderationStatus !== 'APPROVED' ||
        report.resolutionStatus === 'RESOLVED' ||
        report.deletedAt
      ) {
        throw notFound('Report not found');
      }
      res.json({ report: { ...publicReport(report), ownerId: report.userId } });
    })
  );

  router.patch(
    '/:id',
    requireAuth(store),
    asyncHandler(async (req, res) => {
      const data = updateSchema.parse(req.body);
      const auth = (req as AuthedRequest).auth;
      const report = await store.findReportById(pathParam(req, 'id'));
      if (!report || report.deletedAt) throw notFound('Report not found');
      if (!isOwnerOrAdmin(report, auth)) throw forbidden();

      if (data.categoryId) {
        const category = await store.findCategoryById(data.categoryId);
        if (!category || !category.isActive) {
          throw badRequest('Category is not available', 'CATEGORY_UNAVAILABLE');
        }
      }

      const changes: Parameters<Store['updateReport']>[1] = {
        ...data,
        itemDate: data.itemDate ? parseItemDate(data.itemDate) : undefined,
      };

      const substantiveChange = ['title', 'description', 'type', 'country', 'city', 'locationDetails', 'itemDate', 'imageUrl', 'categoryId']
        .some((key) => key in data);
      if (substantiveChange && report.moderationStatus === 'APPROVED' && auth.role !== 'ADMIN') {
        changes.moderationStatus = 'PENDING';
      }

      res.json({ report: publicReport(await store.updateReport(report.id, changes)) });
    })
  );

  router.delete(
    '/:id',
    requireAuth(store),
    asyncHandler(async (req, res) => {
      const auth = (req as AuthedRequest).auth;
      const report = await store.findReportById(pathParam(req, 'id'));
      if (!report || report.deletedAt) throw notFound('Report not found');
      if (!isOwnerOrAdmin(report, auth)) throw forbidden();

      // RG13: logical delete keeps the history but removes public visibility.
      await store.softDeleteReport(report.id);
      res.status(204).end();
    })
  );

  return router;
}
