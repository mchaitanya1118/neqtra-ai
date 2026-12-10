# Neqtra AI — Stage 6 Architecture & Implementation Plan

1. **Database Migration (`20261211011000_stage6_analytics_billing_admin`):** Add `PaymentTransaction`, `BillingWebhookEvent`, `SavedReport`, `ReportExecution`, and `AttributionRecord`, plus extend `Plan` with `maxUsers`, `maxActiveWorkflows`, and `monthlyExecutions`.
2. **Backend Modules:**
   - `analytics.routes.ts`: Executive overview, 9-stage sales funnel + weighted forecast, lead & attribution intelligence, separated revenue intelligence (CRM vs Invoices vs Collected vs MRR/ARR), AI analytics, automation analytics, team analytics.
   - `usage.routes.ts`: Durable usage ledger, quota enforcement, 70%/85%/100% alert thresholds.
   - `billing.routes.ts`: Provider-independent Stripe + Razorpay adapter with strict HMAC-SHA256 webhook signature verification, idempotent webhook processing, and server-verified subscription activation.
   - `reports.routes.ts` & `apikeys.routes.ts`: Saved reports with tenant-scoped CSV export and SHA-256 hashed API keys.
   - `admin.routes.ts`: Platform Super Admin (`requirePlatformAdmin`) for tenants, suspend/reactivate with audit reason, plans, feature flags, audit logs, and live system health.
3. **Frontend Screens:** `/app/analytics`, `/app/billing`, `/app/api-keys`, and `/admin`.
