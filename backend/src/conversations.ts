import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthedRequest } from './auth.js';
import {
  asyncHandler,
  badRequest,
  forbidden,
  notFound,
  pathParam,
} from './errors.js';
import type { Store } from './store.js';
import type { ConversationRecord } from './types.js';

const createConversationSchema = z.object({
  itemReportId: z.string().uuid(),
  message: z.string().trim().min(1).max(2000).optional(),
});

const createMessageSchema = z.object({
  content: z.string().trim().min(1).max(2000),
});

function parsePositiveInt(value: unknown, fallback: number, max: number): number {
  const parsed = Number(value ?? fallback);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(1, Math.trunc(parsed)));
}

function paginateItems<T>(
  items: T[],
  query: Record<string, unknown>,
  defaultPageSize: number,
  maxPageSize: number
) {
  const page = parsePositiveInt(query.page, 1, 10_000);
  const pageSize = parsePositiveInt(query.pageSize, defaultPageSize, maxPageSize);
  const start = (page - 1) * pageSize;

  return {
    items: items.slice(start, start + pageSize),
    total: items.length,
    page,
    pageSize,
  };
}

async function requireParticipantConversation(
  store: Store,
  conversationId: string,
  userId: string
): Promise<ConversationRecord> {
  const conversation = await store.findConversationById(conversationId);
  if (!conversation) {
    throw notFound('Conversation not found');
  }
  if (conversation.ownerId !== userId && conversation.interestedUserId !== userId) {
    throw forbidden('Only conversation participants can access this conversation');
  }
  return conversation;
}

export function conversationsRouter(store: Store): Router {
  const router = Router();

  router.get(
    '/',
    requireAuth(store),
    asyncHandler(async (req, res) => {
      const auth = (req as AuthedRequest).auth;
      const itemReportId =
        typeof req.query.itemReportId === 'string' && req.query.itemReportId.trim()
          ? req.query.itemReportId.trim()
          : undefined;

      const conversations = await store.listUserConversations(auth.userId, { itemReportId });
      res.json(paginateItems(conversations, req.query, 20, 50));
    })
  );

  router.post(
    '/',
    requireAuth(store),
    asyncHandler(async (req, res) => {
      const data = createConversationSchema.parse(req.body);
      const auth = (req as AuthedRequest).auth;

      const conversation = await store.createConversation({
        itemReportId: data.itemReportId,
        interestedUserId: auth.userId,
        initialMessage: data.message,
      });

      res.status(201).json({ conversation });
    })
  );

  router.get(
    '/:id',
    requireAuth(store),
    asyncHandler(async (req, res) => {
      const auth = (req as AuthedRequest).auth;
      const conversationId = pathParam(req, 'id');
      await requireParticipantConversation(store, conversationId, auth.userId);

      const conversation = await store.findConversationViewById(conversationId, auth.userId);
      if (!conversation) {
        throw notFound('Conversation not found');
      }

      res.json({ conversation });
    })
  );

  router.get(
    '/:id/messages',
    requireAuth(store),
    asyncHandler(async (req, res) => {
      const auth = (req as AuthedRequest).auth;
      const conversation = await requireParticipantConversation(
        store,
        pathParam(req, 'id'),
        auth.userId
      );

      const messages = await store.listConversationMessages(conversation.id);
      res.json(paginateItems(messages, req.query, 50, 100));
    })
  );

  router.post(
    '/:id/messages',
    requireAuth(store),
    asyncHandler(async (req, res) => {
      const data = createMessageSchema.parse(req.body);
      const auth = (req as AuthedRequest).auth;

      const message = await store.createMessage({
        conversationId: pathParam(req, 'id'),
        senderId: auth.userId,
        content: data.content,
      });

      res.status(201).json({ message });
    })
  );

  router.patch(
    '/:id/messages/:messageId/read',
    requireAuth(store),
    asyncHandler(async (req, res) => {
      const auth = (req as AuthedRequest).auth;
      const conversation = await requireParticipantConversation(
        store,
        pathParam(req, 'id'),
        auth.userId
      );

      const existing = await store.findMessageById(pathParam(req, 'messageId'));
      if (!existing || existing.conversationId !== conversation.id) {
        throw notFound('Message not found');
      }

      if (existing.senderId === auth.userId) {
        throw badRequest('Cannot mark your own message as read', 'CANNOT_READ_OWN_MESSAGE');
      }

      const message = await store.markMessageAsRead(existing.id);
      res.json({ message });
    })
  );

  return router;
}
