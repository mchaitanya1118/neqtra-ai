# Neqtra AI — Stage 6 Analytics, Billing & Testing Reference

## Metric Definitions (Strictly Separated)
- **CRM Closed-Won Value:** Sum of `Lead.dealValueCents` on leads in stages where `isWon = true`. Never merged with collected cash or SaaS MRR.
- **Weighted Pipeline Forecast (Estimate):** `sum(dealValueCents * stage.probability / 100)` across open stages. Explicitly labeled as an estimate.
- **Subscription MRR:** Normalized monthly recurring value of `Subscription` records with `status = ACTIVE`.
- **ARR:** `MRR * 12`.
- **Cash Collected:** Sum of `PaymentTransaction.amountCents` with `status = PAID` verified server-side via Stripe/Razorpay webhooks.

## Billing Webhooks & Security
- **Stripe:** `POST /api/v1/billing/webhooks/stripe` — verifies `stripe-signature` HMAC-SHA256 using `STRIPE_WEBHOOK_SECRET`, deduplicates via `BillingWebhookEvent.externalEventId`.
- **Razorpay:** `POST /api/v1/billing/webhooks/razorpay` — verifies `x-razorpay-signature` HMAC-SHA256 using `RAZORPAY_WEBHOOK_SECRET`, deduplicates via `BillingWebhookEvent.externalEventId`.
- Never activates paid subscriptions on browser success alone.

## Test Results (`NODE_ENV=test npm --workspace=@neqtra/api run test`)
- **6 test files passed · 35 / 35 tests passed** against live PostgreSQL 16 (`stage1`: 8, `stage2`: 6, `stage3`: 6, `stage4`: 6, `stage5`: 5, `stage6`: 4).
