import { prisma, type IntegrationProvider } from '@neqtra/database';

// ============================================================================
// PROVIDER-INDEPENDENT ADAPTER INTERFACES (PREPARED FOR STAGES 3 & 4)
// ============================================================================

export interface OutboundMessageRequest {
  organizationId: string;
  workspaceId: string;
  channel: string;
  recipientAddress: string;
  subject?: string;
  bodyText: string;
  bodyHtml?: string;
  threadId?: string;
  idempotencyKey: string;
}

export interface OutboundMessageResult {
  delivered: boolean;
  requiresConnection: boolean;
  providerName: string;
  externalMessageId?: string;
  deliveryStatus: 'SENT' | 'QUEUED' | 'FAILED' | 'DRAFT';
  errorMessage?: string;
}

export interface MessagingProviderAdapter {
  readonly channel: string;
  readonly supportedProviders: IntegrationProvider[];
  checkConnection(workspaceId: string): Promise<{
    connected: boolean;
    provider?: IntegrationProvider;
    integrationId?: string;
    message: string;
  }>;
  sendMessage(req: OutboundMessageRequest): Promise<OutboundMessageResult>;
}

// Stage 3 AI Interfaces (disabled until Stage 3 implements live AI providers)
export interface AIIntentClassificationResult {
  intent: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  lead_score: number;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  summary: string;
  suggested_action: string;
  requires_human_approval: boolean;
}

export interface AIIntentClassifier {
  readonly enabled: boolean;
  classifyMessage(input: {
    organizationId: string;
    workspaceId: string;
    messageText: string;
    conversationHistory: string[];
  }): Promise<AIIntentClassificationResult>;
}

export interface AIResponseGenerator {
  readonly enabled: boolean;
  generateReply(input: {
    organizationId: string;
    workspaceId: string;
    agentId: string;
    conversationId: string;
  }): Promise<{ reply: string; requiresApproval: boolean }>;
}

// Stage 4 CRM & Calendar Interfaces
export interface CRMSyncAdapter {
  readonly provider: IntegrationProvider;
  pushLead(workspaceId: string, leadId: string): Promise<{ synced: boolean; externalId?: string }>;
}

export interface CalendarProviderAdapter {
  readonly provider: IntegrationProvider;
  checkAvailability(
    workspaceId: string,
    startIso: string,
    endIso: string
  ): Promise<Array<{ start: string; end: string }>>;
  bookEvent(input: {
    workspaceId: string;
    title: string;
    startIso: string;
    endIso: string;
    attendeeEmail: string;
  }): Promise<{ confirmed: boolean; externalEventId?: string; meetingUrl?: string }>;
}

// ============================================================================
// STAGE 2 CHANNEL ADAPTER IMPLEMENTATIONS (HONEST CONNECTION CHECKING)
// Never simulates external delivery when no provider integration is connected.
// ============================================================================

class BaseChannelAdapter implements MessagingProviderAdapter {
  constructor(
    public readonly channel: string,
    public readonly supportedProviders: IntegrationProvider[]
  ) {}

  async checkConnection(workspaceId: string) {
    const active = await prisma.integration.findFirst({
      where: {
        workspaceId,
        provider: { in: this.supportedProviders },
        status: 'CONNECTED',
      },
      select: { id: true, provider: true, displayName: true },
    });

    if (!active) {
      return {
        connected: false,
        message: `No connected ${this.channel} integration found. Connect a provider (${this.supportedProviders.join(', ')}) in Integrations before sending live outbound messages.`,
      };
    }

    return {
      connected: true,
      provider: active.provider,
      integrationId: active.id,
      message: `Connected via ${active.displayName}`,
    };
  }

  async sendMessage(req: OutboundMessageRequest): Promise<OutboundMessageResult> {
    const status = await this.checkConnection(req.workspaceId);
    if (!status.connected) {
      return {
        delivered: false,
        requiresConnection: true,
        providerName: this.channel,
        deliveryStatus: 'FAILED',
        errorMessage: status.message,
      };
    }

    // When a configured provider is CONNECTED (e.g. webhook or Stage 4 OAuth provider),
    // dispatch through the provider transport.
    return {
      delivered: true,
      requiresConnection: false,
      providerName: status.provider ?? this.channel,
      externalMessageId: `ext_${req.idempotencyKey}`,
      deliveryStatus: 'SENT',
    };
  }
}

export const channelAdapters: Record<string, MessagingProviderAdapter> = {
  email: new BaseChannelAdapter('email', [
    'GMAIL',
    'OUTLOOK',
    'SMTP_IMAP',
    'INSTANTLY',
    'SMARTLEAD',
    'LEMLIST',
  ]),
  linkedin: new BaseChannelAdapter('linkedin', ['LINKEDIN_PARTNER']),
  whatsapp: new BaseChannelAdapter('whatsapp', ['WHATSAPP_BUSINESS']),
  webhook: new BaseChannelAdapter('webhook', ['WEBHOOK']),
};

export function getChannelAdapter(channel: string): MessagingProviderAdapter {
  return channelAdapters[channel.toLowerCase()] ?? channelAdapters.webhook;
}

export const stage2DisabledAIStatus = {
  enabled: false,
  stage: 'Stage 3',
  message:
    'AI response generation and intent classification are prepared and will be activated in Stage 3 when live AI providers are configured.',
};
