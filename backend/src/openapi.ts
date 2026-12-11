type Schema = Record<string, unknown>;

type ErrorName =
  | 'BadRequest'
  | 'Unauthorized'
  | 'Forbidden'
  | 'NotFound'
  | 'Conflict'
  | 'InternalServerError';

/** OpenAPI requires numeric HTTP status codes as `responses` keys. */
const ERROR_STATUS: Record<ErrorName, string> = {
  BadRequest: '400',
  Unauthorized: '401',
  Forbidden: '403',
  NotFound: '404',
  Conflict: '409',
  InternalServerError: '500',
};

const json = (schema: Schema) => ({
  'application/json': { schema },
});
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const response = (description: string, schema?: Schema) => ({
  description,
  ...(schema ? { content: json(schema) } : {}),
});
const errorResponse = (
  description: string,
  examples: Record<string, { summary: string; value: Schema }>
) => ({
  description,
  content: {
    'application/json': {
      schema: ref('ErrorResponse'),
      examples,
    },
  },
});
const errors = (...names: ErrorName[]) =>
  Object.fromEntries(
    names.map((name) => [
      ERROR_STATUS[name],
      { $ref: `#/components/responses/${name}` },
    ])
  );
const body = (schemaName: string) => ({
  required: true,
  content: json(ref(schemaName)),
});
const bearer = [{ bearerAuth: [] as string[] }];
const item = (schemaName: string) => ({ type: 'array' as const, items: ref(schemaName) });
const idParameter = (resource: string) => [
  {
    name: 'id',
    in: 'path',
    required: true,
    description: `${resource} identifier. The route does not apply a UUID validator, so any non-empty string is accepted at the routing layer.`,
    schema: { type: 'string' },
  },
];

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'FoundIt AI API',
    version: '1.0.0',
    description:
      'Documentation of the Express API routes currently implemented. Protected routes use a JWT returned by POST /api/auth/login. Request bodies are validated with Zod; failures return 400 with code VALIDATION_ERROR and an issues array.',
  },
  servers: [
    {
      url: '/',
      description: 'Same-origin API; requests pass through the current host or reverse proxy.',
    },
  ],
  tags: [
    { name: 'Health', description: 'Availability probe.' },
    { name: 'Authentication', description: 'Account creation, login, profile updates and stateless JWT usage.' },
    { name: 'Categories', description: 'Public category list and admin-only category management.' },
    { name: 'Reports', description: 'Public lost/found reports, owner management and admin moderation.' },
    { name: 'Conversations', description: 'Private messaging between a report owner and an interested member.' },
    { name: 'Claims', description: 'Restitution requests between members and their administration.' },
    { name: 'Moderation', description: 'Content reports and administrator review tools.' },
  ],
  paths: {
    '/api/health': {
      get: {
        tags: ['Health'],
        operationId: 'getHealth',
        summary: 'Check API availability',
        description: 'Returns the API health marker. This endpoint does not check PostgreSQL connectivity.',
        responses: {
          '200': response('API is responding.', {
            type: 'object', required: ['status', 'service'], properties: {
              status: { type: 'string', enum: ['ok'] },
              service: { type: 'string', enum: ['foundit-api'] },
            },
          }),
          ...errors('InternalServerError'),
        },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Authentication'],
        operationId: 'registerUser',
        summary: 'Register a member account',
        description: 'Creates a MEMBER account with ACTIVE status. Email is trimmed and lowercased; the password is hashed and never returned.',
        requestBody: body('RegisterInput'),
        responses: {
          '201': response('Account created.', ref('UserEnvelope')),
          ...errors('BadRequest', 'Conflict', 'InternalServerError'),
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Authentication'],
        operationId: 'loginUser',
        summary: 'Log in',
        description: 'Checks credentials and returns a JWT and public user profile.',
        requestBody: body('LoginInput'),
        responses: {
          '200': response('Authentication succeeded.', ref('LoginResponse')),
          ...errors('BadRequest', 'Unauthorized', 'Forbidden', 'InternalServerError'),
        },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Authentication'],
        operationId: 'logoutUser',
        summary: 'Log out the current client',
        description: 'JWT is stateless and is not revoked by the API. The client must discard its token.',
        security: bearer,
        responses: {
          '200': response('Logout acknowledgement.', ref('MessageResponse')),
          ...errors('Unauthorized', 'Forbidden', 'InternalServerError'),
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Authentication'],
        operationId: 'getCurrentUser',
        summary: 'Get the authenticated user profile',
        description: 'Reloads the user from the store on every call; a valid token for a deleted user yields 404.',
        security: bearer,
        responses: {
          '200': response('Current public user profile.', ref('UserEnvelope')),
          ...errors('Unauthorized', 'Forbidden', 'NotFound', 'InternalServerError'),
        },
      },
      patch: {
        tags: ['Authentication'], operationId: 'updateProfile', summary: 'Update the current profile', security: bearer,
        requestBody: body('ProfileUpdateInput'), responses: { '200': response('Profile updated.', ref('UserEnvelope')), ...errors('BadRequest', 'Unauthorized', 'Forbidden', 'InternalServerError') },
      },
    },
    '/api/auth/users': {
      get: { tags: ['Authentication'], operationId: 'listUsers', summary: 'List users for administrators', security: bearer, 'x-required-role': 'ADMIN', responses: { '200': response('Users.', ref('UserListResponse')), ...errors('Unauthorized', 'Forbidden', 'InternalServerError') } },
    },
    '/api/auth/users/{id}/status': {
      parameters: idParameter('User'),
      patch: { tags: ['Authentication'], operationId: 'updateUserStatus', summary: 'Suspend or reactivate a user', security: bearer, 'x-required-role': 'ADMIN', requestBody: body('UserStatusInput'), responses: { '200': response('User status updated.', ref('UserEnvelope')), ...errors('BadRequest', 'Unauthorized', 'Forbidden', 'NotFound', 'InternalServerError') } },
    },
    '/api/auth/admin/summary': {
      get: { tags: ['Authentication'], operationId: 'getAdminSummary', summary: 'Get administrator dashboard counts', security: bearer, 'x-required-role': 'ADMIN', responses: { '200': response('Dashboard summary.', ref('AdminSummaryEnvelope')), ...errors('Unauthorized', 'Forbidden', 'InternalServerError') } },
    },
    '/api/categories': {
      get: {
        tags: ['Categories'],
        operationId: 'listCategories',
        summary: 'List active categories',
        description: 'Public. Returns only active categories, sorted by name.',
        responses: {
          '200': response('Active categories.', {
            type: 'object', required: ['items'], properties: { items: item('Category') },
          }),
          ...errors('InternalServerError'),
        },
      },
      post: {
        tags: ['Categories'],
        operationId: 'createCategory',
        summary: 'Create a category',
        description: 'Requires an authenticated ADMIN account. New categories are active. Names are compared case-insensitively before insertion.',
        security: bearer,
        'x-required-role': 'ADMIN',
        requestBody: body('CategoryCreateInput'),
        responses: {
          '201': response('Category created.', ref('CategoryEnvelope')),
          ...errors('BadRequest', 'Unauthorized', 'Forbidden', 'Conflict', 'InternalServerError'),
        },
      },
    },
    '/api/categories/admin': {
      get: {
        tags: ['Categories'],
        operationId: 'listAllCategories',
        summary: 'List all categories for administrators',
        description: 'Requires an authenticated ADMIN account. Returns active and inactive categories, sorted by name.',
        security: bearer,
        'x-required-role': 'ADMIN',
        responses: {
          '200': response('All categories.', {
            type: 'object', required: ['items'], properties: { items: item('Category') },
          }),
          ...errors('Unauthorized', 'Forbidden', 'InternalServerError'),
        },
      },
    },
    '/api/categories/{id}': {
      parameters: idParameter('Category'),
      patch: {
        tags: ['Categories'],
        operationId: 'updateCategory',
        summary: 'Update a category',
        description: 'Requires an authenticated ADMIN account. All properties are optional; an empty object is accepted. Renaming to an existing name is rejected by the database constraint.',
        security: bearer,
        'x-required-role': 'ADMIN',
        requestBody: body('CategoryUpdateInput'),
        responses: {
          '200': response('Category updated.', ref('CategoryEnvelope')),
          ...errors('BadRequest', 'Unauthorized', 'Forbidden', 'NotFound', 'Conflict', 'InternalServerError'),
        },
      },
      delete: {
        tags: ['Categories'],
        operationId: 'deleteCategory',
        summary: 'Delete a category',
        description: 'Requires an authenticated ADMIN account. Deletion is refused while any report references the category; the backend responds with 400 CATEGORY_IN_USE.',
        security: bearer,
        'x-required-role': 'ADMIN',
        responses: {
          '204': response('Category deleted; no response body.'),
          ...errors('BadRequest', 'Unauthorized', 'Forbidden', 'NotFound', 'InternalServerError'),
        },
      },
    },
    '/api/reports': {
      get: {
        tags: ['Reports'],
        operationId: 'searchReports',
        summary: 'Search public reports',
        description: 'Returns approved, open, non-deleted reports. Supports text, location, category, date range, sorting and pagination filters.',
        parameters: [
          { name: 'q', in: 'query', description: 'Case-insensitive substring search in title, description, city and country.', schema: { type: 'string' } },
          { name: 'type', in: 'query', description: 'Report type; other values are ignored rather than rejected.', schema: { type: 'string', enum: ['LOST', 'FOUND'] } },
          { name: 'categoryId', in: 'query', description: 'Exact category identifier.', schema: { type: 'string' } },
          { name: 'country', in: 'query', description: 'Case-insensitive substring filter.', schema: { type: 'string' } },
          { name: 'city', in: 'query', description: 'Case-insensitive substring filter.', schema: { type: 'string' } },
          { name: 'dateFrom', in: 'query', description: 'Inclusive item date lower bound (YYYY-MM-DD).', schema: { type: 'string', format: 'date' } },
          { name: 'dateTo', in: 'query', description: 'Inclusive item date upper bound (YYYY-MM-DD).', schema: { type: 'string', format: 'date' } },
          { name: 'sortBy', in: 'query', schema: { type: 'string', enum: ['createdAt', 'itemDate'], default: 'createdAt' } },
          { name: 'sortOrder', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'], default: 'desc' } },
          { name: 'page', in: 'query', description: 'Defaults to 1; truncated and clamped to 1–10000.', schema: { type: 'integer', default: 1, minimum: 1, maximum: 10000 } },
          { name: 'pageSize', in: 'query', description: 'Defaults to 20; truncated and clamped to 1–50.', schema: { type: 'integer', default: 20, minimum: 1, maximum: 50 } },
        ],
        responses: {
          '200': response('Matching public reports and pagination metadata.', ref('ReportListResponse')),
          ...errors('InternalServerError'),
        },
      },
      post: {
        tags: ['Reports'],
        operationId: 'createReport',
        summary: 'Publish a report',
        description: 'Requires an active authenticated account and an active category. The authenticated user becomes the owner. New reports are created as PENDING / OPEN and appear publicly only after administrator approval. itemDate must be a real date that is not in the future.',
        security: bearer,
        requestBody: body('ReportCreateInput'),
        responses: {
          '201': response('Report created.', ref('ReportEnvelope')),
          ...errors('BadRequest', 'Unauthorized', 'Forbidden', 'InternalServerError'),
        },
      },
    },
    '/api/reports/mine': {
      get: {
        tags: ['Reports'],
        operationId: 'listMyReports',
        summary: 'List reports owned by the authenticated user',
        description: 'Requires an active authenticated account. Returns all non-deleted reports authored by the current user (LOST, FOUND, PENDING, APPROVED, REJECTED, OPEN, IN_PROGRESS, RESOLVED), ordered newest first.',
        security: bearer,
        parameters: [
          { name: 'q', in: 'query', description: 'Case-insensitive substring search in title, description, city and country.', schema: { type: 'string' } },
          { name: 'type', in: 'query', description: 'Report type; other values are ignored rather than rejected.', schema: { type: 'string', enum: ['LOST', 'FOUND'] } },
          { name: 'categoryId', in: 'query', description: 'Exact category identifier.', schema: { type: 'string' } },
          { name: 'country', in: 'query', description: 'Case-insensitive substring filter.', schema: { type: 'string' } },
          { name: 'city', in: 'query', description: 'Case-insensitive substring filter.', schema: { type: 'string' } },
          { name: 'dateFrom', in: 'query', description: 'Inclusive item date lower bound (YYYY-MM-DD).', schema: { type: 'string', format: 'date' } },
          { name: 'dateTo', in: 'query', description: 'Inclusive item date upper bound (YYYY-MM-DD).', schema: { type: 'string', format: 'date' } },
          { name: 'sortBy', in: 'query', schema: { type: 'string', enum: ['createdAt', 'itemDate'], default: 'createdAt' } },
          { name: 'sortOrder', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'], default: 'desc' } },
          { name: 'moderationStatus', in: 'query', description: 'Moderation status filter.', schema: { type: 'string', enum: ['PENDING', 'APPROVED', 'REJECTED'] } },
          { name: 'resolutionStatus', in: 'query', description: 'Resolution status filter.', schema: { type: 'string', enum: ['OPEN', 'IN_PROGRESS', 'RESOLVED'] } },
          { name: 'page', in: 'query', description: 'Defaults to 1; truncated and clamped to 1–10000.', schema: { type: 'integer', default: 1, minimum: 1, maximum: 10000 } },
          { name: 'pageSize', in: 'query', description: 'Defaults to 20; truncated and clamped to 1–50.', schema: { type: 'integer', default: 20, minimum: 1, maximum: 50 } },
        ],
        responses: {
          '200': response('Authenticated user reports and pagination metadata.', ref('ReportListResponse')),
          ...errors('Unauthorized', 'Forbidden', 'InternalServerError'),
        },
      },
    },
    '/api/reports/admin/queue': {
      get: { tags: ['Reports'], operationId: 'listModerationQueue', summary: 'List reports for administrator moderation', security: bearer, 'x-required-role': 'ADMIN', parameters: [{ name: 'status', in: 'query', schema: { type: 'string', enum: ['PENDING', 'APPROVED', 'REJECTED'] } }], responses: { '200': response('Reports in the moderation queue.', ref('ReportItemsResponse')), ...errors('Unauthorized', 'Forbidden', 'InternalServerError') } },
    },
    '/api/reports/mine/{id}': {
      parameters: idParameter('Report'),
      get: {
        tags: ['Reports'],
        operationId: 'getMyReport',
        summary: 'Get a non-deleted report for its owner or an administrator',
        description: 'Requires an active authenticated account that owns the report or has the ADMIN role. Returns the report regardless of moderation or resolution status so owners can manage pending, rejected or resolved reports.',
        security: bearer,
        responses: {
          '200': response('Report detail.', ref('ReportDetailEnvelope')),
          ...errors('Unauthorized', 'Forbidden', 'NotFound', 'InternalServerError'),
        },
      },
    },
    '/api/reports/{id}': {
      parameters: idParameter('Report'),
      get: {
        tags: ['Reports'],
        operationId: 'getReport',
        summary: 'Get a public report',
        description: 'Only approved, non-resolved, non-deleted reports are visible; every other case returns 404. The response includes ownerId.',
        responses: {
          '200': response('Report detail.', ref('ReportDetailEnvelope')),
          ...errors('NotFound', 'InternalServerError'),
        },
      },
      patch: {
        tags: ['Reports'],
        operationId: 'updateReport',
        summary: 'Update a report',
        description: 'Requires an active authenticated account that owns the report or has the ADMIN role. All report properties are optional; an empty object is accepted. Editing an approved report returns it to PENDING moderation.',
        security: bearer,
        requestBody: body('ReportUpdateInput'),
        responses: {
          '200': response('Updated report.', ref('ReportEnvelope')),
          ...errors('BadRequest', 'Unauthorized', 'Forbidden', 'NotFound', 'InternalServerError'),
        },
      },
      delete: {
        tags: ['Reports'],
        operationId: 'deleteReport',
        summary: 'Soft-delete a report',
        description: 'Requires an active authenticated account that owns the report or has the ADMIN role. Sets deletedAt and returns no body.',
        security: bearer,
        responses: {
          '204': response('Report soft-deleted; no response body.'),
          ...errors('Unauthorized', 'Forbidden', 'NotFound', 'InternalServerError'),
        },
      },
    },
    '/api/reports/{id}/moderation': {
      parameters: idParameter('Report'),
      patch: {
        tags: ['Reports'],
        operationId: 'moderateReport',
        summary: 'Set report moderation status',
        description: 'Requires an authenticated ADMIN account. This route changes moderationStatus to the supplied enum value.',
        security: bearer,
        'x-required-role': 'ADMIN',
        requestBody: body('ModerationInput'),
        responses: {
          '200': response('Moderation status updated.', ref('ReportEnvelope')),
          ...errors('BadRequest', 'Unauthorized', 'Forbidden', 'NotFound', 'InternalServerError'),
        },
      },
    },
    '/api/reports/{id}/resolve': {
      parameters: idParameter('Report'),
      patch: {
        tags: ['Reports'],
        operationId: 'resolveReport',
        summary: 'Mark an approved report as resolved',
        description: 'Requires an active authenticated account that owns the report or has the ADMIN role. Only APPROVED reports can be marked as RESOLVED (returns 400 REPORT_NOT_APPROVED otherwise). Resolved reports remain visible in GET /api/reports/mine but disappear from public list and detail routes.',
        security: bearer,
        responses: {
          '200': response('Report marked as resolved.', ref('ReportEnvelope')),
          ...errors('BadRequest', 'Unauthorized', 'Forbidden', 'NotFound', 'InternalServerError'),
        },
      },
    },
    '/api/reports/{reportId}/claims': {
      parameters: [{ name: 'reportId', in: 'path', required: true, schema: { type: 'string' } }],
      post: { tags: ['Claims'], operationId: 'createClaim', summary: 'Submit a restitution request', security: bearer, requestBody: body('ClaimCreateInput'), responses: { '201': response('Request created.', ref('ClaimEnvelope')), ...errors('BadRequest', 'Unauthorized', 'Forbidden', 'NotFound', 'Conflict', 'InternalServerError') } },
    },
    '/api/claims/sent': {
      get: { tags: ['Claims'], operationId: 'listSentClaims', summary: 'List requests submitted by the current user', security: bearer, responses: { '200': response('Submitted requests.', ref('ClaimListResponse')), ...errors('Unauthorized', 'Forbidden', 'InternalServerError') } },
    },
    '/api/claims/received': {
      get: { tags: ['Claims'], operationId: 'listReceivedClaims', summary: 'List requests received by the current user', security: bearer, responses: { '200': response('Received requests.', ref('ClaimListResponse')), ...errors('Unauthorized', 'Forbidden', 'InternalServerError') } },
    },
    '/api/claims/admin': {
      get: { tags: ['Claims'], operationId: 'listAllClaims', summary: 'List all restitution requests', security: bearer, 'x-required-role': 'ADMIN', responses: { '200': response('All requests.', ref('ClaimListResponse')), ...errors('Unauthorized', 'Forbidden', 'InternalServerError') } },
    },
    '/api/claims/{id}/status': {
      parameters: idParameter('Claim'),
      patch: { tags: ['Claims'], operationId: 'updateClaimStatus', summary: 'Accept, reject or cancel a request', security: bearer, requestBody: body('ClaimStatusInput'), responses: { '200': response('Request status updated.', ref('ClaimEnvelope')), ...errors('BadRequest', 'Unauthorized', 'Forbidden', 'NotFound', 'InternalServerError') } },
    },
    '/api/claims/{id}/confirm': {
      parameters: idParameter('Claim'),
      post: { tags: ['Claims'], operationId: 'confirmClaim', summary: 'Confirm successful restitution', security: bearer, responses: { '200': response('Confirmation recorded.', ref('ClaimEnvelope')), ...errors('BadRequest', 'Unauthorized', 'Forbidden', 'NotFound', 'InternalServerError') } },
    },
    '/api/reports/{reportId}/flags': {
      parameters: [{ name: 'reportId', in: 'path', required: true, schema: { type: 'string' } }],
      post: { tags: ['Moderation'], operationId: 'createContentFlag', summary: 'Report inappropriate or fraudulent content', security: bearer, requestBody: body('ContentFlagCreateInput'), responses: { '201': response('Content report created.', ref('ContentFlagEnvelope')), ...errors('BadRequest', 'Unauthorized', 'Forbidden', 'NotFound', 'Conflict', 'InternalServerError') } },
    },
    '/api/flags/admin': {
      get: { tags: ['Moderation'], operationId: 'listContentFlags', summary: 'List content reports for administrators', security: bearer, 'x-required-role': 'ADMIN', responses: { '200': response('Content reports.', ref('ContentFlagListResponse')), ...errors('Unauthorized', 'Forbidden', 'InternalServerError') } },
    },
    '/api/flags/{id}/status': {
      parameters: idParameter('Content flag'),
      patch: { tags: ['Moderation'], operationId: 'updateContentFlagStatus', summary: 'Update content report status', security: bearer, 'x-required-role': 'ADMIN', requestBody: body('ContentFlagStatusInput'), responses: { '200': response('Content report status updated.', ref('ContentFlagEnvelope')), ...errors('BadRequest', 'Unauthorized', 'Forbidden', 'NotFound', 'InternalServerError') } },
    },
    '/api/conversations': {
      get: {
        tags: ['Conversations'],
        operationId: 'listConversations',
        summary: 'List conversations of the authenticated user',
        description: 'Requires an active authenticated account. Returns conversations where the caller is either the report owner or the interested participant, ordered by most recent activity. Participant summaries never expose email, phone or passwordHash.',
        security: bearer,
        parameters: [
          { name: 'itemReportId', in: 'query', description: 'Optional report identifier filter.', schema: { type: 'string' } },
          { name: 'page', in: 'query', description: 'Defaults to 1; truncated and clamped to 1–10000.', schema: { type: 'integer', default: 1, minimum: 1, maximum: 10000 } },
          { name: 'pageSize', in: 'query', description: 'Defaults to 20; truncated and clamped to 1–50.', schema: { type: 'integer', default: 20, minimum: 1, maximum: 50 } },
        ],
        responses: {
          '200': response('Authenticated user conversations and pagination metadata.', ref('ConversationListResponse')),
          ...errors('Unauthorized', 'Forbidden', 'InternalServerError'),
        },
      },
      post: {
        tags: ['Conversations'],
        operationId: 'createConversation',
        summary: 'Start a private conversation on an approved open report',
        description: 'Requires an active authenticated account. Participants are always derived server-side from the JWT subject and the report owner; client-supplied participant identifiers are ignored. Refuses self-conversations (400 SELF_CONVERSATION), non-approved/non-open reports (400 REPORT_NOT_APPROVED / REPORT_NOT_OPEN), missing or deleted reports (404), and duplicates per report and interested user (409 CONVERSATION_EXISTS).',
        security: bearer,
        requestBody: body('ConversationCreateInput'),
        responses: {
          '201': response('Conversation created.', ref('ConversationEnvelope')),
          ...errors('BadRequest', 'Unauthorized', 'Forbidden', 'NotFound', 'Conflict', 'InternalServerError'),
        },
      },
    },
    '/api/conversations/{id}': {
      parameters: idParameter('Conversation'),
      get: {
        tags: ['Conversations'],
        operationId: 'getConversation',
        summary: 'Get a private conversation',
        description: 'Requires an active authenticated account that is one of the two conversation participants (owner or interested user).',
        security: bearer,
        responses: {
          '200': response('Conversation detail.', ref('ConversationEnvelope')),
          ...errors('Unauthorized', 'Forbidden', 'NotFound', 'InternalServerError'),
        },
      },
    },
    '/api/conversations/{id}/messages': {
      parameters: idParameter('Conversation'),
      get: {
        tags: ['Conversations'],
        operationId: 'listConversationMessages',
        summary: 'List messages in a private conversation',
        description: 'Requires an active authenticated account that is one of the two conversation participants. Returns messages in chronological order.',
        security: bearer,
        parameters: [
          { name: 'page', in: 'query', description: 'Defaults to 1; truncated and clamped to 1–10000.', schema: { type: 'integer', default: 1, minimum: 1, maximum: 10000 } },
          { name: 'pageSize', in: 'query', description: 'Defaults to 50; truncated and clamped to 1–100.', schema: { type: 'integer', default: 50, minimum: 1, maximum: 100 } },
        ],
        responses: {
          '200': response('Conversation messages and pagination metadata.', ref('MessageListResponse')),
          ...errors('Unauthorized', 'Forbidden', 'NotFound', 'InternalServerError'),
        },
      },
      post: {
        tags: ['Conversations'],
        operationId: 'sendConversationMessage',
        summary: 'Send a message in a private conversation',
        description: 'Requires an active authenticated account that is one of the two conversation participants, and the underlying report must still be non-deleted, APPROVED and OPEN. The sender is always derived from the JWT subject.',
        security: bearer,
        requestBody: body('MessageCreateInput'),
        responses: {
          '201': response('Message sent.', ref('MessageEnvelope')),
          ...errors('BadRequest', 'Unauthorized', 'Forbidden', 'NotFound', 'InternalServerError'),
        },
      },
    },
    '/api/conversations/{id}/messages/{messageId}/read': {
      parameters: [
        ...idParameter('Conversation'),
        {
          name: 'messageId',
          in: 'path',
          required: true,
          description: 'Message identifier.',
          schema: { type: 'string' },
        },
      ],
      patch: {
        tags: ['Conversations'],
        operationId: 'markMessageAsRead',
        summary: 'Mark a received message as read',
        description: 'Requires an active authenticated account that is the recipient participant of the message. Marking one\'s own message as read returns 400 CANNOT_READ_OWN_MESSAGE.',
        security: bearer,
        responses: {
          '200': response('Message marked as read.', ref('MessageEnvelope')),
          ...errors('BadRequest', 'Unauthorized', 'Forbidden', 'NotFound', 'InternalServerError'),
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Use the token returned by POST /api/auth/login as a Bearer token.' },
    },
    responses: {
      BadRequest: errorResponse(
        'Request validation failed (VALIDATION_ERROR) or a business rule rejected the request (CATEGORY_UNAVAILABLE, CATEGORY_IN_USE, REPORT_NOT_APPROVED, REPORT_NOT_OPEN, SELF_CONVERSATION, CANNOT_READ_OWN_MESSAGE, SELF_CLAIM, SELF_FLAG, CLAIM_TYPE_MISMATCH, CLAIM_NOT_ACCEPTED, CANNOT_SUSPEND_SELF).',
        {
          validation: {
            summary: 'Request body validation failed',
            value: {
              error: {
                code: 'VALIDATION_ERROR',
                message: 'The request body is invalid',
                issues: [{ path: 'title', message: 'Too small: expected string to have >=5 characters' }],
              },
            },
          },
          businessRule: {
            summary: 'Category is in use',
            value: { error: { code: 'CATEGORY_IN_USE', message: 'Category is still used by reports' } },
          },
        }
      ),
      Unauthorized: errorResponse(
        'Missing, invalid or expired JWT; or invalid login credentials (UNAUTHORIZED).',
        {
          unauthorized: {
            summary: 'Authentication required',
            value: { error: { code: 'UNAUTHORIZED', message: 'Authentication required' } },
          },
        }
      ),
      Forbidden: errorResponse(
        'The account is suspended or the caller lacks permission (FORBIDDEN).',
        {
          forbidden: {
            summary: 'Permission denied',
            value: { error: { code: 'FORBIDDEN', message: 'You are not allowed to perform this action' } },
          },
        }
      ),
      NotFound: errorResponse('The requested resource was not found (NOT_FOUND).', {
        notFound: {
          summary: 'Resource not found',
          value: { error: { code: 'NOT_FOUND', message: 'Resource not found' } },
        },
      }),
      Conflict: errorResponse(
        'A unique value conflicts with an existing resource (EMAIL_TAKEN, CATEGORY_TAKEN, CONVERSATION_EXISTS, CLAIM_EXISTS, DUPLICATE).',
        {
          emailTaken: {
            summary: 'Email already registered',
            value: { error: { code: 'EMAIL_TAKEN', message: 'Email already registered' } },
          },
          categoryTaken: {
            summary: 'Category already exists',
            value: { error: { code: 'CATEGORY_TAKEN', message: 'Category name already exists' } },
          },
          conversationExists: {
            summary: 'Conversation already exists',
            value: { error: { code: 'CONVERSATION_EXISTS', message: 'A conversation already exists for this report and user' } },
          },
          claimExists: {
            summary: 'An active request already exists',
            value: { error: { code: 'CLAIM_EXISTS', message: 'An active claim already exists' } },
          },
          duplicate: {
            summary: 'Duplicate resource',
            value: { error: { code: 'DUPLICATE', message: 'A resource with the same unique value already exists' } },
          },
        }
      ),
      InternalServerError: errorResponse(
        'Unexpected server error (INTERNAL_ERROR).',
        {
          internalError: {
            summary: 'Unexpected server error',
            value: { error: { code: 'INTERNAL_ERROR', message: 'Unexpected server error' } },
          },
        }
      ),
    },
    schemas: {
      ErrorResponse: {
        type: 'object', required: ['error'], properties: {
          error: {
            type: 'object', required: ['code', 'message'], properties: {
              code: { type: 'string', description: 'Stable machine-readable error code, for example VALIDATION_ERROR, UNAUTHORIZED or CATEGORY_IN_USE.' },
              message: { type: 'string' },
              issues: {
                type: 'array',
                description: 'Present when a request body fails Zod validation.',
                items: {
                  type: 'object', required: ['path', 'message'], properties: {
                    path: { type: 'string', description: 'Dotted path of the invalid field.' },
                    message: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
      RegisterInput: {
        type: 'object', required: ['fullName', 'email', 'password'], properties: {
          fullName: { type: 'string', minLength: 2, maxLength: 120, description: 'Trimmed by the backend.' },
          email: { type: 'string', format: 'email', description: 'Trimmed and lowercased by the backend.' },
          password: { type: 'string', minLength: 8, maxLength: 128 },
          phone: { type: 'string', maxLength: 30, description: 'Optional; trimmed.' },
        },
      },
      LoginInput: {
        type: 'object', required: ['email', 'password'], properties: {
          email: { type: 'string', format: 'email', description: 'Trimmed and lowercased by the backend.' },
          password: { type: 'string', minLength: 1 },
        },
      },
      User: {
        type: 'object', required: ['id', 'fullName', 'email', 'phone', 'role', 'accountStatus', 'createdAt'], properties: {
          id: { type: 'string' }, fullName: { type: 'string' }, email: { type: 'string', format: 'email' },
          phone: { type: 'string', nullable: true }, role: { type: 'string', enum: ['MEMBER', 'ADMIN'] },
          accountStatus: { type: 'string', enum: ['ACTIVE', 'SUSPENDED'] }, createdAt: { type: 'string', format: 'date-time' },
        },
      },
      UserEnvelope: { type: 'object', required: ['user'], properties: { user: ref('User') } },
      UserListResponse: { type: 'object', required: ['items'], properties: { items: item('User') } },
      ProfileUpdateInput: { type: 'object', minProperties: 1, properties: { fullName: { type: 'string', minLength: 2, maxLength: 120 }, phone: { type: 'string', maxLength: 30, nullable: true } } },
      UserStatusInput: { type: 'object', required: ['accountStatus'], properties: { accountStatus: { type: 'string', enum: ['ACTIVE', 'SUSPENDED'] } } },
      AdminSummary: { type: 'object', additionalProperties: { type: 'integer' }, description: 'Counts for users, reports, claims and content flags.' },
      AdminSummaryEnvelope: { type: 'object', required: ['summary'], properties: { summary: ref('AdminSummary') } },
      LoginResponse: { type: 'object', required: ['token', 'user'], properties: { token: { type: 'string' }, user: ref('User') } },
      MessageResponse: { type: 'object', required: ['message'], properties: { message: { type: 'string' } } },
      CategoryCreateInput: {
        type: 'object', required: ['name'], properties: {
          name: { type: 'string', minLength: 2, maxLength: 80, description: 'Trimmed by the backend.' },
          description: { type: 'string', maxLength: 500, description: 'Optional; trimmed.' },
        },
      },
      CategoryUpdateInput: {
        type: 'object', properties: {
          name: { type: 'string', minLength: 2, maxLength: 80, description: 'Optional; trimmed.' },
          description: { type: 'string', maxLength: 500, description: 'Optional; trimmed.' },
          isActive: { type: 'boolean' },
        },
      },
      Category: {
        type: 'object', required: ['id', 'name', 'description', 'isActive', 'createdAt', 'updatedAt'], properties: {
          id: { type: 'string' }, name: { type: 'string' }, description: { type: 'string', nullable: true },
          isActive: { type: 'boolean' }, createdAt: { type: 'string', format: 'date-time' }, updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      CategoryEnvelope: { type: 'object', required: ['category'], properties: { category: ref('Category') } },
      ReportFields: {
        type: 'object', properties: {
          title: { type: 'string', minLength: 5, maxLength: 160, description: 'Trimmed.' },
          description: { type: 'string', minLength: 10, description: 'Trimmed; no maximum is set by the validator.' },
          type: { type: 'string', enum: ['LOST', 'FOUND'] }, categoryId: { type: 'string', format: 'uuid' },
          country: { type: 'string', minLength: 2, maxLength: 100, description: 'Trimmed.' },
          city: { type: 'string', minLength: 2, maxLength: 100, description: 'Trimmed.' },
          locationDetails: { type: 'string', maxLength: 500, description: 'Optional; trimmed.' },
          itemDate: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'YYYY-MM-DD; the backend rejects unparsable and future dates.' },
          imageUrl: { type: 'string', format: 'uri', maxLength: 700000, description: 'Optional HTTP(S) URL or JPEG/PNG/WebP data URI (512 KB decoded maximum).' },
        },
      },
      ReportCreateInput: {
        allOf: [ref('ReportFields')], required: ['title', 'description', 'type', 'categoryId', 'country', 'city', 'itemDate'],
      },
      ReportUpdateInput: { allOf: [ref('ReportFields')], description: 'Every field is optional; an empty object is accepted.' },
      ModerationInput: {
        type: 'object', required: ['moderationStatus'], properties: { moderationStatus: { type: 'string', enum: ['PENDING', 'APPROVED', 'REJECTED'] } },
      },
      Report: {
        type: 'object', required: ['id', 'title', 'description', 'type', 'country', 'city', 'locationDetails', 'itemDate', 'imageUrl', 'moderationStatus', 'resolutionStatus', 'categoryId', 'createdAt', 'updatedAt', 'deletedAt'], properties: {
          id: { type: 'string' }, title: { type: 'string' }, description: { type: 'string' },
          type: { type: 'string', enum: ['LOST', 'FOUND'] }, country: { type: 'string' }, city: { type: 'string' },
          locationDetails: { type: 'string', nullable: true }, itemDate: { type: 'string', format: 'date-time' },
          imageUrl: { type: 'string', format: 'uri', nullable: true },
          moderationStatus: { type: 'string', enum: ['PENDING', 'APPROVED', 'REJECTED'] },
          resolutionStatus: { type: 'string', enum: ['OPEN', 'IN_PROGRESS', 'RESOLVED'] },
          categoryId: { type: 'string' }, createdAt: { type: 'string', format: 'date-time' }, updatedAt: { type: 'string', format: 'date-time' },
          deletedAt: { type: 'string', format: 'date-time', nullable: true },
        },
      },
      ReportDetail: { allOf: [ref('Report'), { type: 'object', required: ['ownerId'], properties: { ownerId: { type: 'string' } } }] },
      ReportEnvelope: { type: 'object', required: ['report'], properties: { report: ref('Report') } },
      ReportDetailEnvelope: { type: 'object', required: ['report'], properties: { report: ref('ReportDetail') } },
      ReportListResponse: {
        type: 'object', required: ['items', 'total', 'page', 'pageSize'], properties: {
          items: item('Report'), total: { type: 'integer' }, page: { type: 'integer' }, pageSize: { type: 'integer' },
        },
      },
      ReportItemsResponse: { type: 'object', required: ['items'], properties: { items: item('Report') } },
      ClaimCreateInput: { type: 'object', required: ['type', 'message'], properties: { type: { type: 'string', enum: ['OWNER_CLAIM', 'FINDER_SIGNAL'] }, message: { type: 'string', minLength: 1, maxLength: 3000 }, proofDetails: { type: 'string', maxLength: 3000 } } },
      ClaimStatusInput: { type: 'object', required: ['status'], properties: { status: { type: 'string', enum: ['ACCEPTED', 'REJECTED', 'CANCELLED'] } } },
      Claim: { type: 'object', required: ['id', 'type', 'message', 'proofDetails', 'status', 'itemReportId', 'claimantId', 'ownerConfirmedAt', 'claimantConfirmedAt', 'createdAt', 'updatedAt'], properties: { id: { type: 'string' }, type: { type: 'string', enum: ['OWNER_CLAIM', 'FINDER_SIGNAL'] }, message: { type: 'string' }, proofDetails: { type: 'string', nullable: true }, status: { type: 'string', enum: ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'COMPLETED'] }, itemReportId: { type: 'string' }, claimantId: { type: 'string' }, ownerConfirmedAt: { type: 'string', format: 'date-time', nullable: true }, claimantConfirmedAt: { type: 'string', format: 'date-time', nullable: true }, createdAt: { type: 'string', format: 'date-time' }, updatedAt: { type: 'string', format: 'date-time' }, report: { type: 'object' }, claimant: { type: 'object' } } },
      ClaimEnvelope: { type: 'object', required: ['claim'], properties: { claim: ref('Claim') } },
      ClaimListResponse: { type: 'object', required: ['items'], properties: { items: item('Claim') } },
      ContentFlagCreateInput: { type: 'object', required: ['reason'], properties: { reason: { type: 'string', enum: ['SPAM', 'INAPPROPRIATE', 'FRAUD', 'DUPLICATE', 'OTHER'] }, details: { type: 'string', maxLength: 2000 } } },
      ContentFlagStatusInput: { type: 'object', required: ['status'], properties: { status: { type: 'string', enum: ['UNDER_REVIEW', 'ACTION_TAKEN', 'DISMISSED'] } } },
      ContentFlag: { type: 'object', required: ['id', 'reporterId', 'itemReportId', 'reason', 'details', 'status', 'createdAt', 'updatedAt'], properties: { id: { type: 'string' }, reporterId: { type: 'string' }, itemReportId: { type: 'string' }, reason: { type: 'string', enum: ['SPAM', 'INAPPROPRIATE', 'FRAUD', 'DUPLICATE', 'OTHER'] }, details: { type: 'string', nullable: true }, status: { type: 'string', enum: ['PENDING', 'UNDER_REVIEW', 'ACTION_TAKEN', 'DISMISSED'] }, createdAt: { type: 'string', format: 'date-time' }, updatedAt: { type: 'string', format: 'date-time' }, report: { type: 'object' } } },
      ContentFlagEnvelope: { type: 'object', required: ['flag'], properties: { flag: ref('ContentFlag') } },
      ContentFlagListResponse: { type: 'object', required: ['items'], properties: { items: item('ContentFlag') } },
      ConversationCreateInput: {
        type: 'object', required: ['itemReportId'], properties: {
          itemReportId: { type: 'string', format: 'uuid' },
          message: { type: 'string', minLength: 1, maxLength: 2000, description: 'Optional initial message; trimmed.' },
        },
      },
      MessageCreateInput: {
        type: 'object', required: ['content'], properties: {
          content: { type: 'string', minLength: 1, maxLength: 2000, description: 'Trimmed by the backend.' },
        },
      },
      ConversationParticipant: {
        type: 'object', required: ['id', 'fullName'], properties: {
          id: { type: 'string' },
          fullName: { type: 'string' },
        },
      },
      ConversationReportSummary: {
        type: 'object', required: ['id', 'title', 'type', 'city', 'country', 'moderationStatus', 'resolutionStatus', 'deletedAt'], properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          type: { type: 'string', enum: ['LOST', 'FOUND'] },
          city: { type: 'string' },
          country: { type: 'string' },
          moderationStatus: { type: 'string', enum: ['PENDING', 'APPROVED', 'REJECTED'] },
          resolutionStatus: { type: 'string', enum: ['OPEN', 'IN_PROGRESS', 'RESOLVED'] },
          deletedAt: { type: 'string', format: 'date-time', nullable: true },
        },
      },
      Message: {
        type: 'object', required: ['id', 'conversationId', 'senderId', 'sender', 'content', 'readAt', 'createdAt'], properties: {
          id: { type: 'string' },
          conversationId: { type: 'string' },
          senderId: { type: 'string' },
          sender: ref('ConversationParticipant'),
          content: { type: 'string' },
          readAt: { type: 'string', format: 'date-time', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      MessageEnvelope: {
        type: 'object', required: ['message'], properties: { message: ref('Message') },
      },
      MessageListResponse: {
        type: 'object', required: ['items', 'total', 'page', 'pageSize'], properties: {
          items: item('Message'), total: { type: 'integer' }, page: { type: 'integer' }, pageSize: { type: 'integer' },
        },
      },
      Conversation: {
        type: 'object',
        required: ['id', 'itemReportId', 'report', 'ownerId', 'interestedUserId', 'owner', 'interestedUser', 'lastMessageAt', 'lastMessage', 'unreadCount', 'createdAt', 'updatedAt'],
        properties: {
          id: { type: 'string' },
          itemReportId: { type: 'string' },
          report: ref('ConversationReportSummary'),
          ownerId: { type: 'string' },
          interestedUserId: { type: 'string' },
          owner: ref('ConversationParticipant'),
          interestedUser: ref('ConversationParticipant'),
          lastMessageAt: { type: 'string', format: 'date-time', nullable: true },
          lastMessage: { allOf: [ref('Message')], nullable: true },
          unreadCount: { type: 'integer' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      ConversationEnvelope: {
        type: 'object', required: ['conversation'], properties: { conversation: ref('Conversation') },
      },
      ConversationListResponse: {
        type: 'object', required: ['items', 'total', 'page', 'pageSize'], properties: {
          items: item('Conversation'), total: { type: 'integer' }, page: { type: 'integer' }, pageSize: { type: 'integer' },
        },
      },
    },
  },
};
