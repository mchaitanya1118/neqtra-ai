export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Neqtra AI API',
    version: '1.0.0',
    description: 'Autonomous AI Sales & Lead Management SaaS REST API',
  },
  servers: [{ url: '/api/v1', description: 'API v1' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/health': {
      get: {
        summary: 'Health check',
        responses: { '200': { description: 'Service is healthy' } },
      },
    },
    '/auth/register': {
      post: {
        summary: 'Register a new user and initial organization/workspace',
        responses: { '201': { description: 'Account created' } },
      },
    },
    '/auth/login': {
      post: {
        summary: 'Authenticate with email and password',
        responses: { '200': { description: 'Authenticated' } },
      },
    },
    '/auth/refresh': {
      post: {
        summary: 'Rotate refresh token and obtain new access token',
        responses: { '200': { description: 'Tokens rotated' } },
      },
    },
    '/auth/me': {
      get: {
        summary: 'Get authenticated user profile, organizations, and workspaces',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'User profile' } },
      },
    },
    '/organizations': {
      get: {
        summary: 'List organizations the user belongs to',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Organizations list' } },
      },
      post: {
        summary: 'Create a new organization',
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Organization created' } },
      },
    },
    '/workspaces': {
      get: {
        summary: 'List workspaces for the active organization',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Workspaces list' } },
      },
      post: {
        summary: 'Create a workspace in the active organization',
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Workspace created' } },
      },
    },
    '/analytics/dashboard': {
      get: {
        summary: 'Get real-time database metrics for the overview dashboard',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Dashboard metrics' } },
      },
    },
    '/contacts': {
      get: { summary: 'List workspace contacts with search & pagination', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Contacts list' } } },
      post: { summary: 'Create a contact with duplicate email detection', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Contact created' } } },
    },
    '/contacts/import': {
      post: { summary: 'Import contacts from CSV', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Import summary' } } },
    },
    '/contacts/export': {
      get: { summary: 'Export contacts as CSV', security: [{ bearerAuth: [] }], responses: { '200': { description: 'CSV file' } } },
    },
    '/leads': {
      get: { summary: 'List leads with search, filters, sorting, and pagination', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Leads list' } } },
      post: { summary: 'Create a lead and link to contact & default pipeline stage', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Lead created' } } },
    },
    '/leads/{id}': {
      get: { summary: 'Get comprehensive lead profile with conversations, notes, and timeline', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Lead profile' } } },
      patch: { summary: 'Update lead fields, stage, owner, or custom fields', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Lead updated' } } },
    },
    '/leads/import': {
      post: { summary: 'Import leads from CSV with duplicate detection', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Import summary' } } },
    },
    '/leads/export': {
      get: { summary: 'Export leads as CSV', security: [{ bearerAuth: [] }], responses: { '200': { description: 'CSV file' } } },
    },
    '/leads/merge': {
      post: { summary: 'Merge duplicate leads with full audit history', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Merged lead' } } },
    },
    '/pipelines': {
      get: { summary: 'List workspace pipelines with stage counts, deal values, and weighted revenue', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Pipelines' } } },
      post: { summary: 'Create custom pipeline with stages and probabilities', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Pipeline created' } } },
    },
    '/pipelines/move-lead': {
      post: { summary: 'Move a lead between pipeline stages (transaction-safe)', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Lead moved' } } },
    },
    '/conversations': {
      get: { summary: 'List Unified Inbox conversations with semantic views and filters', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Conversations list' } } },
      post: { summary: 'Create a conversation with optional initial message', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Conversation created' } } },
    },
    '/conversations/{id}/messages': {
      post: { summary: 'Send outbound message via configured adapter or ingest inbound message', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Message recorded/sent' } } },
    },
    '/conversations/{id}/assign': {
      post: { summary: 'Assign or transfer a conversation with audit history', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Conversation assigned' } } },
    },
    '/conversations/{id}/notes': {
      post: { summary: 'Add internal note to a conversation', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Note created' } } },
    },
    '/team': {
      get: { summary: 'List team members with workload metrics and pending invitations', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Team overview' } } },
    },
    '/team/invitations': {
      post: { summary: 'Invite a team member with RBAC role', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Invitation created' } } },
    },
    '/team/invitations/accept': {
      post: { summary: 'Accept a team invitation token', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Invitation accepted' } } },
    },
    '/events/stream': {
      get: { summary: 'Authenticated tenant-scoped Server-Sent Events stream', security: [{ bearerAuth: [] }], responses: { '200': { description: 'SSE stream' } } },
    },
  },
};
