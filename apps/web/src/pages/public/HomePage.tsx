import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  CalendarCheck,
  Inbox,
  ShieldCheck,
  Sparkles,
  Workflow,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Badge, Card } from '../../components/ui/Primitives';

const CAPABILITIES = [
  {
    icon: Inbox,
    title: 'Unified Multi-Channel Inbox',
    desc: 'Consolidate Gmail, Outlook, SMTP/IMAP, Instantly, Smartlead, and Lemlist replies into one real-time workspace.',
  },
  {
    icon: Bot,
    title: '7 Specialized AI Sales Agents',
    desc: 'Deploy dedicated agents for replies, lead qualification, follow-ups, meeting booking, support, research, and classification.',
  },
  {
    icon: ShieldCheck,
    title: 'Configurable Execution Modes',
    desc: 'Run agents in Suggest Only, Approval Required, or Autonomous mode per channel with strict guardrails.',
  },
  {
    icon: CalendarCheck,
    title: 'Verified AI Meeting Booking',
    desc: 'Check real-time availability across Google Calendar, Microsoft Calendar, Cal.com, and Calendly before confirming slots.',
  },
  {
    icon: Workflow,
    title: 'Visual Follow-Up Automation',
    desc: 'Trigger condition-aware workflows, CRM updates, human approvals, and optional n8n webhooks automatically.',
  },
  {
    icon: Sparkles,
    title: 'Multi-Tenant Agency Ready',
    desc: 'Isolate client workspaces, knowledge bases, credentials, and usage credits with enterprise RBAC.',
  },
];

export function HomePage() {
  return (
    <div>
      {/* Hero */}
      <section className="border-b border-[#E5E7EB] bg-[#F8F9FB]">
        <div className="max-w-6xl mx-auto px-6 py-20 md:py-28">
          <div className="max-w-3xl">
            <Badge variant="neutral" className="mb-5">
              Autonomous AI Sales & Lead Management SaaS
            </Badge>
            <h1 className="text-4xl md:text-6xl font-display font-bold tracking-tight text-[#111827] leading-[1.08]">
              Your AI Sales Team.
              <br />
              Always On.
            </h1>
            <p className="mt-6 text-base md:text-lg text-[#4B5563] leading-relaxed max-w-2xl">
              Neqtra AI connects your communication channels, classifies incoming lead intent,
              drafts grounded replies from your company knowledge base, and books qualified
              meetings — with human approval or full autonomy.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/register">
                <Button size="lg">
                  Deploy your first AI agent <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/features">
                <Button variant="secondary" size="lg">
                  Explore architecture
                </Button>
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#6B7280]">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" /> Strict tenant isolation
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" /> OpenAI, Gemini, Anthropic &
                Ollama
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" /> Zero hallucinated pricing
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
            Platform Capabilities
          </p>
          <h2 className="text-2xl md:text-3xl font-display font-bold text-[#111827] mt-2">
            Engineered for high-velocity sales teams and agencies
          </h2>
          <p className="text-sm text-[#4B5563] mt-3 leading-relaxed">
            Every workflow is backed by structured JSON validation, real database records, and
            verifiable third-party integrations.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <Card key={cap.title} className="p-6">
                <div className="h-9 w-9 rounded-lg bg-[#F1F3F6] border border-[#E5E7EB] flex items-center justify-center text-[#111827] mb-4">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="text-base font-semibold text-[#111827]">{cap.title}</h3>
                <p className="text-sm text-[#4B5563] mt-2 leading-relaxed">{cap.desc}</p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Execution Modes */}
      <section className="border-t border-[#E5E7EB] bg-[#F8F9FB]">
        <div className="max-w-6xl mx-auto px-6 py-20">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
              Control & Governance
            </p>
            <h2 className="text-2xl md:text-3xl font-display font-bold text-[#111827] mt-2">
              Three execution modes, configured per agent
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                mode: 'Mode 1',
                title: 'Suggest Only',
                desc: 'AI classifies intent and drafts personalized replies in the inbox sidebar. Your sales reps review and send.',
              },
              {
                mode: 'Mode 2',
                title: 'Approval Required',
                desc: 'AI queues ready-to-send responses in the Approval Queue. Managers approve, edit, or reject with one click.',
              },
              {
                mode: 'Mode 3',
                title: 'Autonomous',
                desc: 'AI responds, qualifies leads, updates CRM stages, and books verified meetings automatically within daily guardrails.',
              },
            ].map((item) => (
              <Card key={item.title} className="p-6">
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#6B7280]">
                  {item.mode}
                </span>
                <h3 className="text-lg font-semibold text-[#111827] mt-1">{item.title}</h3>
                <p className="text-sm text-[#4B5563] mt-2 leading-relaxed">{item.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
