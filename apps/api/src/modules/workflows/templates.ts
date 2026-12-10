export interface WorkflowDefinitionNode {
  nodeKey: string;
  nodeType: string;
  label: string;
  positionX: number;
  positionY: number;
  config: Record<string, unknown>;
}

export interface WorkflowDefinitionEdge {
  sourceNodeKey: string;
  targetNodeKey: string;
  conditionBranch?: 'true' | 'false' | 'approved' | 'rejected' | 'default';
  label?: string;
}

export interface WorkflowTemplateDef {
  key: string;
  name: string;
  description: string;
  category: string;
  triggerType: string;
  requiredIntegrations: string[];
  requiredPermissions: string[];
  definition: {
    nodes: WorkflowDefinitionNode[];
    edges: WorkflowDefinitionEdge[];
  };
}

export const WORKFLOW_TEMPLATES: WorkflowTemplateDef[] = [
  {
    key: 'new-lead-ai-qualify-assign',
    name: 'New Lead → AI Qualification → Assign Sales Rep',
    description: 'Automatically scores new inbound leads and notifies senior reps for hot prospects.',
    category: 'Lead Qualification',
    triggerType: 'lead.created',
    requiredIntegrations: [],
    requiredPermissions: ['leads:write', 'agents:read'],
    definition: {
      nodes: [
        { nodeKey: 'trigger_1', nodeType: 'trigger', label: 'New Lead Created', positionX: 80, positionY: 120, config: { event: 'lead.created' } },
        { nodeKey: 'cond_1', nodeType: 'condition', label: 'Score >= 80?', positionX: 340, positionY: 120, config: { logic: 'AND', rules: [{ field: 'trigger.score', operator: 'gte', value: 80 }] } },
        { nodeKey: 'crm_1', nodeType: 'crm_add_note', label: 'Tag High-Priority Note', positionX: 620, positionY: 60, config: { content: 'Auto-qualified as High-Priority lead (score >= 80).' } },
        { nodeKey: 'notify_1', nodeType: 'comm_notify_team', label: 'Notify Sales Team', positionX: 620, positionY: 200, config: { title: 'Lead entered nurture track' } },
      ],
      edges: [
        { sourceNodeKey: 'trigger_1', targetNodeKey: 'cond_1' },
        { sourceNodeKey: 'cond_1', targetNodeKey: 'crm_1', conditionBranch: 'true', label: 'Hot (>=80)' },
        { sourceNodeKey: 'cond_1', targetNodeKey: 'notify_1', conditionBranch: 'false', label: 'Nurture (<80)' },
      ],
    },
  },
  {
    key: 'new-lead-ai-score-crm',
    name: 'New Lead → AI Score → CRM Update',
    description: 'Classifies initial lead inquiry and updates CRM score and stage.',
    category: 'CRM Automation',
    triggerType: 'lead.created',
    requiredIntegrations: [],
    requiredPermissions: ['leads:write'],
    definition: {
      nodes: [
        { nodeKey: 'trigger_1', nodeType: 'trigger', label: 'New Lead Created', positionX: 80, positionY: 120, config: { event: 'lead.created' } },
        { nodeKey: 'ai_1', nodeType: 'ai_classify', label: 'AI Classify Inquiry', positionX: 340, positionY: 120, config: {} },
        { nodeKey: 'crm_1', nodeType: 'crm_update_lead', label: 'Update Lead Status', positionX: 600, positionY: 120, config: { status: 'Engaged' } },
      ],
      edges: [
        { sourceNodeKey: 'trigger_1', targetNodeKey: 'ai_1' },
        { sourceNodeKey: 'ai_1', targetNodeKey: 'crm_1' },
      ],
    },
  },
  {
    key: 'incoming-email-ai-classify',
    name: 'Incoming Email → AI Classification → Unified Inbox',
    description: 'Detects intent and sentiment on every inbound email.',
    category: 'Inbox Triage',
    triggerType: 'email.received',
    requiredIntegrations: ['GMAIL'],
    requiredPermissions: ['inbox:reply'],
    definition: {
      nodes: [
        { nodeKey: 'trigger_1', nodeType: 'trigger', label: 'Incoming Email', positionX: 80, positionY: 120, config: { event: 'email.received' } },
        { nodeKey: 'ai_1', nodeType: 'ai_classify', label: 'AI Intent Detection', positionX: 360, positionY: 120, config: {} },
      ],
      edges: [{ sourceNodeKey: 'trigger_1', targetNodeKey: 'ai_1' }],
    },
  },
  {
    key: 'incoming-email-ai-reply-approval',
    name: 'Incoming Email → AI Reply → Human Approval → Send Email',
    description: 'Drafts a RAG-grounded reply, pauses for human approval, then dispatches.',
    category: 'Human-in-the-Loop',
    triggerType: 'email.received',
    requiredIntegrations: ['GMAIL'],
    requiredPermissions: ['inbox:approve', 'inbox:reply'],
    definition: {
      nodes: [
        { nodeKey: 'trigger_1', nodeType: 'trigger', label: 'Incoming Email', positionX: 60, positionY: 120, config: { event: 'email.received' } },
        { nodeKey: 'ai_1', nodeType: 'ai_classify', label: 'AI Classify Message', positionX: 280, positionY: 120, config: {} },
        { nodeKey: 'approval_1', nodeType: 'request_approval', label: 'Human Approval Gate', positionX: 520, positionY: 120, config: { actionSummary: 'Approve AI-drafted email reply' } },
        { nodeKey: 'notify_1', nodeType: 'comm_notify_team', label: 'Log Approved Dispatch', positionX: 760, positionY: 120, config: { title: 'Approved reply executed' } },
      ],
      edges: [
        { sourceNodeKey: 'trigger_1', targetNodeKey: 'ai_1' },
        { sourceNodeKey: 'ai_1', targetNodeKey: 'approval_1' },
        { sourceNodeKey: 'approval_1', targetNodeKey: 'notify_1', conditionBranch: 'approved', label: 'Approved' },
      ],
    },
  },
  {
    key: 'positive-reply-notify-task',
    name: 'Positive Reply → Notify Sales Team → Create Task',
    description: 'Alerts account executives immediately when a prospect replies positively.',
    category: 'Sales Alerts',
    triggerType: 'reply.positive',
    requiredIntegrations: [],
    requiredPermissions: ['inbox:read', 'leads:write'],
    definition: {
      nodes: [
        { nodeKey: 'trigger_1', nodeType: 'trigger', label: 'Positive Reply Received', positionX: 80, positionY: 120, config: { event: 'reply.positive' } },
        { nodeKey: 'notify_1', nodeType: 'comm_notify_team', label: 'In-App Sales Alert', positionX: 340, positionY: 120, config: { title: 'Positive sales reply received!' } },
        { nodeKey: 'crm_1', nodeType: 'crm_add_note', label: 'Add Follow-up Note', positionX: 600, positionY: 120, config: { content: 'Prospect replied positively — follow up within 2 hours.' } },
      ],
      edges: [
        { sourceNodeKey: 'trigger_1', targetNodeKey: 'notify_1' },
        { sourceNodeKey: 'notify_1', targetNodeKey: 'crm_1' },
      ],
    },
  },
  {
    key: 'lead-no-reply-followup-delay',
    name: 'Lead Not Responding → Delay 48h → Follow-up',
    description: 'Waits 48 hours using a persistent schedule, then reminds the sales rep.',
    category: 'Follow-ups',
    triggerType: 'lead.updated',
    requiredIntegrations: [],
    requiredPermissions: ['leads:write'],
    definition: {
      nodes: [
        { nodeKey: 'trigger_1', nodeType: 'trigger', label: 'Lead Contacted', positionX: 80, positionY: 120, config: { event: 'lead.updated' } },
        { nodeKey: 'delay_1', nodeType: 'delay', label: 'Wait 48 Hours', positionX: 340, positionY: 120, config: { durationMinutes: 2880 } },
        { nodeKey: 'notify_1', nodeType: 'comm_notify_team', label: 'Follow-up Due Reminder', positionX: 600, positionY: 120, config: { title: '48h follow-up due' } },
      ],
      edges: [
        { sourceNodeKey: 'trigger_1', targetNodeKey: 'delay_1' },
        { sourceNodeKey: 'delay_1', targetNodeKey: 'notify_1' },
      ],
    },
  },
  {
    key: 'meeting-request-approval-book',
    name: 'Meeting Request → Check Availability → Approval → Book',
    description: 'Routes meeting requests through human approval before calendar confirmation.',
    category: 'Scheduling',
    triggerType: 'meeting.requested',
    requiredIntegrations: ['GOOGLE_CALENDAR'],
    requiredPermissions: ['meetings:write'],
    definition: {
      nodes: [
        { nodeKey: 'trigger_1', nodeType: 'trigger', label: 'Meeting Request Detected', positionX: 80, positionY: 120, config: { event: 'meeting.requested' } },
        { nodeKey: 'approval_1', nodeType: 'request_approval', label: 'Confirm Proposed Slot', positionX: 360, positionY: 120, config: { actionSummary: 'Approve calendar slot booking' } },
      ],
      edges: [{ sourceNodeKey: 'trigger_1', targetNodeKey: 'approval_1' }],
    },
  },
  {
    key: 'whatsapp-inquiry-ai-triage',
    name: 'WhatsApp Inquiry → AI Intent Detection → Assign Agent',
    description: 'Classifies incoming WhatsApp Business messages and notifies the assigned rep.',
    category: 'Messaging',
    triggerType: 'whatsapp.received',
    requiredIntegrations: ['WHATSAPP_BUSINESS'],
    requiredPermissions: ['inbox:assign'],
    definition: {
      nodes: [
        { nodeKey: 'trigger_1', nodeType: 'trigger', label: 'WhatsApp Message', positionX: 80, positionY: 120, config: { event: 'whatsapp.received' } },
        { nodeKey: 'ai_1', nodeType: 'ai_classify', label: 'AI Classify WhatsApp', positionX: 340, positionY: 120, config: {} },
      ],
      edges: [{ sourceNodeKey: 'trigger_1', targetNodeKey: 'ai_1' }],
    },
  },
  {
    key: 'high-value-lead-slack-alert',
    name: 'High-Value Lead → Priority Assignment → Slack Alert',
    description: 'Checks deal value >= $10,000 and alerts revenue leadership.',
    category: 'Enterprise Sales',
    triggerType: 'lead.created',
    requiredIntegrations: ['SLACK'],
    requiredPermissions: ['leads:write'],
    definition: {
      nodes: [
        { nodeKey: 'trigger_1', nodeType: 'trigger', label: 'New Lead', positionX: 80, positionY: 120, config: { event: 'lead.created' } },
        { nodeKey: 'cond_1', nodeType: 'condition', label: 'Deal >= $10k?', positionX: 340, positionY: 120, config: { logic: 'AND', rules: [{ field: 'trigger.dealValueCents', operator: 'gte', value: 1000000 }] } },
        { nodeKey: 'notify_1', nodeType: 'comm_notify_team', label: 'Enterprise Deal Alert', positionX: 600, positionY: 120, config: { title: 'High-value lead ($10k+) captured' } },
      ],
      edges: [
        { sourceNodeKey: 'trigger_1', targetNodeKey: 'cond_1' },
        { sourceNodeKey: 'cond_1', targetNodeKey: 'notify_1', conditionBranch: 'true', label: '>= $10k' },
      ],
    },
  },
  {
    key: 'website-lead-crm-welcome',
    name: 'New Website Lead → CRM Update → Welcome Note',
    description: 'Tags inbound website signups and logs welcome onboarding activity.',
    category: 'Inbound',
    triggerType: 'form.submitted',
    requiredIntegrations: [],
    requiredPermissions: ['leads:write'],
    definition: {
      nodes: [
        { nodeKey: 'trigger_1', nodeType: 'trigger', label: 'Form Submitted', positionX: 80, positionY: 120, config: { event: 'form.submitted' } },
        { nodeKey: 'crm_1', nodeType: 'crm_add_note', label: 'Record Form Submission', positionX: 360, positionY: 120, config: { content: 'Website lead captured via form automation.' } },
      ],
      edges: [{ sourceNodeKey: 'trigger_1', targetNodeKey: 'crm_1' }],
    },
  },
  {
    key: 'stage-changed-followup',
    name: 'Lead Stage Changed → Trigger Follow-up',
    description: 'Schedules a follow-up reminder whenever a lead moves to Proposal Sent.',
    category: 'Pipeline',
    triggerType: 'lead.stage_changed',
    requiredIntegrations: [],
    requiredPermissions: ['leads:write'],
    definition: {
      nodes: [
        { nodeKey: 'trigger_1', nodeType: 'trigger', label: 'Stage Changed', positionX: 80, positionY: 120, config: { event: 'lead.stage_changed' } },
        { nodeKey: 'notify_1', nodeType: 'comm_notify_team', label: 'Proposal Follow-up Alert', positionX: 360, positionY: 120, config: { title: 'Lead advanced in pipeline' } },
      ],
      edges: [{ sourceNodeKey: 'trigger_1', targetNodeKey: 'notify_1' }],
    },
  },
  {
    key: 'qualified-lead-meeting-task',
    name: 'Qualified Lead → Create Meeting Task',
    description: 'Alerts rep to propose demo times when a lead reaches Qualified.',
    category: 'Pipeline',
    triggerType: 'lead.stage_changed',
    requiredIntegrations: [],
    requiredPermissions: ['meetings:write'],
    definition: {
      nodes: [
        { nodeKey: 'trigger_1', nodeType: 'trigger', label: 'Lead Qualified', positionX: 80, positionY: 120, config: { event: 'lead.stage_changed' } },
        { nodeKey: 'crm_1', nodeType: 'crm_add_note', label: 'Add Demo Task Note', positionX: 360, positionY: 120, config: { content: 'Action required: send calendar slots for product demo.' } },
      ],
      edges: [{ sourceNodeKey: 'trigger_1', targetNodeKey: 'crm_1' }],
    },
  },
  {
    key: 'n8n-webhook-ai-crm',
    name: 'n8n Webhook → AI Processing → CRM Update',
    description: 'Processes external n8n events through Neqtra AI classification and updates CRM.',
    category: 'n8n & Webhooks',
    triggerType: 'n8n.received',
    requiredIntegrations: ['N8N'],
    requiredPermissions: ['leads:write'],
    definition: {
      nodes: [
        { nodeKey: 'trigger_1', nodeType: 'trigger', label: 'n8n Event Received', positionX: 80, positionY: 120, config: { event: 'n8n.received' } },
        { nodeKey: 'ai_1', nodeType: 'ai_classify', label: 'AI Process Payload', positionX: 340, positionY: 120, config: {} },
        { nodeKey: 'n8n_1', nodeType: 'n8n_trigger', label: 'Callback n8n Workflow', positionX: 600, positionY: 120, config: {} },
      ],
      edges: [
        { sourceNodeKey: 'trigger_1', targetNodeKey: 'ai_1' },
        { sourceNodeKey: 'ai_1', targetNodeKey: 'n8n_1' },
      ],
    },
  },
  {
    key: 'inactive-lead-reengagement',
    name: 'Inactive Lead → Delay 7d → Re-engagement Check',
    description: 'Schedules a 7-day re-engagement checkpoint for dormant warm leads.',
    category: 'Nurture',
    triggerType: 'schedule.daily',
    requiredIntegrations: [],
    requiredPermissions: ['leads:write'],
    definition: {
      nodes: [
        { nodeKey: 'trigger_1', nodeType: 'trigger', label: 'Scheduled Check', positionX: 80, positionY: 120, config: { event: 'schedule.daily' } },
        { nodeKey: 'delay_1', nodeType: 'delay', label: 'Wait 7 Days', positionX: 340, positionY: 120, config: { durationMinutes: 10080 } },
        { nodeKey: 'notify_1', nodeType: 'comm_notify_team', label: 'Re-engage Lead Alert', positionX: 600, positionY: 120, config: { title: 'Dormant lead ready for re-engagement' } },
      ],
      edges: [
        { sourceNodeKey: 'trigger_1', targetNodeKey: 'delay_1' },
        { sourceNodeKey: 'delay_1', targetNodeKey: 'notify_1' },
      ],
    },
  },
  {
    key: 'support-inquiry-ai-escalate',
    name: 'Customer Support Inquiry → AI Classification → Assign Team',
    description: 'Detects existing customer support requests and notifies support leads.',
    category: 'Support',
    triggerType: 'message.received',
    requiredIntegrations: [],
    requiredPermissions: ['inbox:assign'],
    definition: {
      nodes: [
        { nodeKey: 'trigger_1', nodeType: 'trigger', label: 'Incoming Message', positionX: 80, positionY: 120, config: { event: 'message.received' } },
        { nodeKey: 'ai_1', nodeType: 'ai_classify', label: 'AI Triage Support', positionX: 340, positionY: 120, config: {} },
        { nodeKey: 'notify_1', nodeType: 'comm_notify_team', label: 'Alert Support Team', positionX: 600, positionY: 120, config: { title: 'Support inquiry triaged by AI' } },
      ],
      edges: [
        { sourceNodeKey: 'trigger_1', targetNodeKey: 'ai_1' },
        { sourceNodeKey: 'ai_1', targetNodeKey: 'notify_1' },
      ],
    },
  },
];
