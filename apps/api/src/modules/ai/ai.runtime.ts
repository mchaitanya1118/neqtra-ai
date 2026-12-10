import { prisma, type AIProviderType } from '@neqtra/database';
import { AppError, decryptSecret } from '@neqtra/shared';
import {
  AIIntelligenceEngine,
  HttpAIProviderTransport,
  type AICompletionTransport,
  type AIProviderRuntimeConfig,
  type ProviderKind,
} from '@neqtra/ai-engine';
import { env } from '../../config/env.js';

let activeTransport: AICompletionTransport = new HttpAIProviderTransport();

/**
 * Strictly for automated tests (NODE_ENV=test) to inject MockAIProviderTransport.
 */
export function setAITransportForTests(transport: AICompletionTransport): void {
  if (env.NODE_ENV !== 'test') {
    throw new Error('Test transport injection is only permitted in NODE_ENV=test');
  }
  activeTransport = transport;
}

export function getAIEngine(): AIIntelligenceEngine {
  return new AIIntelligenceEngine(activeTransport);
}

function getEnvApiKey(type: AIProviderType): string | undefined {
  if (type === 'OPENAI') return process.env.OPENAI_API_KEY || undefined;
  if (type === 'GEMINI') return process.env.GEMINI_API_KEY || undefined;
  if (type === 'ANTHROPIC') return process.env.ANTHROPIC_API_KEY || undefined;
  return undefined;
}

export async function resolveProviderRuntimeConfig(input: {
  organizationId: string;
  providerId?: string | null;
  modelKey?: string | null;
  temperature?: number;
  maxOutputTokens?: number;
  fallbackModelKey?: string | null;
}): Promise<AIProviderRuntimeConfig> {
  const provider = input.providerId
    ? await prisma.aIProvider.findFirst({
        where: {
          id: input.providerId,
          OR: [{ organizationId: input.organizationId }, { organizationId: null }],
          isEnabled: true,
        },
        include: { models: { where: { isEnabled: true }, take: 1 } },
      })
    : await prisma.aIProvider.findFirst({
        where: {
          OR: [{ organizationId: input.organizationId }, { organizationId: null }],
          isEnabled: true,
        },
        orderBy: [{ organizationId: 'desc' }, { isDefault: 'desc' }],
        include: { models: { where: { isEnabled: true }, take: 1 } },
      });

  if (!provider) {
    throw new AppError(
      422,
      'AI_PROVIDER_NOT_CONFIGURED',
      'No enabled AI provider found. Configure a provider in AI Settings first.'
    );
  }

  let apiKey: string | undefined;
  if (provider.encryptedApiKey) {
    apiKey = decryptSecret(provider.encryptedApiKey, env.ENCRYPTION_KEY);
  } else {
    apiKey = getEnvApiKey(provider.type);
  }

  const defaultModel =
    input.modelKey ||
    provider.defaultModelKey ||
    provider.models[0]?.modelKey ||
    (provider.type === 'GEMINI'
      ? 'gemini-2.0-flash'
      : provider.type === 'ANTHROPIC'
        ? 'claude-3-5-sonnet-latest'
        : provider.type === 'OLLAMA'
          ? 'llama3.2'
          : 'gpt-4o-mini');

  return {
    providerType: provider.type as ProviderKind,
    apiKey,
    baseUrl: provider.baseUrl || (provider.type === 'OLLAMA' ? process.env.OLLAMA_BASE_URL : null),
    modelKey: defaultModel,
    fallbackModelKey: input.fallbackModelKey ?? provider.fallbackModelKey,
    timeoutMs: provider.timeoutMs,
    temperature: input.temperature ?? provider.defaultTemperature,
    maxOutputTokens: Math.min(input.maxOutputTokens ?? 800, provider.maxTokensLimit),
  };
}

export async function enforceAIUsageBudget(
  organizationId: string,
  workspaceId?: string | null
): Promise<void> {
  const budget = await prisma.aIUsageBudget.findFirst({
    where: {
      organizationId,
      ...(workspaceId ? { OR: [{ workspaceId }, { workspaceId: null }] } : { workspaceId: null }),
    },
    orderBy: { workspaceId: 'desc' },
  });

  if (!budget || !budget.hardThrottle) return;

  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const startOfMonth = new Date();
  startOfMonth.setUTCDate(1);
  startOfMonth.setUTCHours(0, 0, 0, 0);

  const [dailyAgg, monthlyAgg] = await Promise.all([
    prisma.aIUsageRecord.aggregate({
      where: { organizationId, createdAt: { gte: startOfDay } },
      _sum: { estimatedCostUsd: true },
    }),
    prisma.aIUsageRecord.aggregate({
      where: { organizationId, createdAt: { gte: startOfMonth } },
      _sum: { estimatedCostUsd: true },
    }),
  ]);

  const dailySpend = dailyAgg._sum.estimatedCostUsd ?? 0;
  const monthlySpend = monthlyAgg._sum.estimatedCostUsd ?? 0;

  if (dailySpend >= budget.dailyLimitUsd) {
    throw new AppError(
      429,
      'AI_DAILY_BUDGET_EXCEEDED',
      `Daily AI budget limit ($${budget.dailyLimitUsd.toFixed(2)}) reached for this organization.`
    );
  }
  if (monthlySpend >= budget.monthlyLimitUsd) {
    throw new AppError(
      429,
      'AI_MONTHLY_BUDGET_EXCEEDED',
      `Monthly AI budget limit ($${budget.monthlyLimitUsd.toFixed(2)}) reached for this organization.`
    );
  }
}

export async function recordAIUsage(input: {
  organizationId: string;
  workspaceId?: string | null;
  agentId?: string | null;
  userId?: string | null;
  providerType: AIProviderType;
  modelKey: string;
  requestType: string;
  inputTokens: number;
  outputTokens: number;
  cachedTokens?: number;
  estimatedCostUsd: number;
  latencyMs: number;
  success?: boolean;
  errorMessage?: string;
}) {
  return prisma.aIUsageRecord.create({
    data: {
      organizationId: input.organizationId,
      workspaceId: input.workspaceId ?? null,
      agentId: input.agentId ?? null,
      userId: input.userId ?? null,
      providerType: input.providerType,
      modelKey: input.modelKey,
      requestType: input.requestType,
      inputTokens: input.inputTokens,
      outputTokens: input.outputTokens,
      cachedTokens: input.cachedTokens ?? 0,
      estimatedCostUsd: input.estimatedCostUsd,
      latencyMs: input.latencyMs,
      success: input.success ?? true,
      errorMessage: input.errorMessage ?? null,
    },
  });
}
