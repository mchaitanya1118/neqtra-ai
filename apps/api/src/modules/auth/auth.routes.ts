import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@neqtra/database';
import {
  ConflictError,
  UnauthorizedError,
  hashPassword,
  sha256,
  slugify,
  verifyPassword,
} from '@neqtra/shared';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../../lib/jwt.js';
import { requireAuth, type AuthenticatedRequest } from '../../middleware/auth.js';

export const authRouter = Router();

const registerSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long'),
  fullName: z.string().trim().min(2).max(100),
  organizationName: z.string().trim().min(2).max(100).optional(),
  workspaceName: z.string().trim().min(2).max(100).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

const DEFAULT_PIPELINE_STAGES = [
  { name: 'New', position: 0, probability: 10, color: '#6B7280', isWon: false, isLost: false },
  { name: 'Contacted', position: 1, probability: 20, color: '#2563EB', isWon: false, isLost: false },
  { name: 'Engaged', position: 2, probability: 35, color: '#7C3AED', isWon: false, isLost: false },
  { name: 'Qualified', position: 3, probability: 50, color: '#0891B2', isWon: false, isLost: false },
  { name: 'Meeting Booked', position: 4, probability: 65, color: '#D97706', isWon: false, isLost: false },
  { name: 'Proposal Sent', position: 5, probability: 75, color: '#4F46E5', isWon: false, isLost: false },
  { name: 'Negotiation', position: 6, probability: 85, color: '#0D9488', isWon: false, isLost: false },
  { name: 'Won', position: 7, probability: 100, color: '#059669', isWon: true, isLost: false },
  { name: 'Lost', position: 8, probability: 0, color: '#DC2626', isWon: false, isLost: true },
];

async function buildAuthUserDTO(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      fullName: true,
      avatarUrl: true,
      isPlatformAdmin: true,
      memberships: {
        where: { organization: { deletedAt: null } },
        include: {
          organization: {
            select: {
              id: true,
              name: true,
              slug: true,
              status: true,
              workspaces: {
                where: { deletedAt: null },
                orderBy: { createdAt: 'asc' },
                select: { id: true, name: true, slug: true, timezone: true },
              },
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl,
    isPlatformAdmin: user.isPlatformAdmin,
    organizations: user.memberships.map((m) => ({
      id: m.organization.id,
      name: m.organization.name,
      slug: m.organization.slug,
      role: m.role,
      status: m.organization.status,
      workspaces: m.organization.workspaces,
    })),
  };
}

async function issueSessionTokens(
  user: { id: string; email: string; isPlatformAdmin: boolean },
  meta: { userAgent?: string; ipAddress?: string }
) {
  const jti = crypto.randomUUID();
  const accessToken = signAccessToken({
    sub: user.id,
    email: user.email,
    isPlatformAdmin: user.isPlatformAdmin,
  });
  const refreshToken = signRefreshToken({ sub: user.id, jti });

  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: sha256(refreshToken),
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
      expiresAt,
    },
  });

  return { accessToken, refreshToken };
}

authRouter.post('/register', async (req, res, next) => {
  try {
    const input = registerSchema.parse(req.body);

    const existing = await prisma.user.findUnique({ where: { email: input.email } });
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await hashPassword(input.password);
    const orgName = input.organizationName ?? `${input.fullName}'s Organization`;
    const baseSlug = slugify(orgName) || 'org';
    const uniqueSlug = `${baseSlug}-${crypto.randomBytes(3).toString('hex')}`;
    const workspaceName = input.workspaceName ?? 'Primary Sales Workspace';

    const starterPlan = await prisma.plan.findUnique({ where: { code: 'starter' } });

    const createdUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: input.email,
          passwordHash,
          fullName: input.fullName,
          lastLoginAt: new Date(),
        },
      });

      const org = await tx.organization.create({
        data: {
          name: orgName,
          slug: uniqueSlug,
          billingEmail: input.email,
          status: 'TRIAL',
        },
      });

      await tx.organizationMember.create({
        data: {
          organizationId: org.id,
          userId: user.id,
          role: 'ORG_OWNER',
        },
      });

      const workspace = await tx.workspace.create({
        data: {
          organizationId: org.id,
          name: workspaceName,
          slug: slugify(workspaceName) || 'primary',
          timezone: 'UTC',
        },
      });

      await tx.pipeline.create({
        data: {
          organizationId: org.id,
          workspaceId: workspace.id,
          name: 'Default Sales Pipeline',
          isDefault: true,
          stages: {
            create: DEFAULT_PIPELINE_STAGES,
          },
        },
      });

      if (starterPlan) {
        await tx.subscription.create({
          data: {
            organizationId: org.id,
            planId: starterPlan.id,
            status: 'TRIALING',
            creditsRemaining: starterPlan.monthlyAiCredits,
            currentPeriodEnd: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
          },
        });
      }

      await tx.auditLog.create({
        data: {
          organizationId: org.id,
          userId: user.id,
          action: 'USER_REGISTERED',
          resource: 'User',
          resourceId: user.id,
          ipAddress: req.ip,
          userAgent: req.headers['user-agent'],
        },
      });

      return user;
    });

    const tokens = await issueSessionTokens(createdUser, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    const userDto = await buildAuthUserDTO(createdUser.id);

    res.status(201).json({
      success: true,
      data: {
        user: userDto,
        ...tokens,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const input = loginSchema.parse(req.body);
    const user = await prisma.user.findFirst({
      where: { email: input.email, deletedAt: null },
    });

    if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
      throw new UnauthorizedError('Invalid email or password');
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const tokens = await issueSessionTokens(user, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    const userDto = await buildAuthUserDTO(user.id);

    res.json({
      success: true,
      data: {
        user: userDto,
        ...tokens,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const { refreshToken } = refreshSchema.parse(req.body);
    const payload = verifyRefreshToken(refreshToken);
    const tokenHash = sha256(refreshToken);

    const stored = await prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new UnauthorizedError('Refresh token is invalid or expired');
    }

    const user = await prisma.user.findFirst({
      where: { id: payload.sub, deletedAt: null },
      select: { id: true, email: true, isPlatformAdmin: true },
    });
    if (!user) {
      throw new UnauthorizedError('Account not found');
    }

    // Rotate refresh token
    await prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    const tokens = await issueSessionTokens(user, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });

    res.json({
      success: true,
      data: tokens,
    });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      next(err);
      return;
    }
    next(new UnauthorizedError('Invalid refresh token'));
  }
});

authRouter.post('/logout', async (req, res, next) => {
  try {
    const body = z.object({ refreshToken: z.string().optional() }).parse(req.body ?? {});
    if (body.refreshToken) {
      await prisma.refreshToken.updateMany({
        where: { tokenHash: sha256(body.refreshToken), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    res.json({ success: true, data: { loggedOut: true } });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const userDto = await buildAuthUserDTO(req.auth!.userId);
    res.json({ success: true, data: { user: userDto } });
  } catch (err) {
    next(err);
  }
});
