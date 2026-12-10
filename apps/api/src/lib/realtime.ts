import { EventEmitter } from 'node:events';
import { Router, type Response } from 'express';
import { prisma } from '@neqtra/database';
import { ForbiddenError, UnauthorizedError } from '@neqtra/shared';
import { verifyAccessToken } from './jwt.js';

export type RealtimeEventType =
  | 'conversation.created'
  | 'conversation.updated'
  | 'conversation.assigned'
  | 'message.created'
  | 'lead.created'
  | 'lead.updated'
  | 'lead.stage_changed'
  | 'contact.updated'
  | 'note.created'
  | 'activity.created'
  | 'team.updated';

export interface TenantRealtimeEvent {
  id: string;
  organizationId: string;
  workspaceId?: string;
  type: RealtimeEventType;
  payload: Record<string, unknown>;
  timestamp: string;
}

class TenantRealtimeBus {
  private emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(500);
  }

  emit(
    organizationId: string,
    type: RealtimeEventType,
    payload: Record<string, unknown>,
    workspaceId?: string
  ): TenantRealtimeEvent {
    const event: TenantRealtimeEvent = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      organizationId,
      workspaceId,
      type,
      payload,
      timestamp: new Date().toISOString(),
    };
    this.emitter.emit(`org:${organizationId}`, event);
    return event;
  }

  subscribe(
    organizationId: string,
    workspaceId: string | undefined,
    handler: (event: TenantRealtimeEvent) => void
  ): () => void {
    const listener = (event: TenantRealtimeEvent) => {
      if (workspaceId && event.workspaceId && event.workspaceId !== workspaceId) {
        return;
      }
      handler(event);
    };
    this.emitter.on(`org:${organizationId}`, listener);
    return () => {
      this.emitter.off(`org:${organizationId}`, listener);
    };
  }
}

export const realtimeBus = new TenantRealtimeBus();

export const eventsRouter = Router();

/**
 * GET /api/v1/events/stream
 * Authenticated, tenant-isolated Server-Sent Events stream.
 * Supports Authorization Bearer header or ?token= for native EventSource clients.
 */
eventsRouter.get('/stream', async (req, res: Response, next) => {
  try {
    const authHeader = req.headers.authorization;
    const rawToken =
      (authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null) ||
      (typeof req.query.token === 'string' ? req.query.token.trim() : null);

    if (!rawToken) {
      throw new UnauthorizedError('Missing authentication token for real-time stream');
    }

    let payload;
    try {
      payload = verifyAccessToken(rawToken);
    } catch {
      throw new UnauthorizedError('Invalid or expired authentication token');
    }

    const organizationId =
      (typeof req.headers['x-organization-id'] === 'string' &&
        req.headers['x-organization-id'].trim()) ||
      (typeof req.query.organizationId === 'string' && req.query.organizationId.trim()) ||
      '';

    const workspaceId =
      (typeof req.headers['x-workspace-id'] === 'string' &&
        req.headers['x-workspace-id'].trim()) ||
      (typeof req.query.workspaceId === 'string' && req.query.workspaceId.trim()) ||
      undefined;

    if (!organizationId) {
      throw new ForbiddenError('Missing organizationId for real-time stream');
    }

    const membership = await prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: { organizationId, userId: payload.sub },
      },
    });

    if (!membership && !payload.isPlatformAdmin) {
      throw new ForbiddenError('You are not authorized to subscribe to this tenant event stream');
    }

    if (workspaceId) {
      const ws = await prisma.workspace.findFirst({
        where: { id: workspaceId, organizationId, deletedAt: null },
        select: { id: true },
      });
      if (!ws) {
        throw new ForbiddenError('Workspace does not belong to the active organization');
      }
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const writeEvent = (eventName: string, data: unknown) => {
      res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    writeEvent('connected', {
      organizationId,
      workspaceId: workspaceId ?? null,
      connectedAt: new Date().toISOString(),
    });

    const unsubscribe = realtimeBus.subscribe(organizationId, workspaceId, (event) => {
      writeEvent(event.type, event);
    });

    const heartbeat = setInterval(() => {
      res.write(': keepalive\n\n');
    }, 25_000);

    req.on('close', () => {
      clearInterval(heartbeat);
      unsubscribe();
      res.end();
    });
  } catch (err) {
    next(err);
  }
});
