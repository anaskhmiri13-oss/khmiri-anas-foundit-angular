import { describe, expect, it } from 'vitest';
import type { Express } from 'express';
import request from 'supertest';
import SwaggerParser from '@apidevtools/swagger-parser';
import { login, makeCategory, makeReport, makeUser, newApp } from './helpers.js';

type Operation = {
  operationId?: string;
  responses?: Record<string, unknown>;
  security?: unknown;
  'x-required-role'?: string;
};

type ApiDocument = {
  openapi: string;
  info: unknown;
  servers?: Array<{ url: string }>;
  paths: Record<string, Record<string, Operation | unknown>>;
  components: {
    securitySchemes: Record<string, { type: string; scheme: string; bearerFormat: string }>;
    responses: Record<
      string,
      {
        content?: Record<
          string,
          { examples?: Record<string, { value: { error?: { code?: string } } }> }
        >;
      }
    >;
    schemas: Record<
      string,
      { required?: string[]; properties?: Record<string, unknown> }
    >;
  };
};

const HTTP_VERBS = new Set(['get', 'post', 'put', 'patch', 'delete', 'options', 'head', 'trace']);

const EXPECTED_OPERATIONS = [
  'GET /api/health',
  'POST /api/auth/register',
  'POST /api/auth/login',
  'POST /api/auth/logout',
  'GET /api/auth/me',
  'PATCH /api/auth/me',
  'GET /api/auth/users',
  'PATCH /api/auth/users/{id}/status',
  'GET /api/auth/admin/summary',
  'GET /api/categories',
  'GET /api/categories/admin',
  'POST /api/categories',
  'PATCH /api/categories/{id}',
  'DELETE /api/categories/{id}',
  'GET /api/reports',
  'POST /api/reports',
  'GET /api/reports/mine',
  'GET /api/reports/admin/queue',
  'GET /api/reports/mine/{id}',
  'GET /api/reports/{id}',
  'PATCH /api/reports/{id}',
  'DELETE /api/reports/{id}',
  'PATCH /api/reports/{id}/moderation',
  'PATCH /api/reports/{id}/resolve',
  'POST /api/reports/{reportId}/claims',
  'POST /api/reports/{reportId}/flags',
  'GET /api/claims/sent',
  'GET /api/claims/received',
  'GET /api/claims/admin',
  'PATCH /api/claims/{id}/status',
  'POST /api/claims/{id}/confirm',
  'GET /api/flags/admin',
  'PATCH /api/flags/{id}/status',
  'GET /api/conversations',
  'POST /api/conversations',
  'GET /api/conversations/{id}',
  'GET /api/conversations/{id}/messages',
  'POST /api/conversations/{id}/messages',
  'PATCH /api/conversations/{id}/messages/{messageId}/read',
];

function operationsOf(document: ApiDocument) {
  return Object.entries(document.paths).flatMap(([path, methods]) =>
    Object.entries(methods)
      .filter(([method]) => HTTP_VERBS.has(method))
      .map(([method, operation]) => ({
        operation: operation as Operation,
        label: `${method.toUpperCase()} ${path}`,
      }))
  );
}

function statusesOf(document: ApiDocument, path: string, method: string) {
  const operation = document.paths[path]?.[method.toLowerCase()] as Operation | undefined;
  return Object.keys(operation?.responses ?? {});
}

async function call(app: Express, method: string, path: string, payload?: unknown) {
  const agent = request(app);
  const builder =
    method === 'GET'
      ? agent.get(path)
      : method === 'POST'
        ? agent.post(path)
        : method === 'PATCH'
          ? agent.patch(path)
          : agent.delete(path);
  return payload === undefined ? builder : builder.send(payload);
}

async function fetchDocument(app: Express): Promise<ApiDocument> {
  const response = await request(app).get('/api-docs.json').expect(200);
  return response.body as ApiDocument;
}

