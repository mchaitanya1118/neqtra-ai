import { Router } from 'express';
import { prisma } from '@neqtra/database';
import { NotFoundError } from '@neqtra/shared';
import {
  requireAuth,
  requireTenantContext,
  type AuthenticatedRequest,
} from '../../middleware/auth.js';

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth, requireTenantContext);

notificationsRouter.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const notifications = await prisma.notification.findMany({
      where: {
        organizationId: req.tenant!.organizationId,
        userId: req.auth!.userId,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json({ success: true, data: notifications });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post('/:id/read', async (req: AuthenticatedRequest, res, next) => {
  try {
    const existing = await prisma.notification.findFirst({
      where: {
        id: String(req.params.id),
        organizationId: req.tenant!.organizationId,
        userId: req.auth!.userId,
      },
    });
    if (!existing) throw new NotFoundError('Notification');
    const updated = await prisma.notification.update({
      where: { id: existing.id },
      data: { readAt: new Date() },
    });
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post('/read-all', async (req: AuthenticatedRequest, res, next) => {
  try {
    const result = await prisma.notification.updateMany({
      where: {
        organizationId: req.tenant!.organizationId,
        userId: req.auth!.userId,
        readAt: null,
      },
      data: { readAt: new Date() },
    });
    res.json({ success: true, data: { markedRead: result.count } });
  } catch (err) {
    next(err);
  }
});
