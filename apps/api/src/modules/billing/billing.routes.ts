import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { prisma, type BillingProvider, type Prisma } from '@neqtra/database';
import { AppError, NotFoundError } from '@neqtra/shared';
import {
  requireAuth,
  requirePermission,
  requireTenantContext,
  type AuthenticatedRequest,
} from '../../middleware/auth.js';

export const billingRouter = Router();

/**
 * Cryptographic HMAC-SHA256 verification for Razorpay webhooks.
 */
function verifyRazorpaySignature(payload: string, signature: string, secret: string): boolean {
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(signature, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Cryptographic HMAC-SHA256 verification for Stripe webhooks (t=<ts>,v1=<sig>).
 */
function verifyStripeSignature(payload: string, header: string, secret: string): boolean {
  const parts = Object.fromEntries(
    header.split(',').map((kv) => {
      const [k, v] = kv.trim().split('=');
      return [k, v];
    })
  );
  if (!parts.t || !parts.v1) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${parts.t}.${payload}`)
    .digest('hex');
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(parts.v1, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// ============================================================================
// PUBLIC CRYPTOGRAPHICALLY-VERIFIED PAYMENT WEBHOOKS (IDEMPOTENT)
// ============================================================================

async function processVerifiedBillingEvent(input: {
  provider: BillingProvider;
  externalEventId: string;
  eventType: string;
  organizationId?: string;
  planCode?: string;
  amountCents?: number;
  currency?: string;
  externalPaymentId?: string;
  payload: Record<string, unknown>;
}) {
  const existing = await prisma.billingWebhookEvent.findUnique({
    where: { externalEventId: input.externalEventId },
  });
  if (existing) {
    return { duplicate: true, eventId: existing.id };
  }

  const savedEvent = await prisma.billingWebhookEvent.create({
    data: {
      provider: input.provider,
      externalEventId: input.externalEventId,
      eventType: input.eventType,
      verified: true,
      payload: input.payload as Prisma.InputJsonValue,
      processedAt: new Date(),
    },
  });

  if (input.organizationId) {
    const org = await prisma.organization.findUnique({ where: { id: input.organizationId } });
    if (org) {
      if (
        input.eventType === 'invoice.paid' ||
        input.eventType === 'subscription.activated' ||
        input.eventType === 'payment.captured'
      ) {
        const targetPlan = input.planCode
          ? await prisma.plan.findUnique({ where: { code: input.planCode } })
          : null;

        await prisma.$transaction(async (tx) => {
          const existingSub = await tx.subscription.findUnique({
            where: { organizationId: org.id },
          });
          if (existingSub) {
            await tx.subscription.update({
              where: { id: existingSub.id },
              data: {
                status: 'ACTIVE',
                provider: input.provider,
                ...(targetPlan ? { planId: targetPlan.id, creditsRemaining: targetPlan.monthlyAiCredits } : {}),
                currentPeriodStart: new Date(),
                currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
              },
            });
          }
          await tx.organization.update({
            where: { id: org.id },
            data: { status: 'ACTIVE' },
          });

          if (input.amountCents && input.externalPaymentId) {
            await tx.paymentTransaction.upsert({
              where: { externalPaymentId: input.externalPaymentId },
              update: { status: 'PAID', paidAt: new Date() },
              create: {
                organizationId: org.id,
                provider: input.provider,
                externalPaymentId: input.externalPaymentId,
                amountCents: input.amountCents,
                currency: input.currency ?? 'USD',
                status: 'PAID',
                paidAt: new Date(),
              },
            });
            await tx.invoice.upsert({
              where: { externalInvoiceId: input.externalPaymentId },
              update: { status: 'PAID', paidAt: new Date() },
              create: {
                organizationId: org.id,
                provider: input.provider,
                externalInvoiceId: input.externalPaymentId,
                amountCents: input.amountCents,
                currency: input.currency ?? 'USD',
                status: 'PAID',
                paidAt: new Date(),
              },
            });
          }

          await tx.auditLog.create({
            data: {
              organizationId: org.id,
              action: 'BILLING_SUBSCRIPTION_ACTIVATED',
              resource: 'Subscription',
              details: { provider: input.provider, eventType: input.eventType },
            },
          });
        });
      } else if (
        input.eventType === 'invoice.payment_failed' ||
        input.eventType === 'payment.failed'
      ) {
        await prisma.subscription.updateMany({
          where: { organizationId: org.id },
          data: {
            status: 'PAST_DUE',
            gracePeriodEndsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          },
        });
      }
    }
  }

  return { duplicate: false, eventId: savedEvent.id };
}

billingRouter.post('/webhooks/stripe', async (req, res, next) => {
  try {
    const secret = process.env.STRIPE_WEBHOOK_SECRET || 'whsec_test_stripe_secret';
    const sig = req.headers['stripe-signature'];
    const rawStr = JSON.stringify(req.body ?? {});

    if (typeof sig !== 'string' || !verifyStripeSignature(rawStr, sig, secret)) {
      throw new AppError(401, 'INVALID_STRIPE_SIGNATURE', 'Invalid Stripe webhook signature');
    }

    const body = req.body as {
      id?: string;
      type?: string;
      data?: {
        object?: {
          id?: string;
          amount_paid?: number;
          currency?: string;
          metadata?: { organizationId?: string; planCode?: string };
        };
      };
    };

    const result = await processVerifiedBillingEvent({
      provider: 'STRIPE',
      externalEventId: body.id ?? crypto.randomUUID(),
      eventType: body.type ?? 'unknown',
      organizationId: body.data?.object?.metadata?.organizationId,
      planCode: body.data?.object?.metadata?.planCode,
      amountCents: body.data?.object?.amount_paid,
      currency: body.data?.object?.currency?.toUpperCase(),
      externalPaymentId: body.data?.object?.id,
      payload: req.body as Record<string, unknown>,
    });

    res.status(result.duplicate ? 200 : 201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

billingRouter.post('/webhooks/razorpay', async (req, res, next) => {
  try {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET || 'whsec_test_razorpay_secret';
    const sig = req.headers['x-razorpay-signature'];
    const rawStr = JSON.stringify(req.body ?? {});

    if (typeof sig !== 'string' || !verifyRazorpaySignature(rawStr, sig, secret)) {
      throw new AppError(401, 'INVALID_RAZORPAY_SIGNATURE', 'Invalid Razorpay webhook signature');
    }

    const body = req.body as {
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            amount?: number;
            currency?: string;
            notes?: { organizationId?: string; planCode?: string };
          };
        };
      };
    };

    const entity = body.payload?.payment?.entity;
    const eventId =
      (typeof req.headers['x-razorpay-event-id'] === 'string' &&
        req.headers['x-razorpay-event-id']) ||
      `rzp_${entity?.id ?? crypto.randomUUID()}`;

    const result = await processVerifiedBillingEvent({
      provider: 'RAZORPAY',
      externalEventId: eventId,
      eventType: body.event ?? 'unknown',
      organizationId: entity?.notes?.organizationId,
      planCode: entity?.notes?.planCode,
      amountCents: entity?.amount,
      currency: entity?.currency?.toUpperCase(),
      externalPaymentId: entity?.id,
      payload: req.body as Record<string, unknown>,
    });

    res.status(result.duplicate ? 200 : 201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// AUTHENTICATED TENANT BILLING ENDPOINTS
// ============================================================================

billingRouter.use(requireAuth, requireTenantContext);

billingRouter.get('/plans', async (_req, res, next) => {
  try {
    const plans = await prisma.plan.findMany({
      where: { isActive: true },
      orderBy: { monthlyPriceCents: 'asc' },
    });
    res.json({ success: true, data: plans });
  } catch (err) {
    next(err);
  }
});

billingRouter.get(
  '/subscription',
  requirePermission('org:read'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const sub = await prisma.subscription.findUnique({
        where: { organizationId: req.tenant!.organizationId },
        include: { plan: true },
      });
      res.json({ success: true, data: sub });
    } catch (err) {
      next(err);
    }
  }
);

billingRouter.get(
  '/invoices',
  requirePermission('org:billing'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const invoices = await prisma.invoice.findMany({
        where: { organizationId: req.tenant!.organizationId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });
      res.json({ success: true, data: invoices });
    } catch (err) {
      next(err);
    }
  }
);

billingRouter.get(
  '/payments',
  requirePermission('org:billing'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const payments = await prisma.paymentTransaction.findMany({
        where: { organizationId: req.tenant!.organizationId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });
      res.json({ success: true, data: payments });
    } catch (err) {
      next(err);
    }
  }
);

billingRouter.post(
  '/checkout',
  requirePermission('org:billing'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const input = z
        .object({
          planCode: z.string().min(1),
          provider: z.enum(['STRIPE', 'RAZORPAY']).default('STRIPE'),
        })
        .parse(req.body);

      const plan = await prisma.plan.findUnique({ where: { code: input.planCode } });
      if (!plan) throw new NotFoundError('Plan');

      if (input.provider === 'STRIPE' && !process.env.STRIPE_SECRET_KEY) {
        throw new AppError(
          422,
          'BILLING_PROVIDER_NOT_CONFIGURED',
          'STRIPE_SECRET_KEY is not configured in server environment. Paid subscriptions cannot be activated without verified Stripe credentials.'
        );
      }
      if (
        input.provider === 'RAZORPAY' &&
        (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET)
      ) {
        throw new AppError(
          422,
          'BILLING_PROVIDER_NOT_CONFIGURED',
          'RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not configured in server environment.'
        );
      }

      res.json({
        success: true,
        data: {
          provider: input.provider,
          planCode: plan.code,
          status: 'CHECKOUT_READY',
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

billingRouter.post(
  '/cancel',
  requirePermission('org:billing'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const sub = await prisma.subscription.findUnique({
        where: { organizationId: req.tenant!.organizationId },
      });
      if (!sub) throw new NotFoundError('Subscription');

      const updated = await prisma.subscription.update({
        where: { id: sub.id },
        data: { status: 'CANCELLED', cancelledAt: new Date() },
      });

      await prisma.auditLog.create({
        data: {
          organizationId: req.tenant!.organizationId,
          userId: req.auth!.userId,
          action: 'SUBSCRIPTION_CANCELLED',
          resource: 'Subscription',
          resourceId: sub.id,
        },
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);
