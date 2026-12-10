import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { prisma, type IntegrationProvider, type Prisma } from '@neqtra/database';
import { AppError, NotFoundError, decryptSecret, encryptSecret } from '@neqtra/shared';
import {
  PROVIDER_CATALOG,
  buildGmailAuthUrl,
  buildOutlookAuthUrl,
  exchangeGmailOAuthCode,
  exchangeOutlookOAuthCode,
  fetchGmailMessages,
  fetchOutlookMessages,
  generatePkcePair,
  getProviderMeta,
  testExternalConnector,
  testGmailConnection,
  testOutlookConnection,
  verifyWebhookSignature,
} from '@neqtra/integrations';
import { env } from '../../config/env.js';
import {
  requireAuth,
  requirePermission,
  requireTenantContext,
  type AuthenticatedRequest,
} from '../../middleware/auth.js';

export const integrationsRouter = Router();

async function resolveWorkspaceId(req: AuthenticatedRequest): Promise<string> {
  if (req.tenant?.workspaceId) return req.tenant.workspaceId;
  const ws = await prisma.workspace.findFirst({
    where: { organizationId: req.tenant!.organizationId, deletedAt: null },
    orderBy: { createdAt: 'asc' },
    select: { id: true },
  });
  if (!ws) throw new NotFoundError('Workspace');
  return ws.id;
}

// ============================================================================
// PUBLIC OAUTH CALLBACK & PROVIDER WEBHOOK ENDPOINTS (STATE / SIGNATURE VERIFIED)
// ============================================================================

/**
 * GET /api/v1/integrations/:provider/callback
 * Validates OAuth state (CSRF + replay protection), exchanges code, encrypts tokens, tests live connection.
 */
