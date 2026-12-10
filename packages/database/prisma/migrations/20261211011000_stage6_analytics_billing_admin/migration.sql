-- AlterTable
ALTER TABLE "Plan" ADD COLUMN     "maxActiveWorkflows" INTEGER NOT NULL DEFAULT 5,
ADD COLUMN     "maxUsers" INTEGER NOT NULL DEFAULT 5,
ADD COLUMN     "monthlyExecutions" INTEGER NOT NULL DEFAULT 1000;

-- CreateTable
CREATE TABLE "PaymentTransaction" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "provider" "BillingProvider" NOT NULL,
    "externalPaymentId" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "status" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'SUBSCRIPTION',
    "failureReason" TEXT,
    "metadata" JSONB,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillingWebhookEvent" (
    "id" UUID NOT NULL,
    "provider" "BillingProvider" NOT NULL,
    "externalEventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "payload" JSONB NOT NULL,
    "processedAt" TIMESTAMP(3),
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BillingWebhookEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedReport" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "workspaceId" UUID,
    "createdById" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "reportType" TEXT NOT NULL,
    "config" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SavedReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReportExecution" (
    "id" UUID NOT NULL,
    "reportId" UUID NOT NULL,
    "status" "ExecutionStatus" NOT NULL DEFAULT 'COMPLETED',
    "rowCount" INTEGER NOT NULL DEFAULT 0,
    "resultData" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReportExecution_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PaymentTransaction_externalPaymentId_key" ON "PaymentTransaction"("externalPaymentId");

-- CreateIndex
CREATE INDEX "PaymentTransaction_organizationId_createdAt_idx" ON "PaymentTransaction"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "PaymentTransaction_status_idx" ON "PaymentTransaction"("status");

-- CreateIndex
CREATE UNIQUE INDEX "BillingWebhookEvent_externalEventId_key" ON "BillingWebhookEvent"("externalEventId");

-- CreateIndex
CREATE INDEX "BillingWebhookEvent_provider_createdAt_idx" ON "BillingWebhookEvent"("provider", "createdAt");

-- CreateIndex
CREATE INDEX "SavedReport_organizationId_createdAt_idx" ON "SavedReport"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "ReportExecution_reportId_createdAt_idx" ON "ReportExecution"("reportId", "createdAt");

-- AddForeignKey
ALTER TABLE "ReportExecution" ADD CONSTRAINT "ReportExecution_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "SavedReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;
