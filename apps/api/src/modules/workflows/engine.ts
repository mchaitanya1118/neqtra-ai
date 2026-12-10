import { prisma, type Prisma } from '@neqtra/database';
import {
  evaluateConditionGroup,
  redactSensitivePayload,
  type ConditionGroup,
} from './condition-evaluator.js';
import type { WorkflowDefinitionEdge, WorkflowDefinitionNode } from './templates.js';
import {
  enforceAIUsageBudget,
  getAIEngine,
  recordAIUsage,
  resolveProviderRuntimeConfig,
} from '../ai/ai.runtime.js';
import { recordActivityEvent } from '../../lib/activity.js';

interface WorkflowGraph {
  nodes: WorkflowDefinitionNode[];
  edges: WorkflowDefinitionEdge[];
}

/**
 * Executes a WorkflowExecution starting from `startNodeKey` (or the trigger node).
 * - Uses immutable WorkflowVersion definition when present.
 * - Persists per-node checkpoints in WorkflowNodeExecution (idempotent resume).
 * - Pauses cleanly on `delay` (creates persistent WorkflowSchedule) and `request_approval` (creates WorkflowApproval).
 * - Redacts sensitive fields before storing logs.
 */
export async function executeWorkflowRun(input: {
  executionId: string;
  startNodeKey?: string;
  branchOverride?: 'approved' | 'rejected';
  actorId?: string | null;
}): Promise<void> {
  const exec = await prisma.workflowExecution.findUnique({
    where: { id: input.executionId },
    include: {
      workflow: true,
      version: true,
      nodeExecutions: true,
    },
  });
  if (!exec || exec.status === 'CANCELLED') return;

  const organizationId = exec.organizationId ?? exec.workflow.organizationId;
  const workspaceId = exec.workspaceId ?? exec.workflow.workspaceId;
  const graph = ((exec.version?.definition ?? exec.workflow.definition) as unknown as WorkflowGraph) ?? {
    nodes: [],
    edges: [],
  };

  const nodeMap = new Map(graph.nodes.map((n) => [n.nodeKey, n]));
  const completedKeys = new Set(
    exec.nodeExecutions.filter((ne) => ne.status === 'COMPLETED').map((ne) => ne.nodeKey)
  );

  const context: Record<string, unknown> = {
    trigger: (exec.triggerData as Record<string, unknown>) ?? {},
    ...((exec.contextData as Record<string, unknown>) ?? {}),
  };

  await prisma.workflowExecution.update({
    where: { id: exec.id },
    data: { status: 'RUNNING' },
  });

  const runStart = Date.now();
  let currentKey: string | undefined =
    input.startNodeKey ?? graph.nodes.find((n) => n.nodeType === 'trigger')?.nodeKey ?? graph.nodes[0]?.nodeKey;

  // If resuming from an approval node, jump straight to the approved/rejected branch target
  if (input.startNodeKey && input.branchOverride) {
    const branchEdge =
      graph.edges.find(
        (e) => e.sourceNodeKey === input.startNodeKey && e.conditionBranch === input.branchOverride
      ) ??
      graph.edges.find(
        (e) => e.sourceNodeKey === input.startNodeKey && (!e.conditionBranch || e.conditionBranch === 'default')
      );
    currentKey = branchEdge?.targetNodeKey;
  }

  let steps = 0;
  const MAX_STEPS = 40;

  try {
    while (currentKey && steps < MAX_STEPS) {
      steps++;
      const node = nodeMap.get(currentKey);
      if (!node) break;

      await prisma.workflowExecution.update({
        where: { id: exec.id },
        data: { currentNodeKey: node.nodeKey },
      });

      // Skip already-completed checkpointed node to prevent duplicate external actions
      if (completedKeys.has(node.nodeKey)) {
        const nextEdge = graph.edges.find((e) => e.sourceNodeKey === node.nodeKey);
        currentKey = nextEdge?.targetNodeKey;
        continue;
      }

      const nodeStart = Date.now();
      let nodeOutput: Record<string, unknown> = {};
      let chosenBranch: string | undefined;

      if (node.nodeType === 'trigger') {
        nodeOutput = { triggered: true, event: node.config.event ?? exec.triggerEvent };
      } else if (node.nodeType === 'condition') {
        const group: ConditionGroup = {
          logic: node.config.logic === 'OR' ? 'OR' : 'AND',
          rules: Array.isArray(node.config.rules) ? (node.config.rules as ConditionGroup['rules']) : [],
        };
        const matched = evaluateConditionGroup(group, context);
        chosenBranch = matched ? 'true' : 'false';
        nodeOutput = { matched, branch: chosenBranch };
      } else if (node.nodeType === 'ai_classify') {
        await enforceAIUsageBudget(organizationId, workspaceId);
        const runtime = await resolveProviderRuntimeConfig({ organizationId });
        const text = String(
          (context.trigger as Record<string, unknown>)?.messageText ??
            (context.trigger as Record<string, unknown>)?.notes ??
            'Inbound sales inquiry'
        );
        const { classification, safety, completion } = await getAIEngine().classifyMessage({
          config: runtime,
          messageText: text,
        });
        await recordAIUsage({
          organizationId,
          workspaceId,
          userId: input.actorId ?? null,
          providerType: completion.providerType,
          modelKey: completion.modelKey,
          requestType: 'workflow_ai_classify',
          inputTokens: completion.inputTokens,
          outputTokens: completion.outputTokens,
          estimatedCostUsd: completion.estimatedCostUsd,
          latencyMs: completion.latencyMs,
        });
        nodeOutput = { classification, safety };
      } else if (node.nodeType === 'crm_add_note') {
        const leadId = String((context.trigger as Record<string, unknown>)?.leadId ?? '');
        const content = String(node.config.content ?? 'Automated workflow note');
        if (leadId && input.actorId) {
          const lead = await prisma.lead.findFirst({
            where: { id: leadId, organizationId, deletedAt: null },
          });
          if (lead) {
            const note = await prisma.internalNote.create({
              data: {
                organizationId,
                workspaceId: lead.workspaceId,
                leadId: lead.id,
                authorId: input.actorId,
                content,
              },
            });
            await recordActivityEvent({
              organizationId,
              workspaceId: lead.workspaceId,
              actorId: input.actorId,
              leadId: lead.id,
              eventType: 'NOTE_ADDED',
              title: `Workflow "${exec.workflow.name}" added note`,
              description: content.slice(0, 140),
            });
            nodeOutput = { noteId: note.id, leadId: lead.id };
          } else {
            nodeOutput = { skipped: true, reason: 'Lead not found in tenant' };
          }
        } else {
          nodeOutput = { skipped: true, reason: 'No leadId in trigger payload' };
        }
      } else if (node.nodeType === 'crm_update_lead') {
        const leadId = String((context.trigger as Record<string, unknown>)?.leadId ?? '');
        const nextStatus = typeof node.config.status === 'string' ? node.config.status : undefined;
        if (leadId && nextStatus) {
          const updated = await prisma.lead.updateMany({
            where: { id: leadId, organizationId, deletedAt: null },
            data: { status: nextStatus },
          });
          nodeOutput = { updatedCount: updated.count, status: nextStatus };
        } else {
          nodeOutput = { skipped: true };
        }
      } else if (node.nodeType === 'comm_notify_team') {
        const title = String(node.config.title ?? `Workflow alert: ${exec.workflow.name}`);
        const body = String(node.config.body ?? `Triggered by ${exec.triggerEvent ?? 'workflow'}`);
        const members = await prisma.organizationMember.findMany({
          where: { organizationId },
          select: { userId: true },
          take: 10,
        });
        if (members.length) {
          await prisma.notification.createMany({
            data: members.map((m) => ({
              organizationId,
              userId: m.userId,
              type: 'WORKFLOW_ALERT',
              title,
              body,
              linkUrl: `/app/automations`,
            })),
          });
        }
        nodeOutput = { notifiedUsers: members.length, title };
      } else if (node.nodeType === 'delay') {
        const durationMin = Math.max(1, Number(node.config.durationMinutes ?? 60));
        const resumeAt = new Date(Date.now() + durationMin * 60 * 1000);
        const nextEdge = graph.edges.find((e) => e.sourceNodeKey === node.nodeKey);

        await prisma.workflowNodeExecution.upsert({
          where: { executionId_nodeKey: { executionId: exec.id, nodeKey: node.nodeKey } },
          update: {
            status: 'WAITING',
            outputData: { resumeAt: resumeAt.toISOString(), durationMinutes: durationMin },
            durationMs: Date.now() - nodeStart,
          },
          create: {
            executionId: exec.id,
            nodeKey: node.nodeKey,
            nodeType: node.nodeType,
            label: node.label,
            status: 'WAITING',
            inputData: redactSensitivePayload(node.config) as Prisma.InputJsonValue,
            outputData: { resumeAt: resumeAt.toISOString(), durationMinutes: durationMin },
            durationMs: Date.now() - nodeStart,
          },
        });

        if (nextEdge) {
          await prisma.workflowSchedule.create({
            data: {
              organizationId,
              workspaceId,
              workflowId: exec.workflowId,
              executionId: exec.id,
              nextNodeKey: nextEdge.targetNodeKey,
              resumeAt,
              timezone: String(node.config.timezone ?? 'UTC'),
              businessHoursOnly: Boolean(node.config.businessHoursOnly),
            },
          });
        }

        await prisma.workflowExecution.update({
          where: { id: exec.id },
          data: {
            status: 'WAITING',
            contextData: redactSensitivePayload(context) as Prisma.InputJsonValue,
            durationMs: Date.now() - runStart,
          },
        });
        return;
      } else if (node.nodeType === 'request_approval') {
        const approval = await prisma.workflowApproval.create({
          data: {
            organizationId,
            workspaceId,
            executionId: exec.id,
            nodeKey: node.nodeKey,
            actionSummary: String(node.config.actionSummary ?? `Approve step: ${node.label}`),
            proposedPayload: redactSensitivePayload({
              nodeConfig: node.config,
              context,
            }) as Prisma.InputJsonValue,
            timeoutPolicy: String(node.config.timeoutPolicy ?? 'REMAIN_PAUSED'),
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        });

        await prisma.workflowNodeExecution.upsert({
          where: { executionId_nodeKey: { executionId: exec.id, nodeKey: node.nodeKey } },
          update: {
            status: 'AWAITING_APPROVAL',
            outputData: { approvalId: approval.id },
            durationMs: Date.now() - nodeStart,
          },
          create: {
            executionId: exec.id,
            nodeKey: node.nodeKey,
            nodeType: node.nodeType,
            label: node.label,
            status: 'AWAITING_APPROVAL',
            inputData: redactSensitivePayload(node.config) as Prisma.InputJsonValue,
            outputData: { approvalId: approval.id },
            durationMs: Date.now() - nodeStart,
          },
        });

        await prisma.workflowExecution.update({
          where: { id: exec.id },
          data: {
            status: 'AWAITING_APPROVAL',
            contextData: redactSensitivePayload(context) as Prisma.InputJsonValue,
            durationMs: Date.now() - runStart,
          },
        });
        return;
      } else {
        nodeOutput = { executed: true, nodeType: node.nodeType };
      }

      context[node.nodeKey] = nodeOutput;
      completedKeys.add(node.nodeKey);

      await prisma.workflowNodeExecution.upsert({
        where: { executionId_nodeKey: { executionId: exec.id, nodeKey: node.nodeKey } },
        update: {
          status: 'COMPLETED',
          outputData: redactSensitivePayload(nodeOutput) as Prisma.InputJsonValue,
          durationMs: Date.now() - nodeStart,
          completedAt: new Date(),
        },
        create: {
          executionId: exec.id,
          nodeKey: node.nodeKey,
          nodeType: node.nodeType,
          label: node.label,
          status: 'COMPLETED',
          inputData: redactSensitivePayload(node.config) as Prisma.InputJsonValue,
          outputData: redactSensitivePayload(nodeOutput) as Prisma.InputJsonValue,
          durationMs: Date.now() - nodeStart,
          completedAt: new Date(),
        },
      });

      const outgoing = graph.edges.filter((e) => e.sourceNodeKey === node.nodeKey);
      const nextEdge = chosenBranch
        ? outgoing.find((e) => e.conditionBranch === chosenBranch) ??
          outgoing.find((e) => e.conditionBranch === 'default')
        : outgoing[0];
      currentKey = nextEdge?.targetNodeKey;
    }

    await prisma.workflowExecution.update({
      where: { id: exec.id },
      data: {
        status: 'COMPLETED',
        contextData: redactSensitivePayload(context) as Prisma.InputJsonValue,
        durationMs: Date.now() - runStart,
        completedAt: new Date(),
      },
    });

    await prisma.workflow.update({
      where: { id: exec.workflowId },
      data: {
        lastExecutedAt: new Date(),
        totalExecutions: { increment: 1 },
        successfulExecutions: { increment: 1 },
      },
    });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Workflow execution failed';
    await prisma.workflowExecution.update({
      where: { id: exec.id },
      data: {
        status: 'FAILED',
        error: errMsg,
        durationMs: Date.now() - runStart,
        completedAt: new Date(),
      },
    });
    await prisma.workflow.update({
      where: { id: exec.workflowId },
      data: {
        lastExecutedAt: new Date(),
        totalExecutions: { increment: 1 },
      },
    });
  }
}
