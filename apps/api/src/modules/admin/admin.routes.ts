import { Router } from 'express';
import { z } from 'zod';
import { prisma, type Prisma } from '@neqtra/database';
import { NotFoundError } from '@neqtra/shared';
import {
  requireAuth,
  requirePlatformAdmin,
  type AuthenticatedRequest,
} from '../../middleware/auth.js';

export const adminRouter = Router();

// Strictly protected: ONLY Platform Super Admins can access /api/v1/admin/*
adminRouter.use(requireAuth, requirePlatformAdmin);

adminRouter.get('/overview', async (_req, res, next) => {
  try {
    const [
      totalTenants,
      activeTenants,
      trialTenants,
      suspendedTenants,
      totalUsers,
      activeSubs,
      aiUsage,
      workflowExecutions,
    ] = await Promise.all([
      prisma.organization.count({ where: { deletedAt: null } }),
      prisma.organization.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
      prisma.organization.count({ where: { deletedAt: null, status: 'TRIAL' } }),
      prisma.organization.count({ where: { deletedAt: null, status: 'SUSPENDED' } }),
      prisma.user.count({ where: { deletedAt: null } }),
      prisma.subscription.findMany({
        where: { status: 'ACTIVE' },
        include: { plan: { select: { monthlyPriceCents: true } } },
      }),
      prisma.aIUsageRecord.aggregate({
        _count: { id: true },
        _sum: { estimatedCostUsd: true, inputTokens: true, outputTokens: true },
      }),
      prisma.workflowExecution.count(),
    ]);

    const mrrCents = activeSubs.reduce((sum, s) => sum + s.plan.monthlyPriceCents, 0);
    const arrCents = mrrCents * 12;

    res.json({
      success: true,
      data: {
        totalTenants,
        activeTenants,
        payingTenants: activeSubs.length,
        trialTenants,
        suspendedTenants,
        totalUsers,
        mrrCents,
        arrCents,
        aiRequests: aiUsage._count.id,
        estimatedAiCostUsd: Number((aiUsage._sum.estimatedCostUsd ?? 0).toFixed(4)),
        workflowExecutions,
      },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/tenants', async (_req, res, next) => {
  try {
    const tenants = await prisma.organization.findMany({
      where: { deletedAt: null },
      include: {
        subscription: { include: { plan: true } },
        _count: { select: { members: true, workspaces: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ success: true, data: tenants });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/tenants/:id/suspend', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { reason } = z.object({ reason: z.string().trim().min(3).max(500) }).parse(req.body);
    const org = await prisma.organization.findUnique({ where: { id: String(req.params.id) } });
    if (!org) throw new NotFoundError('Organization');

    const updated = await prisma.organization.update({
      where: { id: org.id },
      data: { status: 'SUSPENDED' },
    });

    await prisma.auditLog.create({
      data: {
        organizationId: org.id,
        userId: req.auth!.userId,
        action: 'TENANT_SUSPENDED',
        resource: 'Organization',
        resourceId: org.id,
        details: { reason },
      },
    });

    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/tenants/:id/reactivate', async (req: AuthenticatedRequest, res, next) => {
  try {
    const org = await prisma.organization.findUnique({ where: { id: String(req.params.id) } });
    if (!org) throw new NotFoundError('Organization');

    const updated = await prisma.organization.update({
      where: { id: org.id },
      data: { status: 'ACTIVE' },
    });

    await prisma.auditLog.create({
      data: {
        organizationId: org.id,
        userId: req.auth!.userId,
        action: 'TENANT_REACTIVATED',
        resource: 'Organization',
        resourceId: org.id,
      },
    });

    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/plans', async (_req, res, next) => {
  try {
    const plans = await prisma.plan.findMany({ orderBy: { monthlyPriceCents: 'asc' } });
    res.json({ success: true, data: plans });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/plans', async (req, res, next) => {
  try {
    const input = z
      .object({
        code: z.string().trim().min(2).max(40),
        name: z.string().trim().min(2).max(80),
        description: z.string().optional(),
        monthlyPriceCents: z.coerce.number().int().min(0),
        yearlyPriceCents: z.coerce.number().int().min(0),
        maxUsers: z.coerce.number().int().min(1).default(10),
        maxWorkspaces: z.coerce.number().int().min(1).default(3),
        maxAgents: z.coerce.number().int().min(1).default(5),
        maxActiveWorkflows: z.coerce.number().int().min(1).default(20),
        monthlyExecutions: z.coerce.number().int().min(100).default(5000),
        monthlyAiCredits: z.coerce.number().int().min(100).default(5000),
        features: z.record(z.unknown()).default({}),
      })
      .parse(req.body);

    const plan = await prisma.plan.create({
      data: { ...input, features: input.features as Prisma.InputJsonValue },
    });
    res.status(201).json({ success: true, data: plan });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/audit-logs', async (_req, res, next) => {
  try {
    const logs = await prisma.auditLog.findMany({
      include: {
        user: { select: { email: true, fullName: true } },
        organization: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ success: true, data: logs });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/feature-flags', async (_req, res, next) => {
  try {
    const flags = await prisma.featureFlag.findMany({ orderBy: { key: 'asc' } });
    res.json({ success: true, data: flags });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/feature-flags', async (req, res, next) => {
  try {
    const input = z
      .object({
        key: z.string().trim().min(2).max(80),
        enabled: z.boolean(),
        description: z.string().optional(),
      })
      .parse(req.body);

    const existing = await prisma.featureFlag.findFirst({
      where: { organizationId: null, key: input.key },
    });
    const flag = existing
      ? await prisma.featureFlag.update({ where: { id: existing.id }, data: input })
      : await prisma.featureFlag.create({ data: { organizationId: null, ...input } });

    res.json({ success: true, data: flag });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/system-health', async (_req, res, next) => {
  try {
    const start = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    const dbLatencyMs = Date.now() - start;
    const mem = process.memoryUsage();

    res.json({
      success: true,
      data: {
        status: 'healthy',
        database: { status: 'connected', latencyMs: dbLatencyMs },
        process: {
          uptimeSec: Math.round(process.uptime()),
          rssMb: Math.round(mem.rss / 1024 / 1024),
          heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
          nodeVersion: process.version,
        },
        timestamp: new Date().toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});
