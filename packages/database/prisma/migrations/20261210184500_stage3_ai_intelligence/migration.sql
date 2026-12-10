-- AlterEnum
ALTER TYPE "AgentStatus" ADD VALUE 'TESTING';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "IntentCategory" ADD VALUE 'PARTNERSHIP_INQUIRY';
ALTER TYPE "IntentCategory" ADD VALUE 'TECHNICAL_QUESTION';

-- AlterEnum
ALTER TYPE "Priority" ADD VALUE 'CRITICAL';

-- AlterEnum
ALTER TYPE "Sentiment" ADD VALUE 'MIXED';

-- DropIndex
DROP INDEX "AIProvider_type_key";

-- AlterTable
ALTER TABLE "AIAgent" ADD COLUMN     "category" TEXT NOT NULL DEFAULT 'sales',
ADD COLUMN     "currentVersion" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "dailyBudgetUsd" DOUBLE PRECISION NOT NULL DEFAULT 10,
ADD COLUMN     "testedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "AIModel" ADD COLUMN     "maxOutputTokens" INTEGER NOT NULL DEFAULT 4096,
ADD COLUMN     "supportsEmbeddings" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "supportsTools" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "AIProvider" ADD COLUMN     "defaultModelKey" TEXT,
ADD COLUMN     "defaultTemperature" DOUBLE PRECISION NOT NULL DEFAULT 0.3,
ADD COLUMN     "encryptedApiKey" TEXT,
ADD COLUMN     "fallbackModelKey" TEXT,
ADD COLUMN     "lastError" TEXT,
ADD COLUMN     "lastTestedAt" TIMESTAMP(3),
ADD COLUMN     "maxTokensLimit" INTEGER NOT NULL DEFAULT 4096,
ADD COLUMN     "organizationId" UUID,
ADD COLUMN     "status" "ConnectionStatus" NOT NULL DEFAULT 'AWAITING_CREDENTIALS',
ADD COLUMN     "timeoutMs" INTEGER NOT NULL DEFAULT 30000;

-- AlterTable
ALTER TABLE "AgentConfiguration" ADD COLUMN     "communicationStyle" TEXT NOT NULL DEFAULT 'professional',
ADD COLUMN     "fallbackModelKey" TEXT,
ADD COLUMN     "maxMessageLength" INTEGER NOT NULL DEFAULT 1500,
ADD COLUMN     "maxOutputTokens" INTEGER NOT NULL DEFAULT 800,
ADD COLUMN     "temperature" DOUBLE PRECISION NOT NULL DEFAULT 0.3;

-- CreateTable
CREATE TABLE "AgentVersion" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "agentId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AIClassification" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "conversationId" UUID,
    "messageId" UUID,
    "intent" "IntentCategory" NOT NULL,
    "sentiment" "Sentiment" NOT NULL,
    "priority" "Priority" NOT NULL DEFAULT 'MEDIUM',
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    "entities" JSONB,
    "summary" TEXT NOT NULL,
    "recommendedAction" TEXT NOT NULL,
    "requiresHumanReview" BOOLEAN NOT NULL DEFAULT true,
    "providerType" "AIProviderType" NOT NULL,
    "modelKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AIClassification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadScoreHistory" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "leadId" UUID NOT NULL,
    "score" INTEGER NOT NULL,
    "band" TEXT NOT NULL,
    "breakdown" JSONB NOT NULL,
    "reason" TEXT NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0.7,
    "isManualOverride" BOOLEAN NOT NULL DEFAULT false,
    "actorId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeadScoreHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AIReplyDraft" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "conversationId" UUID NOT NULL,
    "agentId" UUID,
    "draftText" TEXT NOT NULL,
    "tone" TEXT NOT NULL DEFAULT 'professional',
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "citations" JSONB,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AIReplyDraft_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApprovalDecision" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "approvalRequestId" UUID NOT NULL,
    "decision" "ApprovalStatus" NOT NULL,
    "reviewerId" UUID NOT NULL,
    "editedText" TEXT,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApprovalDecision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AITool" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "inputSchema" JSONB NOT NULL,
    "outputSchema" JSONB NOT NULL,
    "requiredPermission" TEXT NOT NULL,
    "requiresApproval" BOOLEAN NOT NULL DEFAULT false,
    "rateLimitPerMin" INTEGER NOT NULL DEFAULT 30,
    "timeoutMs" INTEGER NOT NULL DEFAULT 10000,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AITool_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ToolExecution" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "toolId" UUID NOT NULL,
    "agentId" UUID,
    "actorId" UUID,
    "input" JSONB NOT NULL,
    "output" JSONB,
    "status" "ExecutionStatus" NOT NULL DEFAULT 'COMPLETED',
    "durationMs" INTEGER NOT NULL DEFAULT 0,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ToolExecution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PromptTemplate" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "workspaceId" UUID,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT,
    "activeVersion" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PromptTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PromptVersion" (
    "id" UUID NOT NULL,
    "templateId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "variables" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PromptVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentTestSession" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "agentId" UUID NOT NULL,
    "title" TEXT NOT NULL DEFAULT 'Playground Session',
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgentTestSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentTestMessage" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "classification" JSONB,
    "leadScore" JSONB,
    "tokenUsage" JSONB,
    "estimatedCostUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "safetyFlags" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentTestMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AIUsageRecord" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "workspaceId" UUID,
    "agentId" UUID,
    "userId" UUID,
    "providerType" "AIProviderType" NOT NULL,
    "modelKey" TEXT NOT NULL,
    "requestType" TEXT NOT NULL,
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "cachedTokens" INTEGER NOT NULL DEFAULT 0,
    "actualCostUsd" DOUBLE PRECISION,
    "estimatedCostUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "latencyMs" INTEGER NOT NULL DEFAULT 0,
    "success" BOOLEAN NOT NULL DEFAULT true,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AIUsageRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AIUsageBudget" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "workspaceId" UUID,
    "agentId" UUID,
    "dailyLimitUsd" DOUBLE PRECISION NOT NULL DEFAULT 25,
    "monthlyLimitUsd" DOUBLE PRECISION NOT NULL DEFAULT 500,
    "alertThreshold" DOUBLE PRECISION NOT NULL DEFAULT 0.8,
    "hardThrottle" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AIUsageBudget_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AIExecutionPolicy" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "agentId" UUID NOT NULL,
    "allowlistedTools" TEXT[] DEFAULT ARRAY['get_lead_details', 'search_knowledge', 'add_lead_note']::TEXT[],
    "confidenceThreshold" DOUBLE PRECISION NOT NULL DEFAULT 0.75,
    "suppressOnOptOut" BOOLEAN NOT NULL DEFAULT true,
    "escalateComplaints" BOOLEAN NOT NULL DEFAULT true,
    "maxAutonomousPerDay" INTEGER NOT NULL DEFAULT 50,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AIExecutionPolicy_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AgentVersion_organizationId_agentId_idx" ON "AgentVersion"("organizationId", "agentId");