describe('OpenAPI document', () => {
  it('is a valid OpenAPI 3 document', async () => {
    const { app } = newApp();
    const document = await fetchDocument(app);

    await expect(
      SwaggerParser.validate(structuredClone(document) as never)
    ).resolves.toMatchObject({ openapi: '3.0.3' });
    expect(document.info).toBeDefined();
    expect(document.components.securitySchemes.bearerAuth).toMatchObject({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
    });
  });

  it('uses the current origin for Try it out through a reverse proxy', async () => {
    const { app } = newApp();
    const document = await fetchDocument(app);

    expect(document.servers?.map(({ url }) => url)).toEqual(['/']);
  });

  it('shows response examples that match their HTTP error status', async () => {
    const { app } = newApp();
    const document = await fetchDocument(app);
    const examples = (name: string) =>
      document.components.responses[name].content?.['application/json'].examples;

    expect(examples('BadRequest')?.validation.value.error?.code).toBe('VALIDATION_ERROR');
    expect(examples('Conflict')?.emailTaken.value.error?.code).toBe('EMAIL_TAKEN');
    expect(examples('Conflict')?.categoryTaken.value.error?.code).toBe('CATEGORY_TAKEN');
    expect(examples('InternalServerError')?.internalError.value.error?.code).toBe('INTERNAL_ERROR');
  });

  it('exposes deletedAt as a required nullable date on ConversationReportSummary', async () => {
    const { app } = newApp();
    const document = await fetchDocument(app);

    const schema = document.components.schemas.ConversationReportSummary;
    expect(schema.required).toContain('deletedAt');
    expect(schema.properties?.deletedAt).toEqual({
      type: 'string',
      format: 'date-time',
      nullable: true,
    });
  });

  it('uses numeric HTTP status codes and unique operation ids', async () => {
    const { app } = newApp();
    const document = await fetchDocument(app);
    const operations = operationsOf(document);
    const operationIds = new Set<string>();

    expect(operations).toHaveLength(EXPECTED_OPERATIONS.length);

    for (const { operation, label } of operations) {
      expect(operation.operationId, `${label} has no operationId`).toBeTruthy();
      expect(operationIds.has(operation.operationId as string), `${label} reuses an operationId`).toBe(false);
      operationIds.add(operation.operationId as string);

      const statuses = Object.keys(operation.responses ?? {});
      expect(statuses.length, `${label} documents no response`).toBeGreaterThan(0);
      for (const status of statuses) {
        expect(status, `${label} uses "${status}" instead of a numeric status`).toMatch(/^[1-5]\d{2}$|^default$/);
      }
    }
  });

  it('documents exactly the routes mounted by the application', async () => {
    const { app } = newApp();
    const document = await fetchDocument(app);

    expect(new Set(operationsOf(document).map(({ label }) => label))).toEqual(
      new Set(EXPECTED_OPERATIONS)
    );
  });

  it('matches the status codes returned by the running handlers', async () => {
    const { app } = newApp();
    const document = await fetchDocument(app);

    // Every probe is unauthenticated, which is enough to reach the documented
    // validation, authentication or lookup branch of each operation.
    const probes: Array<{
      path: string;
      method: string;
      requestPath: string;
      status: number;
      payload?: unknown;
    }> = [
      { method: 'GET', path: '/api/health', requestPath: '/api/health', status: 200 },
      { method: 'POST', path: '/api/auth/register', requestPath: '/api/auth/register', status: 400, payload: {} },
      { method: 'POST', path: '/api/auth/login', requestPath: '/api/auth/login', status: 400, payload: {} },
      { method: 'POST', path: '/api/auth/logout', requestPath: '/api/auth/logout', status: 401 },
      { method: 'GET', path: '/api/auth/me', requestPath: '/api/auth/me', status: 401 },
      { method: 'PATCH', path: '/api/auth/me', requestPath: '/api/auth/me', status: 401, payload: {} },
      { method: 'GET', path: '/api/auth/users', requestPath: '/api/auth/users', status: 401 },
      { method: 'PATCH', path: '/api/auth/users/{id}/status', requestPath: '/api/auth/users/u1/status', status: 401, payload: { accountStatus: 'SUSPENDED' } },
      { method: 'GET', path: '/api/auth/admin/summary', requestPath: '/api/auth/admin/summary', status: 401 },
      { method: 'GET', path: '/api/categories', requestPath: '/api/categories', status: 200 },
      { method: 'GET', path: '/api/categories/admin', requestPath: '/api/categories/admin', status: 401 },
      { method: 'POST', path: '/api/categories', requestPath: '/api/categories', status: 401, payload: { name: 'Livres' } },
      { method: 'PATCH', path: '/api/categories/{id}', requestPath: '/api/categories/unknown', status: 401, payload: { name: 'Livres' } },
      { method: 'DELETE', path: '/api/categories/{id}', requestPath: '/api/categories/unknown', status: 401 },
      { method: 'GET', path: '/api/reports', requestPath: '/api/reports', status: 200 },
      { method: 'POST', path: '/api/reports', requestPath: '/api/reports', status: 401, payload: {} },
      { method: 'GET', path: '/api/reports/mine', requestPath: '/api/reports/mine', status: 401 },
      { method: 'GET', path: '/api/reports/admin/queue', requestPath: '/api/reports/admin/queue', status: 401 },
      { method: 'GET', path: '/api/reports/mine/{id}', requestPath: '/api/reports/mine/unknown', status: 401 },
      { method: 'GET', path: '/api/reports/{id}', requestPath: '/api/reports/unknown', status: 404 },
      { method: 'PATCH', path: '/api/reports/{id}', requestPath: '/api/reports/unknown', status: 401, payload: {} },
      { method: 'DELETE', path: '/api/reports/{id}', requestPath: '/api/reports/unknown', status: 401 },
      { method: 'PATCH', path: '/api/reports/{id}/moderation', requestPath: '/api/reports/unknown/moderation', status: 401, payload: { moderationStatus: 'APPROVED' } },
      { method: 'PATCH', path: '/api/reports/{id}/resolve', requestPath: '/api/reports/unknown/resolve', status: 401 },
      { method: 'POST', path: '/api/reports/{reportId}/claims', requestPath: '/api/reports/unknown/claims', status: 401, payload: {} },
      { method: 'POST', path: '/api/reports/{reportId}/flags', requestPath: '/api/reports/unknown/flags', status: 401, payload: {} },
      { method: 'GET', path: '/api/claims/sent', requestPath: '/api/claims/sent', status: 401 },
      { method: 'GET', path: '/api/claims/received', requestPath: '/api/claims/received', status: 401 },
      { method: 'GET', path: '/api/claims/admin', requestPath: '/api/claims/admin', status: 401 },
      { method: 'PATCH', path: '/api/claims/{id}/status', requestPath: '/api/claims/unknown/status', status: 401, payload: { status: 'ACCEPTED' } },
      { method: 'POST', path: '/api/claims/{id}/confirm', requestPath: '/api/claims/unknown/confirm', status: 401 },
      { method: 'GET', path: '/api/flags/admin', requestPath: '/api/flags/admin', status: 401 },
      { method: 'PATCH', path: '/api/flags/{id}/status', requestPath: '/api/flags/unknown/status', status: 401, payload: { status: 'DISMISSED' } },
      { method: 'GET', path: '/api/conversations', requestPath: '/api/conversations', status: 401 },
      { method: 'POST', path: '/api/conversations', requestPath: '/api/conversations', status: 401, payload: {} },
      { method: 'GET', path: '/api/conversations/{id}', requestPath: '/api/conversations/unknown', status: 401 },
      { method: 'GET', path: '/api/conversations/{id}/messages', requestPath: '/api/conversations/unknown/messages', status: 401 },
      { method: 'POST', path: '/api/conversations/{id}/messages', requestPath: '/api/conversations/unknown/messages', status: 401, payload: {} },
      { method: 'PATCH', path: '/api/conversations/{id}/messages/{messageId}/read', requestPath: '/api/conversations/unknown/messages/unknown/read', status: 401 },
    ];

    expect(new Set(probes.map((probe) => `${probe.method} ${probe.path}`))).toEqual(new Set(EXPECTED_OPERATIONS));

    for (const probe of probes) {
      const response = await call(app, probe.method, probe.requestPath, probe.payload);
      expect(response.status, `${probe.method} ${probe.requestPath}`).toBe(probe.status);
      expect(
        statusesOf(document, probe.path, probe.method),
        `${probe.method} ${probe.path} does not document ${response.status}`
      ).toContain(String(response.status));
    }
  });

  it('marks admin-only operations with bearer security and the ADMIN role', async () => {
    const { app } = newApp();
    const document = await fetchDocument(app);

    const adminOperations = [
      ['/api/categories/admin', 'get'],
      ['/api/categories', 'post'],
      ['/api/categories/{id}', 'patch'],
      ['/api/categories/{id}', 'delete'],
      ['/api/reports/{id}/moderation', 'patch'],
      ['/api/auth/users', 'get'],
      ['/api/auth/users/{id}/status', 'patch'],
      ['/api/auth/admin/summary', 'get'],
      ['/api/reports/admin/queue', 'get'],
      ['/api/claims/admin', 'get'],
      ['/api/flags/admin', 'get'],
      ['/api/flags/{id}/status', 'patch'],
    ] as const;

    for (const [path, method] of adminOperations) {
      expect(document.paths[path]?.[method], `${method} ${path}`).toMatchObject({
        security: [{ bearerAuth: [] }],
        'x-required-role': 'ADMIN',
      });
      expect(statusesOf(document, path, method)).toEqual(expect.arrayContaining(['401', '403']));
    }
  });
});

