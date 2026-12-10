import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Workflow,
  Play,
  Pause,
  Plus,
  Copy,
  CheckCircle2,
  XCircle,
  Sparkles,
  Clock,
  ShieldCheck,
  ListChecks,
  Trash2,
  Save,
  Rocket,
  ArrowRight,
} from 'lucide-react';
import { api, ApiClientError } from '../../lib/api';
import { useAuthStore } from '../../store/auth';
import { useToastStore } from '../../store/toast';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge, Card, EmptyState, Skeleton } from '../../components/ui/Primitives';

type Tab = 'workflows' | 'builder' | 'templates' | 'sequences' | 'executions';

interface DefNode {
  nodeKey: string;
  nodeType: string;
  label: string;
  positionX: number;
  positionY: number;
  config: Record<string, unknown>;
}

interface DefEdge {
  sourceNodeKey: string;
  targetNodeKey: string;
  conditionBranch?: 'true' | 'false' | 'approved' | 'rejected' | 'default';
  label?: string;
}

interface WorkflowDTO {
  id: string;
  name: string;
  description: string | null;
  status: string;
  version: number;
  triggerType: string;
  totalExecutions: number;
  successfulExecutions: number;
  lastExecutedAt: string | null;
  definition: { nodes: DefNode[]; edges: DefEdge[] };
}

interface TemplateDTO {
  key: string;
  name: string;
  description: string;
  category: string;
  triggerType: string;
  requiredIntegrations: string[];
}

interface ExecutionDTO {
  id: string;
  status: string;
  triggerEvent: string | null;
  durationMs: number;
  startedAt: string;
  error: string | null;
  workflow: { name: string };
  nodeExecutions: Array<{ id: string; nodeKey: string; label: string; status: string; durationMs: number }>;
}

interface WorkflowApprovalDTO {
  id: string;
  actionSummary: string;
  status: string;
  createdAt: string;
  execution: { workflow: { name: string } };
}

interface SequenceDTO {
  id: string;
  name: string;
  description: string | null;
  status: string;
  steps: Array<{ id: string; stepOrder: number; delayDays: number; channel: string; subject: string | null }>;
  _count: { enrollments: number };
}

const NODE_LIBRARY = [
  { group: 'Triggers', type: 'trigger', label: 'New Lead Trigger', config: { event: 'lead.created' } },
  { group: 'AI Nodes', type: 'ai_classify', label: 'AI Classify Message', config: {} },
  { group: 'Logic', type: 'condition', label: 'If / Else Condition', config: { logic: 'AND', rules: [{ field: 'trigger.score', operator: 'gte', value: 75 }] } },
  { group: 'CRM Actions', type: 'crm_add_note', label: 'Add Lead Note', config: { content: 'Automated workflow note' } },
  { group: 'CRM Actions', type: 'crm_update_lead', label: 'Update Lead Status', config: { status: 'Qualified' } },
  { group: 'Communication', type: 'comm_notify_team', label: 'Notify Sales Team', config: { title: 'Workflow Notification' } },
  { group: 'Control', type: 'delay', label: 'Delay / Wait', config: { durationMinutes: 60 } },
  { group: 'Control', type: 'request_approval', label: 'Request Human Approval', config: { actionSummary: 'Approve automated action' } },
  { group: 'Integrations', type: 'n8n_trigger', label: 'Execute n8n Workflow', config: {} },
];

