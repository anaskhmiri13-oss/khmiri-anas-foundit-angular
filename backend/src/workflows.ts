import { Router } from 'express';
import { z } from 'zod';
import { requireAdmin, requireAuth, type AuthedRequest } from './auth.js';
import { asyncHandler, notFound, pathParam } from './errors.js';
import type { Store } from './store.js';

const claimSchema = z.object({
  type: z.enum(['OWNER_CLAIM', 'FINDER_SIGNAL']),
  message: z.string().trim().min(1).max(3000),
  proofDetails: z.string().trim().max(3000).optional(),
});
const flagSchema = z.object({
  reason: z.enum(['SPAM', 'INAPPROPRIATE', 'FRAUD', 'DUPLICATE', 'OTHER']),
  details: z.string().trim().max(2000).optional(),
});

export function workflowsRouter(store: Store): Router {
  const router = Router();

  router.post('/reports/:reportId/claims', requireAuth(store), asyncHandler(async (req, res) => {
    const data = claimSchema.parse(req.body);
    const auth = (req as AuthedRequest).auth;
    const claim = await store.createClaim({ itemReportId: pathParam(req, 'reportId'), claimantId: auth.userId, ...data });
    res.status(201).json({ claim });
  }));

  router.get('/claims/sent', requireAuth(store), asyncHandler(async (req, res) => {
    res.json({ items: await store.listClaims((req as AuthedRequest).auth.userId, 'sent') });
  }));
  router.get('/claims/received', requireAuth(store), asyncHandler(async (req, res) => {
    res.json({ items: await store.listClaims((req as AuthedRequest).auth.userId, 'received') });
  }));
  router.get('/claims/admin', requireAuth(store), requireAdmin, asyncHandler(async (_req, res) => {
    res.json({ items: await store.listClaims(null, 'all') });
  }));
  router.patch('/claims/:id/status', requireAuth(store), asyncHandler(async (req, res) => {
    const { status } = z.object({ status: z.enum(['ACCEPTED', 'REJECTED', 'CANCELLED']) }).parse(req.body);
    const auth = (req as AuthedRequest).auth;
    res.json({ claim: await store.changeClaimStatus(pathParam(req, 'id'), auth.userId, auth.role, status) });
  }));
  router.post('/claims/:id/confirm', requireAuth(store), asyncHandler(async (req, res) => {
    res.json({ claim: await store.confirmClaim(pathParam(req, 'id'), (req as AuthedRequest).auth.userId) });
  }));

  router.post('/reports/:reportId/flags', requireAuth(store), asyncHandler(async (req, res) => {
    const data = flagSchema.parse(req.body);
    const auth = (req as AuthedRequest).auth;
    const flag = await store.createContentFlag({ itemReportId: pathParam(req, 'reportId'), reporterId: auth.userId, ...data });
    res.status(201).json({ flag });
  }));
  router.get('/flags/admin', requireAuth(store), requireAdmin, asyncHandler(async (_req, res) => {
    res.json({ items: await store.listContentFlags() });
  }));
  router.patch('/flags/:id/status', requireAuth(store), requireAdmin, asyncHandler(async (req, res) => {
    const { status } = z.object({ status: z.enum(['UNDER_REVIEW', 'ACTION_TAKEN', 'DISMISSED']) }).parse(req.body);
    res.json({ flag: await store.updateContentFlagStatus(pathParam(req, 'id'), status) });
  }));

  return router;
}
