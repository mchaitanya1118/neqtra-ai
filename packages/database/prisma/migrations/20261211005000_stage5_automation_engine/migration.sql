-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ExecutionStatus" ADD VALUE 'WAITING';
ALTER TYPE "ExecutionStatus" ADD VALUE 'AWAITING_APPROVAL';

-- AlterTable
ALTER TABLE "Workflow" ADD COLUMN     "activeVersionId" UUID,
ADD COLUMN     "createdById" UUID,
ADD COLUMN     "lastExecutedAt" TIMESTAMP(3),
ADD COLUMN     "successfulExecutions" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "totalExecutions" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "WorkflowExecution" ADD COLUMN     "cancelledAt" TIMESTAMP(3),
ADD COLUMN     "contextData" JSONB,
ADD COLUMN     "currentNodeKey" TEXT,
ADD COLUMN     "durationMs" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "idempotencyKey" TEXT,
ADD COLUMN     "organizationId" UUID,
ADD COLUMN     "triggerEvent" TEXT,
ADD COLUMN     "versionId" UUID,
ADD COLUMN     "workspaceId" UUID;

-- CreateTable
CREATE TABLE "WorkflowVersion" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "workflowId" UUID NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "definition" JSONB NOT NULL,
    "publishedById" UUID,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkflowVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkflowConnection" (
    "id" UUID NOT NULL,
    "workflowId" UUID NOT NULL,
    "sourceNodeKey" TEXT NOT NULL,
    "targetNodeKey" TEXT NOT NULL,
    "sourceHandle" TEXT,
    "label" TEXT,
    "conditionBranch" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkflowConnection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkflowNodeExecution" (
    "id" UUID NOT NULL,
    "executionId" UUID NOT NULL,
    "nodeKey" TEXT NOT NULL,
    "nodeType" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "status" "ExecutionStatus" NOT NULL DEFAULT 'PENDING',
    "inputData" JSONB,
    "outputData" JSONB,
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "durationMs" INTEGER NOT NULL DEFAULT 0,
    "errorMessage" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "WorkflowNodeExecution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkflowSchedule" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "workflowId" UUID NOT NULL,
    "executionId" UUID NOT NULL,
    "nextNodeKey" TEXT NOT NULL,
    "resumeAt" TIMESTAMP(3) NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "businessHoursOnly" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkflowSchedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkflowApproval" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "executionId" UUID NOT NULL,
    "nodeKey" TEXT NOT NULL,
    "actionSummary" TEXT NOT NULL,
    "proposedPayload" JSONB NOT NULL,
    "editedPayload" JSONB,
    "status" "ApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "timeoutPolicy" TEXT NOT NULL DEFAULT 'REMAIN_PAUSED',
    "approverId" UUID,
    "comment" TEXT,
    "expiresAt" TIMESTAMP(3),
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkflowApproval_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkflowSequence" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" "WorkflowStatus" NOT NULL DEFAULT 'DRAFT',
    "stopOnReply" BOOLEAN NOT NULL DEFAULT true,
    "stopOnMeeting" BOOLEAN NOT NULL DEFAULT true,
    "respectOptOut" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkflowSequence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkflowSequenceStep" (
    "id" UUID NOT NULL,
    "sequenceId" UUID NOT NULL,
    "stepOrder" INTEGER NOT NULL,
    "delayDays" INTEGER NOT NULL DEFAULT 0,
    "channel" TEXT NOT NULL DEFAULT 'email',
    "subject" TEXT,
    "bodyTemplate" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkflowSequenceStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkflowEnrollment" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "sequenceId" UUID NOT NULL,
    "contactId" UUID NOT NULL,
    "leadId" UUID,
    "currentStep" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "stopReason" TEXT,
    "nextRunAt" TIMESTAMP(3),
    "enrolledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "WorkflowEnrollment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WorkflowVersion_organizationId_workflowId_idx" ON "WorkflowVersion"("organizationId", "workflowId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkflowVersion_workflowId_versionNumber_key" ON "WorkflowVersion"("workflowId", "versionNumber");

-- CreateIndex
CREATE INDEX "WorkflowConnection_workflowId_idx" ON "WorkflowConnection"("workflowId");

-- CreateIndex
CREATE INDEX "WorkflowNodeExecution_executionId_startedAt_idx" ON "WorkflowNodeExecution"("executionId", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "WorkflowNodeExecution_executionId_nodeKey_key" ON "WorkflowNodeExecution"("executionId", "nodeKey");

-- CreateIndex
CREATE INDEX "WorkflowSchedule_status_resumeAt_idx" ON "WorkflowSchedule"("status", "resumeAt");

-- CreateIndex
CREATE INDEX "WorkflowSchedule_organizationId_workspaceId_idx" ON "WorkflowSchedule"("organizationId", "workspaceId");

-- CreateIndex
CREATE INDEX "WorkflowApproval_organizationId_workspaceId_status_idx" ON "WorkflowApproval"("organizationId", "workspaceId", "status");

-- CreateIndex
CREATE INDEX "WorkflowSequence_organizationId_workspaceId_status_idx" ON "WorkflowSequence"("organizationId", "workspaceId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "WorkflowSequenceStep_sequenceId_stepOrder_key" ON "WorkflowSequenceStep"("sequenceId", "stepOrder");

-- CreateIndex
CREATE INDEX "WorkflowEnrollment_organizationId_workspaceId_status_idx" ON "WorkflowEnrollment"("organizationId", "workspaceId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "WorkflowEnrollment_sequenceId_contactId_key" ON "WorkflowEnrollment"("sequenceId", "contactId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkflowExecution_idempotencyKey_key" ON "WorkflowExecution"("idempotencyKey");

-- CreateIndex
CREATE INDEX "WorkflowExecution_organizationId_workspaceId_status_idx" ON "WorkflowExecution"("organizationId", "workspaceId", "status");

-- AddForeignKey
ALTER TABLE "WorkflowVersion" ADD CONSTRAINT "WorkflowVersion_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES "Workflow"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkflowConnection" ADD CONSTRAINT "WorkflowConnection_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES "Workflow"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkflowExecution" ADD CONSTRAINT "WorkflowExecution_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "WorkflowVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkflowNodeExecution" ADD CONSTRAINT "WorkflowNodeExecution_executionId_fkey" FOREIGN KEY ("executionId") REFERENCES "WorkflowExecution"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkflowSchedule" ADD CONSTRAINT "WorkflowSchedule_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES "Workflow"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkflowSchedule" ADD CONSTRAINT "WorkflowSchedule_executionId_fkey" FOREIGN KEY ("executionId") REFERENCES "WorkflowExecution"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkflowApproval" ADD CONSTRAINT "WorkflowApproval_executionId_fkey" FOREIGN KEY ("executionId") REFERENCES "WorkflowExecution"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkflowSequenceStep" ADD CONSTRAINT "WorkflowSequenceStep_sequenceId_fkey" FOREIGN KEY ("sequenceId") REFERENCES "WorkflowSequence"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkflowEnrollment" ADD CONSTRAINT "WorkflowEnrollment_sequenceId_fkey" FOREIGN KEY ("sequenceId") REFERENCES "WorkflowSequence"("id") ON DELETE CASCADE ON UPDATE CASCADE;