describe('admin category errors', () => {
  it('returns the documented status codes and error codes', async () => {
    const { app, store } = newApp();
    const category = await makeCategory(store);
    const member = await makeUser(store);
    await makeUser(store, { email: 'admin@example.com', role: 'ADMIN' });
    const memberToken = await login(app);
    const adminToken = await login(app, 'admin@example.com');

    const anonymous = await request(app).get('/api/categories/admin');
    expect(anonymous.status).toBe(401);
    expect(anonymous.body.error.code).toBe('UNAUTHORIZED');

    const forbidden = await request(app)
      .get('/api/categories/admin')
      .set('Authorization', `Bearer ${memberToken}`);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');

    const invalid = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'x' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
    expect(invalid.body.error.issues).toEqual(
      expect.arrayContaining([expect.objectContaining({ path: 'name' })])
    );

    const duplicate = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: category.name.toLowerCase() });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('CATEGORY_TAKEN');

    const missing = await request(app)
      .patch('/api/categories/missing-id')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Autre nom' });
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');

    const updated = await request(app)
      .patch(`/api/categories/${category.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ description: 'Objets du quotidien', isActive: false });
    expect(updated.status).toBe(200);
    expect(updated.body.category).toMatchObject({ description: 'Objets du quotidien', isActive: false });

    await makeReport(store, category.id, member.id);
    const inUse = await request(app)
      .delete(`/api/categories/${category.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(inUse.status).toBe(400);
    expect(inUse.body.error.code).toBe('CATEGORY_IN_USE');

    const deletable = await store.createCategory({ name: 'Livres' });
    const deleted = await request(app)
      .delete(`/api/categories/${deletable.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleted.status).toBe(204);
    expect(deleted.text).toBe('');
  });
});

describe('Swagger UI', () => {
  it('serves Swagger UI and leaves existing API routes available', async () => {
    const { app } = newApp();
    const ui = await request(app).get('/api-docs').redirects(1).expect(200);
    expect(ui.text).toContain('Swagger UI');
    await request(app).get('/api-docs/swagger-ui.css').expect(200);
    await request(app).get('/api-docs/swagger-ui-bundle.js').expect(200);
    await request(app).get('/api/health').expect(200, { status: 'ok', service: 'foundit-api' });
    await request(app).get('/api/categories').expect(200, { items: [] });
  });
});