-- CreateIndex
CREATE UNIQUE INDEX "AgentVersion_agentId_version_key" ON "AgentVersion"("agentId", "version");

-- CreateIndex
CREATE INDEX "AIClassification_organizationId_workspaceId_createdAt_idx" ON "AIClassification"("organizationId", "workspaceId", "createdAt");

-- CreateIndex
CREATE INDEX "AIClassification_conversationId_idx" ON "AIClassification"("conversationId");

-- CreateIndex
CREATE INDEX "LeadScoreHistory_organizationId_workspaceId_leadId_createdA_idx" ON "LeadScoreHistory"("organizationId", "workspaceId", "leadId", "createdAt");

-- CreateIndex
CREATE INDEX "AIReplyDraft_organizationId_workspaceId_conversationId_idx" ON "AIReplyDraft"("organizationId", "workspaceId", "conversationId");

-- CreateIndex
CREATE INDEX "ApprovalDecision_organizationId_approvalRequestId_idx" ON "ApprovalDecision"("organizationId", "approvalRequestId");

-- CreateIndex
CREATE UNIQUE INDEX "AITool_key_key" ON "AITool"("key");

-- CreateIndex
CREATE INDEX "ToolExecution_organizationId_workspaceId_createdAt_idx" ON "ToolExecution"("organizationId", "workspaceId", "createdAt");

-- CreateIndex
CREATE INDEX "PromptTemplate_organizationId_idx" ON "PromptTemplate"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "PromptVersion_templateId_version_key" ON "PromptVersion"("templateId", "version");

-- CreateIndex
CREATE INDEX "AgentTestSession_organizationId_agentId_createdAt_idx" ON "AgentTestSession"("organizationId", "agentId", "createdAt");

-- CreateIndex
CREATE INDEX "AgentTestMessage_sessionId_createdAt_idx" ON "AgentTestMessage"("sessionId", "createdAt");

-- CreateIndex
CREATE INDEX "AIUsageRecord_organizationId_createdAt_idx" ON "AIUsageRecord"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "AIUsageRecord_workspaceId_createdAt_idx" ON "AIUsageRecord"("workspaceId", "createdAt");

-- CreateIndex
CREATE INDEX "AIUsageRecord_agentId_createdAt_idx" ON "AIUsageRecord"("agentId", "createdAt");

-- CreateIndex
CREATE INDEX "AIUsageBudget_organizationId_workspaceId_idx" ON "AIUsageBudget"("organizationId", "workspaceId");

-- CreateIndex
CREATE INDEX "AIExecutionPolicy_organizationId_workspaceId_idx" ON "AIExecutionPolicy"("organizationId", "workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "AIExecutionPolicy_agentId_key" ON "AIExecutionPolicy"("agentId");

-- CreateIndex
CREATE INDEX "AIProvider_organizationId_idx" ON "AIProvider"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "AIProvider_organizationId_type_key" ON "AIProvider"("organizationId", "type");

-- AddForeignKey
ALTER TABLE "AgentVersion" ADD CONSTRAINT "AgentVersion_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "AIAgent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AIReplyDraft" ADD CONSTRAINT "AIReplyDraft_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "AIAgent"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApprovalDecision" ADD CONSTRAINT "ApprovalDecision_approvalRequestId_fkey" FOREIGN KEY ("approvalRequestId") REFERENCES "ApprovalRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ToolExecution" ADD CONSTRAINT "ToolExecution_toolId_fkey" FOREIGN KEY ("toolId") REFERENCES "AITool"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PromptVersion" ADD CONSTRAINT "PromptVersion_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "PromptTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentTestSession" ADD CONSTRAINT "AgentTestSession_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "AIAgent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentTestMessage" ADD CONSTRAINT "AgentTestMessage_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "AgentTestSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AIExecutionPolicy" ADD CONSTRAINT "AIExecutionPolicy_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "AIAgent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
