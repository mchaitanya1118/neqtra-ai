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
  },
};
