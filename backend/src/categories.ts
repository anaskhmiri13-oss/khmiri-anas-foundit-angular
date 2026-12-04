import { Router } from 'express';
import { z } from 'zod';
import { requireAdmin, requireAuth } from './auth.js';
import { asyncHandler, badRequest, conflict, notFound, pathParam } from './errors.js';
import type { Store } from './store.js';

const createSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).optional(),
});

const updateSchema = createSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export function categoriesRouter(store: Store): Router {
  const router = Router();

  router.get(
    '/',
    asyncHandler(async (_req, res) => {
      // Public endpoint: only categories available for new reports.
      res.json({ items: await store.listCategories(false) });
    })
  );

  router.get(
    '/admin',
    requireAuth(store),
    requireAdmin,
    asyncHandler(async (_req, res) => {
      res.json({ items: await store.listCategories(true) });
    })
  );

  router.post(
    '/',
    requireAuth(store),
    requireAdmin,
    asyncHandler(async (req, res) => {
      const data = createSchema.parse(req.body);
      const exists = (await store.listCategories(true)).some(
        (category) => category.name.toLowerCase() === data.name.toLowerCase()
      );
      if (exists) throw conflict('Category name already exists', 'CATEGORY_TAKEN');

      res.status(201).json({ category: await store.createCategory(data) });
    })
  );

  router.patch(
    '/:id',
    requireAuth(store),
    requireAdmin,
    asyncHandler(async (req, res) => {
      const data = updateSchema.parse(req.body);
      if (!(await store.findCategoryById(pathParam(req, 'id')))) {
        throw notFound('Category not found');
      }
      res.json({ category: await store.updateCategory(pathParam(req, 'id'), data) });
    })
  );

  router.delete(
    '/:id',
    requireAuth(store),
    requireAdmin,
    asyncHandler(async (req, res) => {
      if (!(await store.findCategoryById(pathParam(req, 'id')))) {
        throw notFound('Category not found');
      }
      if (await store.hasReportsForCategory(pathParam(req, 'id'))) {
        throw badRequest('Category is still used by reports', 'CATEGORY_IN_USE');
      }
      await store.deleteCategory(pathParam(req, 'id'));
      res.status(204).end();
    })
  );

  return router;
}
