import type { NextFunction, Request, Response } from 'express';
import { prisma } from '@neqtra/database';
import { ForbiddenError, UnauthorizedError } from '@neqtra/shared';
import { hasPermission, type OrganizationRole, type Permission } from '@neqtra/types';
import { verifyAccessToken } from '../lib/jwt.js';

export interface AuthenticatedRequest extends Request {
  auth?: {
    userId: string;
    email: string;
    isPlatformAdmin: boolean;
  };
  tenant?: {
    organizationId: string;
    workspaceId?: string;
    role: OrganizationRole;
  };
}

export async function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      throw new UnauthorizedError('Missing Bearer authentication token');
    }

    const payload = verifyAccessToken(token);
    const user = await prisma.user.findFirst({
      where: { id: payload.sub, deletedAt: null },
      select: { id: true, email: true, isPlatformAdmin: true },
    });

    if (!user) {
      throw new UnauthorizedError('Account not found or deactivated');
    }

    req.auth = {
      userId: user.id,
      email: user.email,
      isPlatformAdmin: user.isPlatformAdmin,
    };

    next();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      next(err);
      return;
    }
    next(new UnauthorizedError('Invalid or expired authentication token'));
  }
}

/**
 * Resolves and verifies tenant membership strictly against OrganizationMember.
 * Prevents cross-tenant access by verifying organizationId (and optional workspaceId)
 * before any downstream route handler executes.
 */
export async function requireTenantContext(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.auth) {
      throw new UnauthorizedError();
    }

    const orgIdHeader = req.headers['x-organization-id'];
    const workspaceIdHeader = req.headers['x-workspace-id'];
    const organizationId =
      (typeof orgIdHeader === 'string' && orgIdHeader.trim()) ||
      (typeof req.params.orgId === 'string' && req.params.orgId.trim()) ||
      undefined;
    const workspaceId =
      (typeof workspaceIdHeader === 'string' && workspaceIdHeader.trim()) ||
      (typeof req.query.workspaceId === 'string' && req.query.workspaceId.trim()) ||
      undefined;

    if (!organizationId) {
      throw new ForbiddenError('Missing X-Organization-Id tenant context header');
    }

    const membership = await prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId,
          userId: req.auth.userId,
        },
      },
      include: {
        organization: { select: { id: true, status: true, deletedAt: true } },
      },
    });

    if (!membership || membership.organization.deletedAt) {
      if (!req.auth.isPlatformAdmin) {
        throw new ForbiddenError('You do not have access to this organization');
      }
    }

    if (membership?.organization.status === 'SUSPENDED' && !req.auth.isPlatformAdmin) {
      throw new ForbiddenError('Organization is suspended');
    }

    if (workspaceId) {
      const workspace = await prisma.workspace.findFirst({
        where: { id: workspaceId, organizationId, deletedAt: null },
        select: { id: true },
      });
      if (!workspace) {
        throw new ForbiddenError('Workspace does not belong to the active organization');
      }
    }

    req.tenant = {
      organizationId,
      workspaceId,
      role: (membership?.role ?? 'ORG_OWNER') as OrganizationRole,
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requirePermission(permission: Permission) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.auth || !req.tenant) {
      next(new UnauthorizedError('Tenant authentication context required'));
      return;
    }

    const allowed = hasPermission(req.tenant.role, permission, req.auth.isPlatformAdmin);
    if (!allowed) {
      next(new ForbiddenError(`Missing required permission: ${permission}`));
      return;
    }

    next();
  };
}

export function requirePlatformAdmin(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  if (!req.auth?.isPlatformAdmin) {
    next(new ForbiddenError('Platform Super Admin access required'));
    return;
  }
  next();
}