integrationsRouter.get('/:provider/callback', async (req, res, next) => {
  try {
    const provider = String(req.params.provider).toUpperCase() as IntegrationProvider;
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    if (!state || !code) {
      throw new AppError(400, 'INVALID_OAUTH_CALLBACK', 'Missing OAuth state or authorization code');
    }

    const oauthState = await prisma.oAuthState.findUnique({ where: { stateToken: state } });
    if (
      !oauthState ||
      oauthState.provider !== provider ||
      oauthState.consumedAt ||
      oauthState.expiresAt < new Date()
    ) {
      throw new AppError(400, 'INVALID_OAUTH_STATE', 'OAuth state is invalid, expired, or already used');
    }

    await prisma.oAuthState.update({
      where: { id: oauthState.id },
      data: { consumedAt: new Date() },
    });

    let accessToken = '';
    let refreshToken: string | undefined;
    let expiresIn = 3600;
    let scope = '';

    if (provider === 'GMAIL' || provider === 'GOOGLE_CALENDAR') {
      const tokens = await exchangeGmailOAuthCode({
        clientId: process.env.GOOGLE_CLIENT_ID || '',
        clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
        redirectUri: oauthState.redirectUri,
        code,
        codeVerifier: oauthState.codeVerifier,
      });
      accessToken = tokens.access_token;
      refreshToken = tokens.refresh_token;
      expiresIn = tokens.expires_in;
      scope = tokens.scope ?? '';
    } else if (provider === 'OUTLOOK' || provider === 'MICROSOFT_CALENDAR') {
      const tokens = await exchangeOutlookOAuthCode({
        clientId: process.env.MICROSOFT_CLIENT_ID || '',
        clientSecret: process.env.MICROSOFT_CLIENT_SECRET || '',
        redirectUri: oauthState.redirectUri,
        code,
        codeVerifier: oauthState.codeVerifier,
      });
      accessToken = tokens.access_token;
      refreshToken = tokens.refresh_token;
      expiresIn = tokens.expires_in;
      scope = tokens.scope ?? '';
    } else {
      throw new AppError(400, 'UNSUPPORTED_OAUTH_CALLBACK', `OAuth callback not configured for ${provider}`);
    }

    const testResult =
      provider === 'GMAIL'
        ? await testGmailConnection(accessToken)
        : await testOutlookConnection(accessToken);

    const integration = await prisma.integration.create({
      data: {
        organizationId: oauthState.organizationId,
        workspaceId: oauthState.workspaceId,
        provider,
        displayName: testResult.accountEmail ?? `${provider} Account`,
        status: testResult.ok ? 'CONNECTED' : 'ERROR',
        lastTestedAt: new Date(),
        lastError: testResult.ok ? null : (testResult.error ?? 'Connection verification failed'),
        oauthTokens: {
          create: {
            organizationId: oauthState.organizationId,
            encryptedAccessToken: encryptSecret(accessToken, env.ENCRYPTION_KEY),
            encryptedRefreshToken: refreshToken
              ? encryptSecret(refreshToken, env.ENCRYPTION_KEY)
              : null,
            scope,
            expiresAt: new Date(Date.now() + expiresIn * 1000),
          },
        },
        ...(testResult.ok && testResult.externalAccountId
          ? {
              accounts: {
                create: {
                  organizationId: oauthState.organizationId,
                  workspaceId: oauthState.workspaceId,
                  externalAccountId: testResult.externalAccountId,
                  accountEmail: testResult.accountEmail ?? null,
                  accountName: testResult.accountName ?? null,
                },
              },
            }
          : {}),
        logs: {
          create: {
            organizationId: oauthState.organizationId,
            workspaceId: oauthState.workspaceId,
            level: testResult.ok ? 'info' : 'error',
            action: 'OAUTH_CALLBACK',
            message: testResult.ok
              ? `Connected ${testResult.accountEmail ?? provider}`
              : (testResult.error ?? 'OAuth verification failed'),
          },
        },
      },
    });

    res.json({ success: true, data: { integrationId: integration.id, status: integration.status } });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/integrations/inbound/whatsapp_business — Meta Cloud API Webhook Challenge
 */
integrationsRouter.get('/inbound/whatsapp_business', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN || 'neqtra-whatsapp-verify';

  if (mode === 'subscribe' && token === expectedToken && typeof challenge === 'string') {
    res.status(200).send(challenge);
    return;
  }
  res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Invalid verify token' } });
});

/**
 * POST /api/v1/integrations/inbound/:provider
 * Signed incoming webhook receiver with replay protection and idempotency deduplication.
 */
integrationsRouter.post('/inbound/:provider', async (req, res, next) => {
  try {
    const provider = String(req.params.provider).toUpperCase();
    const sigHeader = req.headers['x-neqtra-signature'];
    const signingSecret = process.env.INBOUND_WEBHOOK_SECRET || env.JWT_SECRET;

    if (typeof sigHeader === 'string') {
      const check = verifyWebhookSignature(JSON.stringify(req.body ?? {}), sigHeader, signingSecret);
      if (!check.valid) {
        throw new AppError(401, 'INVALID_WEBHOOK_SIGNATURE', check.reason ?? 'Invalid signature');
      }
    } else {
      throw new AppError(401, 'MISSING_WEBHOOK_SIGNATURE', 'X-Neqtra-Signature header is required');
    }

    const idempotencyKey =
      (typeof req.headers['x-idempotency-key'] === 'string' && req.headers['x-idempotency-key']) ||
      crypto.createHash('sha256').update(`${provider}:${JSON.stringify(req.body)}`).digest('hex');

    const existing = await prisma.webhookEvent.findUnique({ where: { idempotencyKey } });
    if (existing) {
      res.status(200).json({ success: true, data: { duplicate: true, eventId: existing.id } });
      return;
    }

    const event = await prisma.webhookEvent.create({
      data: {
        provider,
        eventType: String((req.body as { eventType?: string })?.eventType ?? 'provider.event'),
        idempotencyKey,
        payload: (req.body ?? {}) as Prisma.InputJsonValue,
        verified: true,
        processedAt: new Date(),
      },
    });

    res.status(201).json({ success: true, data: { duplicate: false, eventId: event.id } });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// AUTHENTICATED TENANT-ISOLATED INTEGRATION HUB ENDPOINTS
// ============================================================================

integrationsRouter.use(requireAuth, requireTenantContext);

integrationsRouter.get('/catalog', requirePermission('integrations:read'), (_req, res) => {
  res.json({ success: true, data: PROVIDER_CATALOG });
});

integrationsRouter.get(
  '/',
  requirePermission('integrations:read'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const workspaceId = await resolveWorkspaceId(req);
      const items = await prisma.integration.findMany({
        where: { organizationId: req.tenant!.organizationId, workspaceId },
        include: {
          accounts: true,
          permissions: true,
          syncStates: true,
          syncJobs: { orderBy: { createdAt: 'desc' }, take: 5 },
          logs: { orderBy: { createdAt: 'desc' }, take: 5 },
        },
        orderBy: { createdAt: 'desc' },
      });
      res.json({ success: true, data: items });
    } catch (err) {
      next(err);
    }
  }
);

integrationsRouter.get(
  '/:id',
  requirePermission('integrations:read'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const item = await prisma.integration.findFirst({
        where: { id: String(req.params.id), organizationId: req.tenant!.organizationId },
        include: {
          accounts: true,
          permissions: true,
          syncStates: true,
          syncJobs: { orderBy: { createdAt: 'desc' }, take: 20 },
          logs: { orderBy: { createdAt: 'desc' }, take: 30 },
          fieldMappings: true,
          conflicts: { where: { resolvedAt: null } },
        },
      });
      if (!item) throw new NotFoundError('Integration');
      res.json({ success: true, data: item });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/v1/integrations/:provider/connect
 * Starts OAuth 2.0 + PKCE flow (for Gmail/Outlook) OR stores AES-256-GCM encrypted API credentials.
 * Never marks CONNECTED until a real provider connection test succeeds.
 */
integrationsRouter.post(
  '/:provider/connect',
  requirePermission('integrations:manage'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const providerKey = String(req.params.provider).toUpperCase() as IntegrationProvider;
      const meta = getProviderMeta(providerKey);
      if (!meta) throw new NotFoundError(`Integration provider ${providerKey}`);

      const workspaceId = await resolveWorkspaceId(req);

      if (meta.authMethod === 'oauth2' && (providerKey === 'GMAIL' || providerKey === 'OUTLOOK' || providerKey === 'GOOGLE_CALENDAR' || providerKey === 'MICROSOFT_CALENDAR')) {
        const isGoogle = providerKey === 'GMAIL' || providerKey === 'GOOGLE_CALENDAR';
        const clientId = isGoogle ? process.env.GOOGLE_CLIENT_ID : process.env.MICROSOFT_CLIENT_ID;
        const redirectUri =
          (isGoogle ? process.env.GOOGLE_REDIRECT_URI : process.env.MICROSOFT_REDIRECT_URI) ||
          `${env.API_URL}/api/v1/integrations/${providerKey.toLowerCase()}/callback`;

        if (!clientId) {
          throw new AppError(
            422,
            'OAUTH_CREDENTIALS_MISSING',
            `Missing ${isGoogle ? 'GOOGLE_CLIENT_ID' : 'MICROSOFT_CLIENT_ID'} in server environment. Configure OAuth credentials before connecting ${meta.name}.`,
            { requiredEnvVars: meta.requiredEnvVars, setupInstructions: meta.setupInstructions }
          );
        }

        const stateToken = crypto.randomBytes(24).toString('hex');
        const { codeVerifier, codeChallenge } = generatePkcePair();

        await prisma.oAuthState.create({
          data: {
            organizationId: req.tenant!.organizationId,
            workspaceId,
            userId: req.auth!.userId,
            provider: providerKey,
            stateToken,
            codeVerifier,
            redirectUri,
            expiresAt: new Date(Date.now() + 10 * 60 * 1000),
          },
        });

        const authorizationUrl = isGoogle
          ? buildGmailAuthUrl({ clientId, redirectUri, state: stateToken, codeChallenge })
          : buildOutlookAuthUrl({ clientId, redirectUri, state: stateToken, codeChallenge });

        res.status(201).json({
          success: true,
          data: {
            mode: 'oauth2',
            authorizationUrl,
            state: stateToken,
            scopes: meta.oauthScopes,
          },
        });
        return;
      }

      // API Key / Bot Token / SMTP credentials flow (encrypted at rest, status = AWAITING_CREDENTIALS)
      const body = z
        .object({
          displayName: z.string().trim().min(2).max(100).default(meta.name),
          credentials: z.record(z.string()).default({}),
          settings: z.record(z.unknown()).optional(),
        })
        .parse(req.body ?? {});

      const integration = await prisma.integration.create({
        data: {
          organizationId: req.tenant!.organizationId,
          workspaceId,
          provider: providerKey,
          displayName: body.displayName,
          status: 'AWAITING_CREDENTIALS',
          settings: body.settings as Prisma.InputJsonValue | undefined,
          credentials: {
            create: {
              organizationId: req.tenant!.organizationId,
              encryptedPayload: encryptSecret(JSON.stringify(body.credentials), env.ENCRYPTION_KEY),
            },
          },
          logs: {
            create: {
              organizationId: req.tenant!.organizationId,
              workspaceId,
              level: 'info',
              action: 'CREDENTIALS_SAVED',
              message: `Encrypted credentials stored for ${meta.name}. Run connection test to verify.`,
            },
          },
        },
      });

      res.status(201).json({ success: true, data: integration });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/v1/integrations/:id/test
 * Executes a real provider connection check and updates Integration.status honestly.
 */
integrationsRouter.post(
  '/:id/test',
  requirePermission('integrations:manage'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const integration = await prisma.integration.findFirst({
        where: { id: String(req.params.id), organizationId: req.tenant!.organizationId },
        include: {
          credentials: { orderBy: { createdAt: 'desc' }, take: 1 },
          oauthTokens: { orderBy: { createdAt: 'desc' }, take: 1 },
        },
      });
      if (!integration) throw new NotFoundError('Integration');

      let result;
      if (integration.oauthTokens[0]) {
        const token = decryptSecret(integration.oauthTokens[0].encryptedAccessToken, env.ENCRYPTION_KEY);
        result =
          integration.provider === 'GMAIL'
            ? await testGmailConnection(token)
            : integration.provider === 'OUTLOOK'
              ? await testOutlookConnection(token)
              : await testExternalConnector({
                  provider: integration.provider,
                  credentials: { accessToken: token },
                });
      } else if (integration.credentials[0]) {
        const creds = JSON.parse(
          decryptSecret(integration.credentials[0].encryptedPayload, env.ENCRYPTION_KEY)
        ) as Record<string, string>;
        result = await testExternalConnector({
          provider: integration.provider,
          credentials: creds,
        });
      } else {
        result = { ok: false, latencyMs: 0, error: 'No credentials stored for this integration' };
      }

      await prisma.integration.update({
        where: { id: integration.id },
        data: {
          status: result.ok ? 'CONNECTED' : 'ERROR',
          lastTestedAt: new Date(),
          lastError: result.ok ? null : (result.error ?? 'Connection test failed'),
        },
      });

      await prisma.integrationLog.create({
        data: {
          organizationId: integration.organizationId,
          workspaceId: integration.workspaceId,
          integrationId: integration.id,
          level: result.ok ? 'info' : 'error',
          action: 'CONNECTION_TEST',
          message: result.ok
            ? `Connection verified (${result.latencyMs}ms)`
            : (result.error ?? 'Connection failed'),
        },
      });

      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/v1/integrations/:id/sync
 * Runs a tracked IntegrationSyncJob (Gmail/Outlook message sync with duplicate prevention).
 */
integrationsRouter.post(
  '/:id/sync',
  requirePermission('integrations:manage'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const integration = await prisma.integration.findFirst({
        where: { id: String(req.params.id), organizationId: req.tenant!.organizationId },
        include: { oauthTokens: { orderBy: { createdAt: 'desc' }, take: 1 } },
      });
      if (!integration) throw new NotFoundError('Integration');
      if (integration.status !== 'CONNECTED') {
        throw new AppError(
          422,
          'INTEGRATION_NOT_CONNECTED',
          'Integration must pass connection test before synchronizing.'
        );
      }

      const job = await prisma.integrationSyncJob.create({
        data: {
          organizationId: integration.organizationId,
          workspaceId: integration.workspaceId,
          integrationId: integration.id,
          provider: integration.provider,
          jobType: 'incremental_sync',
          status: 'RUNNING',
          startedAt: new Date(),
        },
      });

      let syncedCount = 0;
      try {
        if (
          (integration.provider === 'GMAIL' || integration.provider === 'OUTLOOK') &&
          integration.oauthTokens[0]
        ) {
          const accessToken = decryptSecret(
            integration.oauthTokens[0].encryptedAccessToken,
            env.ENCRYPTION_KEY
          );
          const messages =
            integration.provider === 'GMAIL'
              ? await fetchGmailMessages(accessToken, 10)
              : await fetchOutlookMessages(accessToken, 10);

          for (const msg of messages) {
            const mapped = await prisma.externalRecordMapping.findUnique({
              where: {
                integrationId_entityType_externalId: {
                  integrationId: integration.id,
                  entityType: 'message',
                  externalId: msg.externalMessageId,
                },
              },
            });
            if (mapped) continue;

            let contact = await prisma.contact.findFirst({
              where: { workspaceId: integration.workspaceId, email: msg.fromEmail, deletedAt: null },
            });
            if (!contact) {
              contact = await prisma.contact.create({
                data: {
                  organizationId: integration.organizationId,
                  workspaceId: integration.workspaceId,
                  firstName: msg.fromName || msg.fromEmail.split('@')[0],
                  email: msg.fromEmail,
                  source: integration.provider.toLowerCase(),
                },
              });
            }

            let conv = await prisma.conversation.findFirst({
              where: {
                workspaceId: integration.workspaceId,
                externalThreadId: msg.externalThreadId,
              },
            });
            if (!conv) {
              conv = await prisma.conversation.create({
                data: {
                  organizationId: integration.organizationId,
                  workspaceId: integration.workspaceId,
                  contactId: contact.id,
                  channel: 'email',
                  externalThreadId: msg.externalThreadId,
                  subject: msg.subject,
                  status: 'OPEN',
                  unreadCount: 1,
                  lastMessageAt: new Date(msg.receivedAt),
                },
              });
            }

            const savedMsg = await prisma.message.create({
              data: {
                organizationId: integration.organizationId,
                conversationId: conv.id,
                senderType: 'CONTACT',
                direction: 'INBOUND',
                bodyText: msg.bodyText,
                externalMessageId: msg.externalMessageId,
                providerName: integration.provider,
                receivedAt: new Date(msg.receivedAt),
              },
            });

            await prisma.externalRecordMapping.create({
              data: {
                organizationId: integration.organizationId,
                workspaceId: integration.workspaceId,
                integrationId: integration.id,
                provider: integration.provider,
                entityType: 'message',
                internalId: savedMsg.id,
                externalId: msg.externalMessageId,
                lastOrigin: 'external',
              },
            });
            syncedCount++;
          }
        }

        const completedJob = await prisma.integrationSyncJob.update({
          where: { id: job.id },
          data: {
            status: 'COMPLETED',
            endedAt: new Date(),
            summary: { syncedCount },
          },
        });

        await prisma.integration.update({
          where: { id: integration.id },
          data: { lastSyncedAt: new Date() },
        });

        res.json({ success: true, data: completedJob });
      } catch (syncErr) {
        const failedJob = await prisma.integrationSyncJob.update({
          where: { id: job.id },
          data: {
            status: 'FAILED',
            endedAt: new Date(),
            errorMessage: syncErr instanceof Error ? syncErr.message : 'Sync failed',
          },
        });
        res.status(502).json({
          success: false,
          error: { code: 'SYNC_FAILED', message: failedJob.errorMessage ?? 'Sync failed' },
        });
      }
    } catch (err) {
      next(err);
    }
  }
);

integrationsRouter.get(
  '/:id/mappings',
  requirePermission('integrations:read'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const mappings = await prisma.fieldMapping.findMany({
        where: { integrationId: String(req.params.id), organizationId: req.tenant!.organizationId },
      });
      res.json({ success: true, data: mappings });
    } catch (err) {
      next(err);
    }
  }
);

integrationsRouter.patch(
  '/:id/mappings',
  requirePermission('integrations:manage'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const integration = await prisma.integration.findFirst({
        where: { id: String(req.params.id), organizationId: req.tenant!.organizationId },
      });
      if (!integration) throw new NotFoundError('Integration');

      const input = z
        .object({
          mappings: z.array(
            z.object({
              entityType: z.string().default('contact'),
              internalField: z.string().min(1),
              externalField: z.string().min(1),
              syncDirection: z.enum(['outbound', 'inbound', 'bidirectional']).default('bidirectional'),
              conflictPolicy: z
                .enum(['NEQTRA_WINS', 'EXTERNAL_WINS', 'LATEST_WINS', 'MANUAL'])
                .default('LATEST_WINS'),
            })
          ),
        })
        .parse(req.body);

      const saved = [];
      for (const m of input.mappings) {
        const row = await prisma.fieldMapping.upsert({
          where: {
            integrationId_entityType_internalField: {
              integrationId: integration.id,
              entityType: m.entityType,
              internalField: m.internalField,
            },
          },
          update: {
            externalField: m.externalField,
            syncDirection: m.syncDirection,
            conflictPolicy: m.conflictPolicy,
          },
          create: {
            organizationId: integration.organizationId,
            workspaceId: integration.workspaceId,
            integrationId: integration.id,
            ...m,
          },
        });
        saved.push(row);
      }

      res.json({ success: true, data: saved });
    } catch (err) {
      next(err);
    }
  }
);

integrationsRouter.delete(
  '/:id',
  requirePermission('integrations:manage'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const integration = await prisma.integration.findFirst({
        where: { id: String(req.params.id), organizationId: req.tenant!.organizationId },
      });
      if (!integration) throw new NotFoundError('Integration');
      await prisma.integration.delete({ where: { id: integration.id } });
      res.json({ success: true, data: { disconnected: true } });
    } catch (err) {
      next(err);
    }
  }
);
