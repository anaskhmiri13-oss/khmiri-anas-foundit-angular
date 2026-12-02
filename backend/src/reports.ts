import { Router } from 'express';
import { z } from 'zod';
import { requireAdmin, requireAuth, type AuthedRequest } from './auth.js';
import { asyncHandler, badRequest, forbidden, notFound, pathParam } from './errors.js';
import type { Store } from './store.js';
import type { ItemType, ReportRecord, ReportFilters } from './types.js';

const createSchema = z.object({
  title: z.string().trim().min(5).max(160),
  description: z.string().trim().min(10),
  type: z.enum(['LOST', 'FOUND']),
  categoryId: z.string().uuid(),
  country: z.string().trim().min(2).max(100),
  city: z.string().trim().min(2).max(100),
  locationDetails: z.string().trim().max(500).optional(),
  itemDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD'),
  imageUrl: z.string().url().optional(),
});

const updateSchema = createSchema.partial();

const moderationSchema = z.object({
  moderationStatus: z.enum(['PENDING', 'APPROVED', 'REJECTED']),
});

const MAIN_FIELDS = [
  'title',
  'description',
  'type',
  'country',
  'city',
  'locationDetails',
  'itemDate',
  'imageUrl',
  'categoryId',
] as const;

function parseItemDate(value: string): Date {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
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

export function reportsRouter(store: Store): Router {
  const router = Router();

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const filters: ReportFilters = {
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        type:
          req.query.type === 'LOST' || req.query.type === 'FOUND'
            ? (req.query.type as ItemType)
            : undefined,
        categoryId:
          typeof req.query.categoryId === 'string' ? req.query.categoryId : undefined,
        country:
          typeof req.query.country === 'string' ? req.query.country : undefined,
        city: typeof req.query.city === 'string' ? req.query.city : undefined,
      };

      const page = parsePositiveInt(req.query.page, 1, 10_000);
      const pageSize = parsePositiveInt(req.query.pageSize, 20, 50);
      const reports = await store.listReports(filters);
      const start = (page - 1) * pageSize;

      res.json({
        items: reports.slice(start, start + pageSize).map(publicReport),
        total: reports.length,
        page,
        pageSize,
      });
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
        // RG09: every new report starts pending; RG10: only approved reports are public.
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

      // RG11: editing main information of an approved report sends it back to moderation.
      const changesMainField = MAIN_FIELDS.some(
        (field) => data[field] !== undefined
      );
      if (changesMainField && report.moderationStatus === 'APPROVED') {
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
