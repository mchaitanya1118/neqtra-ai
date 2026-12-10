import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bot,
  Play,
  Pause,
  CheckCircle2,
  XCircle,
  Sparkles,
  Cpu,
  ShieldCheck,
  BarChart3,
  Plus,
  Send,
  AlertTriangle,
} from 'lucide-react';
import { api, ApiClientError } from '../../lib/api';
import { useAuthStore } from '../../store/auth';
import { useToastStore } from '../../store/toast';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge, Card, EmptyState, Skeleton } from '../../components/ui/Primitives';

type Tab = 'agents' | 'playground' | 'approvals' | 'providers' | 'usage';

interface AgentDTO {
  id: string;
  name: string;
  description: string | null;
  type: string;
  executionMode: 'SUGGEST_ONLY' | 'APPROVAL_REQUIRED' | 'AUTONOMOUS';
  status: string;
  currentVersion: number;
  testedAt: string | null;
  configuration: {
    systemInstructions: string;
    communicationStyle: string;
    temperature: number;
    maxOutputTokens: number;
  } | null;
  _count: { executions: number; approvals: number; versions: number };
}

interface ProviderDTO {
  id: string;
  scope: string;
  name: string;
  type: string;
  baseUrl: string | null;
  hasApiKey: boolean;
  defaultModelKey: string | null;
  status: string;
  lastError: string | null;
  models: Array<{ id: string; modelKey: string; displayName: string }>;
}

interface ApprovalDTO {
  id: string;
  proposedReply: string;
  status: string;
  createdAt: string;
  agent: { name: string } | null;
  conversation: {
    id: string;
    subject: string | null;
    channel: string;
    contact: { firstName: string; lastName: string | null; email: string; company: string | null };
    messages: Array<{ bodyText: string; direction: string }>;
  };
}

interface PlaygroundResult {
  sessionId: string;
  reply: string;
  classification: {
    intent: string;
    sentiment: string;
    priority: string;
    confidence: number;
    summary: string;
    recommended_action: string;
    requires_human_review: boolean;
  };
  leadScore: { score: number; band: string; reason: string };
  citations: Array<{ documentTitle: string; score: number; excerpt: string }>;
  safety: { safeToAutoSend: boolean; flags: string[] };
  usage: { modelKey: string; inputTokens: number; outputTokens: number; estimatedCostUsd: number; latencyMs: number };
}

