import { Router } from 'express';
import { prisma } from '@neqtra/database';
import {
  requireAuth,
  requirePermission,
  requireTenantContext,
  type AuthenticatedRequest,
} from '../../middleware/auth.js';

export const analyticsRouter = Router();

analyticsRouter.use(requireAuth, requireTenantContext);

/**
 * GET /api/v1/analytics/dashboard
 * All metrics are calculated exclusively from real PostgreSQL database records
 * scoped strictly to the authenticated tenant (organizationId + optional workspaceId).
 */
analyticsRouter.get(
  '/dashboard',
  requirePermission('analytics:read'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const { organizationId, workspaceId } = req.tenant!;
      const daysParam = Number(req.query.days ?? 14);
      const days = Number.isFinite(daysParam) && daysParam > 0 && daysParam <= 90 ? daysParam : 14;

      const startOfToday = new Date();
      startOfToday.setUTCHours(0, 0, 0, 0);

      const rangeStart = new Date();
      rangeStart.setUTCDate(rangeStart.getUTCDate() - (days - 1));
      rangeStart.setUTCHours(0, 0, 0, 0);

      const tenantWhere = {
        organizationId,
        ...(workspaceId ? { workspaceId } : {}),
      };

      const [
        totalLeads,
        newLeadsToday,
        totalConversations,
        unreadConversations,
        aiRepliesSent,
        repliesAwaitingApproval,
        qualifiedLeads,
        meetingsBooked,
        activeAgents,
        recentConversations,
        conversationsForChannels,
        leadsInRange,
        aiMessagesInRange,
        meetingsInRange,
      ] = await Promise.all([
        prisma.lead.count({ where: { ...tenantWhere, deletedAt: null } }),
        prisma.lead.count({
          where: { ...tenantWhere, deletedAt: null, createdAt: { gte: startOfToday } },
        }),
        prisma.conversation.count({ where: tenantWhere }),
        prisma.conversation.count({ where: { ...tenantWhere, unreadCount: { gt: 0 } } }),
        prisma.message.count({
          where: {
            organizationId,
            ...(workspaceId ? { conversation: { workspaceId } } : {}),
            senderType: 'AI_AGENT',
            direction: 'OUTBOUND',
          },
        }),
        prisma.approvalRequest.count({
          where: { ...tenantWhere, status: 'PENDING' },
        }),
        prisma.lead.count({
          where: {
            ...tenantWhere,
            deletedAt: null,
            status: { in: ['Qualified', 'Meeting Booked', 'Proposal', 'Won'] },
          },
        }),
        prisma.meeting.count({
          where: {
            ...tenantWhere,
            status: { in: ['CONFIRMED', 'COMPLETED'] },
          },
        }),
        prisma.aIAgent.count({
          where: { ...tenantWhere, status: 'ACTIVE', deletedAt: null },
        }),
        prisma.conversation.findMany({
          where: tenantWhere,
          orderBy: [{ lastMessageAt: 'desc' }, { createdAt: 'desc' }],
          take: 6,
          include: {
            contact: {
              select: { firstName: true, lastName: true, email: true, company: true },
            },
          },
        }),
        prisma.conversation.findMany({
          where: tenantWhere,
          select: { channel: true, intent: true },
        }),
        prisma.lead.findMany({
          where: { ...tenantWhere, deletedAt: null, createdAt: { gte: rangeStart } },
          select: { createdAt: true },
        }),
        prisma.message.findMany({
          where: {
            organizationId,
            ...(workspaceId ? { conversation: { workspaceId } } : {}),
            senderType: 'AI_AGENT',
            createdAt: { gte: rangeStart },
          },
          select: { createdAt: true },
        }),
        prisma.meeting.findMany({
          where: { ...tenantWhere, createdAt: { gte: rangeStart } },
          select: { createdAt: true },
        }),
      ]);

      // Channel breakdown
      const channelMap = new Map<string, { total: number; positive: number }>();
      for (const conv of conversationsForChannels) {
        const entry = channelMap.get(conv.channel) ?? { total: 0, positive: 0 };
        entry.total += 1;
        if (conv.intent === 'INTERESTED' || conv.intent === 'MEETING_REQUEST') {
          entry.positive += 1;
        }
        channelMap.set(conv.channel, entry);
      }

      const channelBreakdown = Array.from(channelMap.entries()).map(([channel, stats]) => ({
        channel,
        conversations: stats.total,
        positiveRate: stats.total > 0 ? Math.round((stats.positive / stats.total) * 100) : 0,
      }));

      // Daily time series
      const dailyMap = new Map<string, { leads: number; aiReplies: number; meetings: number }>();
      for (let i = 0; i < days; i++) {
        const d = new Date(rangeStart);
        d.setUTCDate(rangeStart.getUTCDate() + i);
        const key = d.toISOString().slice(0, 10);
        dailyMap.set(key, { leads: 0, aiReplies: 0, meetings: 0 });
      }
      for (const l of leadsInRange) {
        const key = l.createdAt.toISOString().slice(0, 10);
        const bucket = dailyMap.get(key);
        if (bucket) bucket.leads += 1;
      }
      for (const m of aiMessagesInRange) {
        const key = m.createdAt.toISOString().slice(0, 10);
        const bucket = dailyMap.get(key);
        if (bucket) bucket.aiReplies += 1;
      }
      for (const mt of meetingsInRange) {
        const key = mt.createdAt.toISOString().slice(0, 10);
        const bucket = dailyMap.get(key);
        if (bucket) bucket.meetings += 1;
      }

      const dailyActivity = Array.from(dailyMap.entries()).map(([date, stats]) => ({
        date,
        ...stats,
      }));

      const conversionRate =
        totalLeads > 0 ? Number(((meetingsBooked / totalLeads) * 100).toFixed(1)) : 0;

      res.json({
        success: true,
        data: {
          totalLeads,
          newLeadsToday,
          totalConversations,
          unreadConversations,
          aiRepliesSent,
          repliesAwaitingApproval,
          qualifiedLeads,
          meetingsBooked,
          conversionRate,
          activeAgents,
          channelBreakdown,
          dailyActivity,
          recentConversations: recentConversations.map((c) => ({
            id: c.id,
            contactName: `${c.contact.firstName} ${c.contact.lastName ?? ''}`.trim(),
            contactEmail: c.contact.email,
            company: c.contact.company,
            channel: c.channel,
            status: c.status,
            intent: c.intent,
            lastMessageAt: c.lastMessageAt?.toISOString() ?? null,
            unreadCount: c.unreadCount,
          })),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);