export function AutomationPage() {
  const queryClient = useQueryClient();
  const { activeOrgId, activeWorkspaceId } = useAuthStore();
  const pushToast = useToastStore((s) => s.push);

  const [tab, setTab] = useState<Tab>('workflows');
  const [editingWorkflow, setEditingWorkflow] = useState<WorkflowDTO | null>(null);
  const [builderName, setBuilderName] = useState('New Sales Automation');
  const [builderNodes, setBuilderNodes] = useState<DefNode[]>([
    { nodeKey: 'trigger_1', nodeType: 'trigger', label: 'New Lead Created', positionX: 80, positionY: 100, config: { event: 'lead.created' } },
  ]);
  const [builderEdges, setBuilderEdges] = useState<DefEdge[]>([]);
  const [selectedNodeKey, setSelectedNodeKey] = useState<string | null>('trigger_1');

  // Sequence creation state
  const [seqName, setSeqName] = useState('');
  const [seqSubject, setSeqSubject] = useState('Quick question about your sales workflow');
  const [seqBody, setSeqBody] = useState('Hi {{firstName}}, wanted to share how Neqtra AI automates lead replies.');

  const metricsQuery = useQuery({
    queryKey: ['workflow-metrics', activeOrgId, activeWorkspaceId],
    queryFn: () =>
      api.get<{
        totalWorkflows: number;
        activeWorkflows: number;
        pausedWorkflows: number;
        executionsToday: number;
        successfulExecutions: number;
        failedExecutions: number;
        awaitingApprovals: number;
        averageDurationMs: number;
      }>('/workflows/metrics'),
    enabled: Boolean(activeOrgId),
  });

  const workflowsQuery = useQuery({
    queryKey: ['workflows', activeOrgId, activeWorkspaceId],
    queryFn: () => api.get<WorkflowDTO[]>('/workflows'),
    enabled: Boolean(activeOrgId),
  });

  const templatesQuery = useQuery({
    queryKey: ['workflow-templates'],
    queryFn: () => api.get<TemplateDTO[]>('/workflows/templates'),
    enabled: tab === 'templates',
  });

  const executionsQuery = useQuery({
    queryKey: ['workflow-executions', activeOrgId, activeWorkspaceId],
    queryFn: () => api.get<ExecutionDTO[]>('/workflows/executions'),
    enabled: tab === 'executions',
  });

  const approvalsQuery = useQuery({
    queryKey: ['workflow-approvals', activeOrgId, activeWorkspaceId],
    queryFn: () => api.get<WorkflowApprovalDTO[]>('/workflows/approvals'),
    enabled: tab === 'executions',
  });

  const sequencesQuery = useQuery({
    queryKey: ['workflow-sequences', activeOrgId, activeWorkspaceId],
    queryFn: () => api.get<SequenceDTO[]>('/workflows/sequences'),
    enabled: tab === 'sequences',
  });

  const cloneTemplateMutation = useMutation({
    mutationFn: (key: string) => api.post<WorkflowDTO>(`/workflows/templates/${key}/clone`),
    onSuccess: (wf) => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
      queryClient.invalidateQueries({ queryKey: ['workflow-metrics'] });
      openInBuilder(wf);
      pushToast({ title: 'Template cloned into workspace', variant: 'success' });
    },
  });

  const saveWorkflowMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: builderName,
        triggerType: String(builderNodes[0]?.config?.event ?? 'lead.created'),
        definition: { nodes: builderNodes, edges: builderEdges },
      };
      if (editingWorkflow) {
        return api.patch<WorkflowDTO>(`/workflows/${editingWorkflow.id}`, payload);
      }
      return api.post<WorkflowDTO>('/workflows', payload);
    },
    onSuccess: (wf) => {
      setEditingWorkflow(wf);
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
      queryClient.invalidateQueries({ queryKey: ['workflow-metrics'] });
      pushToast({ title: 'Workflow saved', variant: 'success' });
    },
    onError: (err) =>
      pushToast({
        title: 'Save failed',
        description: err instanceof ApiClientError ? err.message : 'Request failed',
        variant: 'error',
      }),
  });

  const publishMutation = useMutation({
    mutationFn: (id: string) => api.post(`/workflows/${id}/publish`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
      queryClient.invalidateQueries({ queryKey: ['workflow-metrics'] });
      pushToast({ title: 'Immutable workflow version published & activated', variant: 'success' });
    },
  });

  const testRunMutation = useMutation({
    mutationFn: (id: string) =>
      api.post(`/workflows/${id}/execute`, {
        triggerData: { score: 85, messageText: 'Interested in Enterprise demo', dealValueCents: 1500000 },
        syncWait: true,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
      queryClient.invalidateQueries({ queryKey: ['workflow-executions'] });
      queryClient.invalidateQueries({ queryKey: ['workflow-metrics'] });
      setTab('executions');
      pushToast({ title: 'Workflow test execution completed', variant: 'success' });
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/workflows/${id}`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
      queryClient.invalidateQueries({ queryKey: ['workflow-metrics'] });
    },
  });

  const deleteWorkflowMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/workflows/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
      queryClient.invalidateQueries({ queryKey: ['workflow-metrics'] });
      pushToast({ title: 'Workflow deleted', variant: 'default' });
    },
  });

  const approvalActionMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'approve' | 'reject' }) =>
      api.post(`/workflows/approvals/${id}/${action}`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflow-approvals'] });
      queryClient.invalidateQueries({ queryKey: ['workflow-executions'] });
      queryClient.invalidateQueries({ queryKey: ['workflow-metrics'] });
      pushToast({ title: 'Workflow approval decision recorded', variant: 'success' });
    },
  });

  const createSequenceMutation = useMutation({
    mutationFn: () =>
      api.post('/workflows/sequences', {
        name: seqName,
        steps: [
          { delayDays: 0, channel: 'email', subject: seqSubject, bodyTemplate: seqBody },
          { delayDays: 2, channel: 'email', subject: `Re: ${seqSubject}`, bodyTemplate: 'Following up in case this got buried!' },
        ],
      }),
    onSuccess: () => {
      setSeqName('');
      queryClient.invalidateQueries({ queryKey: ['workflow-sequences'] });
      pushToast({ title: 'Sales sequence created', variant: 'success' });
    },
  });

  const openInBuilder = (wf: WorkflowDTO) => {
    setEditingWorkflow(wf);
    setBuilderName(wf.name);
    setBuilderNodes(wf.definition?.nodes ?? []);
    setBuilderEdges(wf.definition?.edges ?? []);
    setSelectedNodeKey(wf.definition?.nodes?.[0]?.nodeKey ?? null);
    setTab('builder');
  };

  const addNodeToCanvas = (item: (typeof NODE_LIBRARY)[number]) => {
    const key = `${item.type}_${builderNodes.length + 1}`;
    const last = builderNodes[builderNodes.length - 1];
    const nextNode: DefNode = {
      nodeKey: key,
      nodeType: item.type,
      label: item.label,
      positionX: (last?.positionX ?? 60) + 220,
      positionY: 100,
      config: { ...item.config },
    };
    setBuilderNodes([...builderNodes, nextNode]);
    if (last) {
      setBuilderEdges([
        ...builderEdges,
        {
          sourceNodeKey: last.nodeKey,
          targetNodeKey: key,
          conditionBranch: last.nodeType === 'condition' ? 'true' : undefined,
        },
      ]);
    }
    setSelectedNodeKey(key);
  };

  const selectedNode = builderNodes.find((n) => n.nodeKey === selectedNodeKey) ?? null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-display font-bold text-[#111827]">
            Automation & Workflow Engine
          </h1>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Visual DAG workflows, immutable versioning, human approval gates, and automated sales
            sequences.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setEditingWorkflow(null);
            setBuilderName('Untitled Workflow');
            setBuilderNodes([
              { nodeKey: 'trigger_1', nodeType: 'trigger', label: 'New Lead Created', positionX: 80, positionY: 100, config: { event: 'lead.created' } },
            ]);
            setBuilderEdges([]);
            setSelectedNodeKey('trigger_1');
            setTab('builder');
          }}
        >
          <Plus className="h-3.5 w-3.5" /> New Workflow
        </Button>
      </div>

      {/* Live Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="p-3.5">
          <p className="text-[11px] text-[#6B7280]">Workflows</p>
          <p className="text-xl font-display font-bold mt-1 tabular-nums">
            {metricsQuery.data?.totalWorkflows ?? 0}{' '}
            <span className="text-xs font-normal text-[#059669]">
              ({metricsQuery.data?.activeWorkflows ?? 0} active)
            </span>
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-[#6B7280]">Executions Today</p>
          <p className="text-xl font-display font-bold mt-1 tabular-nums">
            {metricsQuery.data?.executionsToday ?? 0}
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-[#6B7280]">Completed / Failed</p>
          <p className="text-xl font-display font-bold mt-1 tabular-nums">
            {metricsQuery.data?.successfulExecutions ?? 0} / {metricsQuery.data?.failedExecutions ?? 0}
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-[#6B7280]">Awaiting Approvals</p>
          <p className="text-xl font-display font-bold mt-1 tabular-nums text-[#D97706]">
            {metricsQuery.data?.awaitingApprovals ?? 0}
          </p>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 border-b border-[#E5E7EB] overflow-x-auto pb-2">
        {[
          { id: 'workflows', label: 'Workflows', icon: Workflow },
          { id: 'builder', label: 'Visual Builder', icon: Sparkles },
          { id: 'templates', label: 'Templates (15)', icon: Copy },
          { id: 'sequences', label: 'Sales Sequences', icon: ListChecks },
          { id: 'executions', label: 'Executions & Approvals', icon: Clock },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as Tab)}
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

      {/* TAB: WORKFLOWS */}
      {tab === 'workflows' && (
        <div className="space-y-3">
          {workflowsQuery.isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : !workflowsQuery.data?.length ? (
            <Card>
              <EmptyState
                icon={<Workflow className="h-5 w-5" />}
                title="No workflows yet"
                description="Clone one of the 15 ready-to-use sales templates or build a custom automation from scratch."
                action={
                  <Button size="sm" onClick={() => setTab('templates')}>
                    Browse 15 Templates
                  </Button>
                }
              />
            </Card>
          ) : (
            workflowsQuery.data.map((wf) => (
              <Card key={wf.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-[#111827]">{wf.name}</h3>
                    <Badge variant={wf.status === 'ACTIVE' ? 'success' : 'neutral'}>
                      {wf.status}
                    </Badge>
                    <Badge variant="brand">v{wf.version}</Badge>
                  </div>
                  <p className="text-xs text-[#6B7280] mt-0.5">
                    Trigger: {wf.triggerType} · {wf.totalExecutions} runs ({wf.successfulExecutions} succeeded)
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Button size="sm" variant="secondary" onClick={() => openInBuilder(wf)}>
                    Open Builder
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={testRunMutation.isPending}
                    onClick={() => testRunMutation.mutate(wf.id)}
                  >
                    <Play className="h-3 w-3" /> Test Run
                  </Button>
                  <Button
                    size="sm"
                    onClick={() =>
                      toggleStatusMutation.mutate({
                        id: wf.id,
                        status: wf.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE',
                      })
                    }
                  >
                    {wf.status === 'ACTIVE' ? (
                      <>
                        <Pause className="h-3 w-3" /> Pause
                      </>
                    ) : (
                      <>
                        <Play className="h-3 w-3" /> Activate
                      </>
                    )}
                  </Button>
                  <button
                    onClick={() => deleteWorkflowMutation.mutate(wf.id)}
                    className="p-1.5 text-[#9CA3AF] hover:text-[#DC2626]"
                    aria-label="Delete workflow"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* TAB: VISUAL BUILDER */}
      {tab === 'builder' && (
        <div className="space-y-4">
          <Card className="p-3.5 flex flex-wrap items-center justify-between gap-3">
            <input
              value={builderName}
              onChange={(e) => setBuilderName(e.target.value)}
              className="text-sm font-semibold text-[#111827] border border-[#E5E7EB] rounded-lg px-3 h-8 w-72"
            />
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                loading={saveWorkflowMutation.isPending}
                onClick={() => saveWorkflowMutation.mutate()}
              >
                <Save className="h-3.5 w-3.5" /> Save Draft
              </Button>
              {editingWorkflow && (
                <>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={testRunMutation.isPending}
                    onClick={() => testRunMutation.mutate(editingWorkflow.id)}
                  >
                    <Play className="h-3.5 w-3.5" /> Test
                  </Button>
                  <Button
                    size="sm"
                    loading={publishMutation.isPending}
                    onClick={() => publishMutation.mutate(editingWorkflow.id)}
                  >
                    <Rocket className="h-3.5 w-3.5" /> Publish Version
                  </Button>
                </>
              )}
            </div>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left: Node Library */}
            <Card className="lg:col-span-3 p-3.5 space-y-2 h-fit">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                Node Library (Click to Add)
              </p>
              <div className="space-y-1.5">
                {NODE_LIBRARY.map((item) => (
                  <button
                    key={item.type}
                    onClick={() => addNodeToCanvas(item)}
                    className="w-full text-left p-2.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F8F9FB] text-xs transition-colors"
                  >
                    <p className="font-semibold text-[#111827]">{item.label}</p>
                    <p className="text-[10px] text-[#6B7280]">{item.group}</p>
                  </button>
                ))}
              </div>
            </Card>

            {/* Center: Visual DAG Canvas */}
            <Card className="lg:col-span-6 p-5 bg-[#F8F9FB] min-h-[380px]">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF] mb-4">
                Workflow Execution Flow ({builderNodes.length} nodes · {builderEdges.length} connections)
              </p>
              <div className="flex flex-col items-center gap-3">
                {builderNodes.map((node, idx) => (
                  <div key={node.nodeKey} className="w-full max-w-sm flex flex-col items-center">
                    <button
                      onClick={() => setSelectedNodeKey(node.nodeKey)}
                      className={`w-full text-left p-3.5 rounded-xl border bg-white shadow-card transition-all ${
                        selectedNodeKey === node.nodeKey
                          ? 'border-[#111827] ring-1 ring-[#111827]'
                          : 'border-[#E5E7EB] hover:border-[#D1D5DB]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#111827]">{node.label}</span>
                        <Badge variant={node.nodeType.startsWith('ai_') ? 'brand' : 'neutral'}>
                          {node.nodeType}
                        </Badge>
                      </div>
                      <p className="text-[10px] font-mono text-[#6B7280] mt-1">{node.nodeKey}</p>
                    </button>
                    {idx < builderNodes.length - 1 && (
                      <ArrowRight className="h-4 w-4 text-[#9CA3AF] rotate-90 my-1" />
                    )}
                  </div>
                ))}
              </div>
            </Card>

            {/* Right: Node Inspector */}
            <Card className="lg:col-span-3 p-4 space-y-3 h-fit">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                Node Configuration
              </p>
              {!selectedNode ? (
                <p className="text-xs text-[#6B7280]">Select a node on the canvas to configure it.</p>
              ) : (
                <div className="space-y-3">
                  <Input
                    label="Node Label"
                    value={selectedNode.label}
                    onChange={(e) =>
                      setBuilderNodes((ns) =>
                        ns.map((n) =>
                          n.nodeKey === selectedNode.nodeKey ? { ...n, label: e.target.value } : n
                        )
                      )
                    }
                  />
                  <div>
                    <label className="block text-xs font-medium text-[#374151] mb-1">
                      JSON Config
                    </label>
                    <textarea
                      rows={5}
                      value={JSON.stringify(selectedNode.config, null, 2)}
                      onChange={(e) => {
                        try {
                          const parsed = JSON.parse(e.target.value);
                          setBuilderNodes((ns) =>
                            ns.map((n) =>
                              n.nodeKey === selectedNode.nodeKey ? { ...n, config: parsed } : n
                            )
                          );
                        } catch {
                          // wait for valid json
                        }
                      }}
                      className="w-full rounded-lg border border-[#E5E7EB] p-2 font-mono text-[11px]"
                    />
                  </div>
                  {selectedNode.nodeType !== 'trigger' && (
                    <Button
                      size="sm"
                      variant="danger"
                      className="w-full"
                      onClick={() => {
                        setBuilderNodes((ns) => ns.filter((n) => n.nodeKey !== selectedNode.nodeKey));
                        setBuilderEdges((es) =>
                          es.filter(
                            (e) =>
                              e.sourceNodeKey !== selectedNode.nodeKey &&
                              e.targetNodeKey !== selectedNode.nodeKey
                          )
                        );
                        setSelectedNodeKey(null);
                      }}
                    >
                      Remove Node
                    </Button>
                  )}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* TAB: TEMPLATES */}
      {tab === 'templates' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templatesQuery.data?.map((tpl) => (
            <Card key={tpl.key} className="p-5 flex flex-col justify-between gap-4">
              <div>
                <Badge variant="neutral">{tpl.category}</Badge>
                <h3 className="text-sm font-semibold text-[#111827] mt-2">{tpl.name}</h3>
                <p className="text-xs text-[#4B5563] mt-1.5 leading-relaxed">{tpl.description}</p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                loading={cloneTemplateMutation.isPending}
                onClick={() => cloneTemplateMutation.mutate(tpl.key)}
              >
                <Copy className="h-3.5 w-3.5" /> Use Template
              </Button>
            </Card>
          ))}
        </div>
      )}

      {/* TAB: SEQUENCES */}
      {tab === 'sequences' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-5 p-5 space-y-3 h-fit">
            <h2 className="text-sm font-semibold text-[#111827]">Create Sales Sequence</h2>
            <p className="text-xs text-[#6B7280]">
              Automatically stops on reply, meeting booked, or contact opt-out/unsubscribe.
            </p>
            <Input
              label="Sequence Name"
              placeholder="Inbound Demo Follow-up (3-Step)"
              value={seqName}
              onChange={(e) => setSeqName(e.target.value)}
            />
            <Input
              label="Step 1 Subject"
              value={seqSubject}
              onChange={(e) => setSeqSubject(e.target.value)}
            />
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">Step 1 Body</label>
              <textarea
                rows={3}
                value={seqBody}
                onChange={(e) => setSeqBody(e.target.value)}
                className="w-full rounded-lg border border-[#E5E7EB] p-2.5 text-xs"
              />
            </div>
            <Button
              loading={createSequenceMutation.isPending}
              disabled={seqName.trim().length < 2}
              onClick={() => createSequenceMutation.mutate()}
              className="w-full"
            >
              Create Sequence
            </Button>
          </Card>

          <div className="lg:col-span-7 space-y-3">
            {sequencesQuery.data?.map((seq) => (
              <Card key={seq.id} className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#111827]">{seq.name}</h3>
                  <Badge variant="success">{seq.status}</Badge>
                </div>
                <p className="text-xs text-[#6B7280]">
                  {seq.steps.length} steps · {seq._count.enrollments} enrolled contacts
                </p>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB: EXECUTIONS & APPROVALS */}
      {tab === 'executions' && (
        <div className="space-y-5">
          {approvalsQuery.data && approvalsQuery.data.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#D97706] flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4" /> Pending Workflow Approvals ({approvalsQuery.data.length})
              </h2>
              {approvalsQuery.data.map((ap) => (
                <Card key={ap.id} className="p-4 flex flex-wrap items-center justify-between gap-3 border-[#FDE68A] bg-[#FFFBEB]">
                  <div>
                    <p className="text-sm font-semibold text-[#111827]">{ap.actionSummary}</p>
                    <p className="text-xs text-[#78350F]">Workflow: {ap.execution.workflow.name}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      onClick={() => approvalActionMutation.mutate({ id: ap.id, action: 'approve' })}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve & Resume
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => approvalActionMutation.mutate({ id: ap.id, action: 'reject' })}
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}

          <div className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Recent Execution Runs
            </h2>
            {executionsQuery.data?.map((ex) => (
              <Card key={ex.id} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#111827]">{ex.workflow.name}</p>
                    <p className="text-[11px] text-[#6B7280] font-mono">
                      {new Date(ex.startedAt).toLocaleString()} · {ex.durationMs}ms
                    </p>
                  </div>
                  <Badge
                    variant={
                      ex.status === 'COMPLETED'
                        ? 'success'
                        : ex.status === 'FAILED'
                          ? 'danger'
                          : 'warning'
                    }
                  >
                    {ex.status}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {ex.nodeExecutions.map((ne) => (
                    <Badge key={ne.id} variant={ne.status === 'COMPLETED' ? 'neutral' : 'warning'}>
                      {ne.label} ({ne.status})
                    </Badge>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