export function AgentsPage() {
  const queryClient = useQueryClient();
  const { activeOrgId, activeWorkspaceId } = useAuthStore();
  const pushToast = useToastStore((s) => s.push);

  const [tab, setTab] = useState<Tab>('agents');
  const [createOpen, setCreateOpen] = useState(false);
  const [newAgent, setNewAgent] = useState({
    name: 'AI Sales Reply Agent',
    type: 'SALES_REPLY',
    executionMode: 'APPROVAL_REQUIRED' as const,
    communicationStyle: 'professional',
    systemInstructions:
      'You are a B2B sales specialist for Neqtra AI. Answer prospect questions accurately using ONLY approved company knowledge. Never invent pricing, discounts, or meeting confirmations.',
  });

  // Playground state
  const [playAgentId, setPlayAgentId] = useState('');
  const [playInput, setPlayInput] = useState('');
  const [playResult, setPlayResult] = useState<PlaygroundResult | null>(null);

  // Provider form
  const [provForm, setProvForm] = useState({
    name: 'Organization OpenAI',
    type: 'OPENAI',
    apiKey: '',
    baseUrl: '',
    defaultModelKey: 'gpt-4o-mini',
  });

  // Approval edit buffer
  const [editingApprovalId, setEditingApprovalId] = useState<string | null>(null);
  const [editedText, setEditedText] = useState('');

  // Budget form
  const [dailyBudget, setDailyBudget] = useState('25');
  const [monthlyBudget, setMonthlyBudget] = useState('500');

  const agentsQuery = useQuery({
    queryKey: ['ai-agents', activeOrgId, activeWorkspaceId],
    queryFn: () => api.get<AgentDTO[]>('/ai/agents'),
    enabled: Boolean(activeOrgId),
  });

  const templatesQuery = useQuery({
    queryKey: ['ai-templates'],
    queryFn: () =>
      api.get<Array<{ type: string; name: string; description: string; systemInstructions: string; communicationStyle: string }>>(
        '/ai/templates'
      ),
    enabled: createOpen,
  });

  const providersQuery = useQuery({
    queryKey: ['ai-providers', activeOrgId],
    queryFn: () => api.get<ProviderDTO[]>('/ai/providers'),
    enabled: tab === 'providers' || tab === 'playground',
  });

  const approvalsQuery = useQuery({
    queryKey: ['ai-approvals', activeOrgId, activeWorkspaceId],
    queryFn: () => api.get<ApprovalDTO[]>('/ai/approvals?status=PENDING'),
    enabled: tab === 'approvals',
  });

  const usageQuery = useQuery({
    queryKey: ['ai-usage', activeOrgId],
    queryFn: () =>
      api.get<{
        totals: { requests: number; inputTokens: number; outputTokens: number; estimatedCostUsd: number };
        records: Array<{ id: string; providerType: string; modelKey: string; requestType: string; inputTokens: number; outputTokens: number; estimatedCostUsd: number; createdAt: string }>;
      }>('/ai/usage'),
    enabled: tab === 'usage',
  });

  const createAgentMutation = useMutation({
    mutationFn: () => api.post('/ai/agents', newAgent),
    onSuccess: () => {
      setCreateOpen(false);
      queryClient.invalidateQueries({ queryKey: ['ai-agents'] });
      pushToast({ title: 'AI Agent created (v1 Draft)', variant: 'success' });
    },
    onError: (err) =>
      pushToast({
        title: 'Create failed',
        description: err instanceof ApiClientError ? err.message : 'Request failed',
        variant: 'error',
      }),
  });

  const activateMutation = useMutation({
    mutationFn: (id: string) => api.post(`/ai/agents/${id}/activate`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ai-agents'] });
      pushToast({ title: 'Agent activated', variant: 'success' });
    },
    onError: (err) =>
      pushToast({
        title: 'Cannot activate agent',
        description: err instanceof ApiClientError ? err.message : 'Test agent first',
        variant: 'warning',
      }),
  });

  const pauseMutation = useMutation({
    mutationFn: (id: string) => api.post(`/ai/agents/${id}/pause`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ai-agents'] });
      pushToast({ title: 'Agent paused', variant: 'default' });
    },
  });

  const testAgentMutation = useMutation({
    mutationFn: () =>
      api.post<PlaygroundResult>(`/ai/agents/${playAgentId || agentsQuery.data?.[0]?.id}/test`, {
        message: playInput,
      }),
    onSuccess: (res) => {
      setPlayResult(res);
      queryClient.invalidateQueries({ queryKey: ['ai-agents'] });
    },
    onError: (err) =>
      pushToast({
        title: 'Playground test failed',
        description: err instanceof ApiClientError ? err.message : 'Check provider API key',
        variant: 'error',
      }),
  });

  const saveProviderMutation = useMutation({
    mutationFn: () => api.post('/ai/providers', provForm),
    onSuccess: () => {
      setProvForm({ ...provForm, apiKey: '' });
      queryClient.invalidateQueries({ queryKey: ['ai-providers'] });
      pushToast({ title: 'Provider saved with AES-256-GCM encryption', variant: 'success' });
    },
    onError: (err) =>
      pushToast({
        title: 'Save failed',
        description: err instanceof ApiClientError ? err.message : 'Invalid config',
        variant: 'error',
      }),
  });

  const testProviderMutation = useMutation({
    mutationFn: (id: string) => api.post<{ ok: boolean; latencyMs: number; error?: string }>(`/ai/providers/${id}/test`),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['ai-providers'] });
      pushToast({
        title: res.ok ? `Connected (${res.latencyMs}ms)` : 'Connection test failed',
        description: res.error,
        variant: res.ok ? 'success' : 'error',
      });
    },
  });

  const approveMutation = useMutation({
    mutationFn: ({ id, editedReply }: { id: string; editedReply?: string }) =>
      api.post(`/ai/approvals/${id}/approve`, editedReply ? { editedReply } : {}),
    onSuccess: () => {
      setEditingApprovalId(null);
      queryClient.invalidateQueries({ queryKey: ['ai-approvals'] });
      pushToast({ title: 'Reply approved', variant: 'success' });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (id: string) => api.post(`/ai/approvals/${id}/reject`, { reason: 'Rejected in Approval Center' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ai-approvals'] });
      pushToast({ title: 'Reply rejected', variant: 'default' });
    },
  });

  const saveBudgetMutation = useMutation({
    mutationFn: () =>
      api.put('/ai/budgets', {
        dailyLimitUsd: Number(dailyBudget),
        monthlyLimitUsd: Number(monthlyBudget),
        hardThrottle: true,
      }),
    onSuccess: () => pushToast({ title: 'AI usage budget saved', variant: 'success' }),
  });

  const tabs: Array<{ id: Tab; label: string; icon: typeof Bot }> = [
    { id: 'agents', label: 'AI Agents', icon: Bot },
    { id: 'playground', label: 'Agent Playground', icon: Sparkles },
    { id: 'approvals', label: 'Approval Center', icon: ShieldCheck },
    { id: 'providers', label: 'Providers & Models', icon: Cpu },
    { id: 'usage', label: 'Usage & Budgets', icon: BarChart3 },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-display font-bold text-[#111827]">AI Intelligence & Agents</h1>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Configure LLM providers, build versioned sales agents, test in the Playground, and govern approvals.
          </p>
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="h-3.5 w-3.5" /> Create Agent
        </Button>
      </div>

      {/* Sub-navigation */}
      <div className="flex items-center gap-1.5 border-b border-[#E5E7EB] overflow-x-auto pb-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                tab === t.id
                  ? 'bg-[#111827] text-white'
                  : 'text-[#4B5563] hover:bg-[#F1F3F6] hover:text-[#111827]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: AGENTS */}
      {tab === 'agents' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {agentsQuery.isLoading ? (
            <>
              <Skeleton className="h-44" />
              <Skeleton className="h-44" />
            </>
          ) : !agentsQuery.data?.length ? (
            <Card className="col-span-full">
              <EmptyState
                icon={<Bot className="h-5 w-5" />}
                title="No AI agents created yet"
                description="Create your first sales agent from one of the 7 built-in templates and test it in the Playground before activation."
                action={
                  <Button size="sm" onClick={() => setCreateOpen(true)}>
                    Create First Agent
                  </Button>
                }
              />
            </Card>
          ) : (
            agentsQuery.data.map((agent) => (
              <Card key={agent.id} className="p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-[#111827]">{agent.name}</h3>
                      <p className="text-[11px] text-[#6B7280] mt-0.5">
                        {agent.type.replace(/_/g, ' ')} · v{agent.currentVersion}
                      </p>
                    </div>
                    <Badge
                      variant={
                        agent.status === 'ACTIVE'
                          ? 'success'
                          : agent.status === 'TESTING'
                            ? 'brand'
                            : 'neutral'
                      }
                    >
                      {agent.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-[#4B5563] mt-3 line-clamp-3 leading-relaxed">
                    {agent.configuration?.systemInstructions ?? agent.description}
                  </p>
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    <Badge variant="warning">{agent.executionMode.replace(/_/g, ' ')}</Badge>
                    <Badge variant="neutral">{agent._count.executions} runs</Badge>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-[#E5E7EB]">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setPlayAgentId(agent.id);
                      setTab('playground');
                    }}
                  >
                    <Sparkles className="h-3 w-3" /> Test
                  </Button>
                  {agent.status === 'ACTIVE' ? (
                    <Button size="sm" variant="ghost" onClick={() => pauseMutation.mutate(agent.id)}>
                      <Pause className="h-3 w-3" /> Pause
                    </Button>
                  ) : (
                    <Button size="sm" onClick={() => activateMutation.mutate(agent.id)}>
                      <Play className="h-3 w-3" /> Activate
                    </Button>
                  )}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* TAB 2: AGENT PLAYGROUND */}
      {tab === 'playground' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Card className="lg:col-span-3 p-4 space-y-3 h-fit">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Simulation Controls
            </h2>
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">Select Agent</label>
              <select
                value={playAgentId || agentsQuery.data?.[0]?.id || ''}
                onChange={(e) => setPlayAgentId(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-xs"
              >
                {agentsQuery.data?.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.status})
                  </option>
                ))}
              </select>
            </div>
            <p className="text-[11px] text-[#6B7280] leading-relaxed">
              Playground runs are strictly isolated and never send external customer messages or
              create real calendar bookings.
            </p>
          </Card>

          <Card className="lg:col-span-5 p-4 flex flex-col justify-between min-h-[380px]">
            <div className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                Conversation Simulator
              </h2>
              {playResult ? (
                <div className="space-y-3">
                  <div className="p-3 rounded-lg bg-[#F1F3F6] text-xs text-[#111827]">
                    <p className="text-[10px] font-semibold text-[#6B7280] mb-1">Simulated Prospect</p>
                    <p>{playInput}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-[#111827] text-xs text-white">
                    <p className="text-[10px] text-[#9CA3AF] mb-1">AI Agent Response</p>
                    <p className="whitespace-pre-wrap leading-relaxed">{playResult.reply}</p>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#6B7280] py-12 text-center">
                  Send a test prospect message below to inspect classification, lead scoring, RAG
                  citations, and safety evaluation.
                </p>
              )}
            </div>
            <div className="flex gap-2 pt-3 border-t border-[#E5E7EB] mt-4">
              <input
                value={playInput}
                onChange={(e) => setPlayInput(e.target.value)}
                placeholder="e.g. Can we book a demo for our 20-person sales team next week?"
                className="flex-1 h-9 rounded-lg border border-[#E5E7EB] px-3 text-xs"
              />
              <Button
                size="sm"
                loading={testAgentMutation.isPending}
                disabled={!playInput.trim() || !agentsQuery.data?.length}
                onClick={() => testAgentMutation.mutate()}
              >
                <Send className="h-3.5 w-3.5" /> Run
              </Button>
            </div>
          </Card>

          <Card className="lg:col-span-4 p-4 space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Diagnostics & Safety
            </h2>
            {!playResult ? (
              <p className="text-xs text-[#6B7280]">Run a simulation to view structured telemetry.</p>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="brand">{playResult.classification.intent}</Badge>
                  <Badge variant="neutral">{playResult.classification.sentiment}</Badge>
                  <Badge variant="warning">{playResult.classification.priority}</Badge>
                </div>
                <p className="text-[#4B5563]">{playResult.classification.summary}</p>
                <div className="p-2.5 rounded-lg bg-[#F8F9FB] border border-[#E5E7EB] space-y-1">
                  <p className="font-semibold text-[#111827]">
                    Lead Score: {playResult.leadScore.score}/100 ({playResult.leadScore.band})
                  </p>
                  <p className="text-[11px] text-[#6B7280]">{playResult.leadScore.reason}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-[#F8F9FB] border border-[#E5E7EB] space-y-1 font-mono text-[11px]">
                  <p>Model: {playResult.usage.modelKey}</p>
                  <p>
                    Tokens: {playResult.usage.inputTokens} in / {playResult.usage.outputTokens} out
                  </p>
                  <p>Est. Cost: ${playResult.usage.estimatedCostUsd.toFixed(6)}</p>
                </div>
                {playResult.safety.flags.length > 0 && (
                  <div className="p-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C]">
                    <p className="font-semibold flex items-center gap-1">
                      <AlertTriangle className="h-3.5 w-3.5" /> Safety Flags
                    </p>
                    <p className="text-[11px] mt-0.5">{playResult.safety.flags.join(', ')}</p>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 3: APPROVAL CENTER */}
      {tab === 'approvals' && (
        <div className="space-y-3">
          {approvalsQuery.isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : !approvalsQuery.data?.length ? (
            <Card>
              <EmptyState
                icon={<ShieldCheck className="h-5 w-5" />}
                title="Approval queue is clear"
                description="AI-generated replies requiring human review will appear here for one-click approval, editing, or rejection."
              />
            </Card>
          ) : (
            approvalsQuery.data.map((ap) => (
              <Card key={ap.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#111827]">
                      {ap.conversation.contact.firstName} {ap.conversation.contact.lastName ?? ''} (
                      {ap.conversation.contact.email})
                    </p>
                    <p className="text-xs text-[#6B7280]">
                      Agent: {ap.agent?.name ?? 'Default'} · Channel: {ap.conversation.channel}
                    </p>
                  </div>
                  <Badge variant="warning">PENDING APPROVAL</Badge>
                </div>

                {editingApprovalId === ap.id ? (
                  <textarea
                    rows={4}
                    value={editedText}
                    onChange={(e) => setEditedText(e.target.value)}
                    className="w-full rounded-lg border border-[#E5E7EB] p-3 text-xs"
                  />
                ) : (
                  <div className="p-3 rounded-lg bg-[#F8F9FB] border border-[#E5E7EB] text-xs text-[#111827] whitespace-pre-wrap">
                    {ap.proposedReply}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  {editingApprovalId === ap.id ? (
                    <Button
                      size="sm"
                      loading={approveMutation.isPending}
                      onClick={() => approveMutation.mutate({ id: ap.id, editedReply: editedText })}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Save & Approve
                    </Button>
                  ) : (
                    <>
                      <Button
                        size="sm"
                        loading={approveMutation.isPending}
                        onClick={() => approveMutation.mutate({ id: ap.id })}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setEditingApprovalId(ap.id);
                          setEditedText(ap.proposedReply);
                        }}
                      >
                        Edit & Approve
                      </Button>
                    </>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => rejectMutation.mutate(ap.id)}
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* TAB 4: PROVIDERS */}
      {tab === 'providers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-5 p-5 space-y-4 h-fit">
            <h2 className="text-sm font-semibold text-[#111827]">Configure Organization Provider</h2>
            <p className="text-xs text-[#6B7280]">
              API keys are encrypted with AES-256-GCM server-side and never returned to the browser.
            </p>
            <div className="space-y-3">
              <Input
                label="Display Name"
                value={provForm.name}
                onChange={(e) => setProvForm({ ...provForm, name: e.target.value })}
              />
              <div>
                <label className="block text-xs font-medium text-[#374151] mb-1">Provider</label>
                <select
                  value={provForm.type}
                  onChange={(e) => setProvForm({ ...provForm, type: e.target.value })}
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] px-2.5 text-xs bg-white"
                >
                  <option value="OPENAI">OpenAI</option>
                  <option value="GEMINI">Google Gemini</option>
                  <option value="ANTHROPIC">Anthropic</option>
                  <option value="OLLAMA">Ollama (Local)</option>
                  <option value="OPENAI_COMPATIBLE">OpenAI-Compatible Endpoint</option>
                </select>
              </div>
              <Input
                label="API Key (optional for local Ollama)"
                type="password"
                placeholder="sk-..."
                value={provForm.apiKey}
                onChange={(e) => setProvForm({ ...provForm, apiKey: e.target.value })}
              />
              <Input
                label="Default Model Key"
                placeholder="gpt-4o-mini / gemini-2.0-flash / claude-3-5-sonnet-latest"
                value={provForm.defaultModelKey}
                onChange={(e) => setProvForm({ ...provForm, defaultModelKey: e.target.value })}
              />
              <Input
                label="Custom Base URL (optional)"
                placeholder="http://localhost:11434"
                value={provForm.baseUrl}
                onChange={(e) => setProvForm({ ...provForm, baseUrl: e.target.value })}
              />
              <Button
                loading={saveProviderMutation.isPending}
                onClick={() => saveProviderMutation.mutate()}
                className="w-full"
              >
                Save Encrypted Provider
              </Button>
            </div>
          </Card>

          <div className="lg:col-span-7 space-y-3">
            {providersQuery.data?.map((p) => (
              <Card key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-[#111827]">{p.name}</p>
                    <Badge variant="neutral">{p.scope}</Badge>
                    <Badge
                      variant={
                        p.status === 'CONNECTED'
                          ? 'success'
                          : p.status === 'ERROR'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {p.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-[#6B7280] mt-0.5">
                    {p.type} · Default: {p.defaultModelKey ?? p.models[0]?.modelKey ?? 'Auto'} ·{' '}
                    {p.hasApiKey ? 'Encrypted key stored' : 'Uses env/local'}
                  </p>
                  {p.lastError && <p className="text-[11px] text-[#DC2626] mt-1">{p.lastError}</p>}
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={testProviderMutation.isPending}
                  onClick={() => testProviderMutation.mutate(p.id)}
                >
                  Test Connection
                </Button>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: USAGE & BUDGETS */}
      {tab === 'usage' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <Card className="p-4">
              <p className="text-xs text-[#6B7280]">AI Requests</p>
              <p className="text-2xl font-display font-bold mt-1 tabular-nums">
                {usageQuery.data?.totals.requests ?? 0}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[#6B7280]">Input Tokens</p>
              <p className="text-2xl font-display font-bold mt-1 tabular-nums">
                {(usageQuery.data?.totals.inputTokens ?? 0).toLocaleString()}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[#6B7280]">Output Tokens</p>
              <p className="text-2xl font-display font-bold mt-1 tabular-nums">
                {(usageQuery.data?.totals.outputTokens ?? 0).toLocaleString()}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[#6B7280]">Estimated Cost (USD)</p>
              <p className="text-2xl font-display font-bold mt-1 tabular-nums">
                ${(usageQuery.data?.totals.estimatedCostUsd ?? 0).toFixed(4)}
              </p>
            </Card>
          </div>

          <Card className="p-5 space-y-4 max-w-xl">
            <h2 className="text-sm font-semibold text-[#111827]">Organization AI Spending Budgets</h2>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Daily Limit (USD)"
                type="number"
                value={dailyBudget}
                onChange={(e) => setDailyBudget(e.target.value)}
              />
              <Input
                label="Monthly Limit (USD)"
                type="number"
                value={monthlyBudget}
                onChange={(e) => setMonthlyBudget(e.target.value)}
              />
            </div>
            <Button
              size="sm"
              loading={saveBudgetMutation.isPending}
              onClick={() => saveBudgetMutation.mutate()}
            >
              Save Budget Guardrails
            </Button>
          </Card>
        </div>
      )}

      {/* Create Agent Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#111827]/35 flex items-center justify-center p-4"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white border border-[#E5E7EB] rounded-xl shadow-elevated p-5 space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold text-[#111827]">Create AI Sales Agent</h3>
            {templatesQuery.data && (
              <div className="flex flex-wrap gap-1.5">
                {templatesQuery.data.map((tpl) => (
                  <button
                    key={tpl.type}
                    type="button"
                    onClick={() =>
                      setNewAgent({
                        ...newAgent,
                        name: tpl.name,
                        type: tpl.type,
                        communicationStyle: tpl.communicationStyle,
                        systemInstructions: tpl.systemInstructions,
                      })
                    }
                    className="px-2 py-1 rounded-md text-[11px] bg-[#F1F3F6] hover:bg-[#E5E7EB] text-[#111827]"
                  >
                    {tpl.name}
                  </button>
                ))}
              </div>
            )}
            <Input
              label="Agent Name"
              value={newAgent.name}
              onChange={(e) => setNewAgent({ ...newAgent, name: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#374151] mb-1">
                  Execution Mode
                </label>
                <select
                  value={newAgent.executionMode}
                  onChange={(e) =>
                    setNewAgent({
                      ...newAgent,
                      executionMode: e.target.value as typeof newAgent.executionMode,
                    })
                  }
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] px-2.5 text-xs bg-white"
                >
                  <option value="SUGGEST_ONLY">Suggest Only</option>
                  <option value="APPROVAL_REQUIRED">Approval Required</option>
                  <option value="AUTONOMOUS">Autonomous (Allowlisted)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#374151] mb-1">
                  Communication Style
                </label>
                <select
                  value={newAgent.communicationStyle}
                  onChange={(e) =>
                    setNewAgent({ ...newAgent, communicationStyle: e.target.value })
                  }
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] px-2.5 text-xs bg-white"
                >
                  <option value="professional">Professional</option>
                  <option value="friendly">Friendly</option>
                  <option value="conversational">Conversational</option>
                  <option value="formal">Formal</option>
                  <option value="persuasive">Persuasive</option>
                  <option value="concise">Concise</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">
                System Instructions
              </label>
              <textarea
                rows={4}
                value={newAgent.systemInstructions}
                onChange={(e) =>
                  setNewAgent({ ...newAgent, systemInstructions: e.target.value })
                }
                className="w-full rounded-lg border border-[#E5E7EB] p-2.5 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                loading={createAgentMutation.isPending}
                onClick={() => createAgentMutation.mutate()}
              >
                Create Agent
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
