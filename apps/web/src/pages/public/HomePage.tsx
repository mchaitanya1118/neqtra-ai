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
import { ProviderIcon } from '../../components/ui/ProviderIcon';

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
      <section className="border-b border-[#E5E7EB] bg-[#F8F9FB] min-h-[calc(100vh-4.75rem)] flex flex-col justify-between">
        <div className="flex-1 flex items-center">
          <div className="max-w-6xl w-full mx-auto px-6 py-10 lg:py-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
              <div className="lg:col-span-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1 text-xs font-medium text-[#374151] shadow-[0_1px_2px_rgba(16,24,40,0.04)] mb-6">
                  <span className="h-2 w-2 rounded-full bg-[#10B981]" />
                  Autonomous AI Sales &amp; Lead Management SaaS
                </div>
                <h1 className="text-4xl sm:text-5xl xl:text-[60px] font-display font-bold tracking-[-0.03em] text-[#111827] leading-[1.05]">
                  Your AI Sales Team.
                  <br />
                  Always{' '}
                  <span className="inline-flex items-baseline text-[#10B981]">
                    <span className="sr-only">O</span>
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      className="inline-block h-[0.75em] w-[0.75em] translate-y-[0.04em] mr-[0.02em]"
                    >
                      <path
                        d="M12 2.75V11.25"
                        stroke="currentColor"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                      />
                      <path
                        d="M17.3 5.7C19.55 7.25 21 9.85 21 12.8C21 17.75 16.97 21.75 12 21.75C7.03 21.75 3 17.75 3 12.8C3 9.85 4.45 7.25 6.7 5.7"
                        stroke="currentColor"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                      />
                    </svg>
                    n.
                  </span>
                </h1>
                <p className="mt-5 text-[15px] sm:text-base font-sans text-[#4B5563] leading-relaxed max-w-xl">
                  Neqtra AI connects your communication channels, classifies incoming lead intent,
                  drafts grounded replies from your company knowledge base, and books qualified
                  meetings — with human approval or full autonomy.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-2 h-11 px-6 rounded-full bg-[#111827] hover:bg-[#1F2937] text-white text-sm font-semibold shadow-sm transition-colors"
                  >
                    Deploy your first AI agent <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/features"
                    className="inline-flex items-center gap-2 h-11 px-6 rounded-full border border-[#D1D5DB] bg-white hover:bg-[#F3F4F6] text-[#111827] text-sm font-semibold transition-colors"
                  >
                    Explore architecture
                  </Link>
                </div>
                <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-sans text-[#6B7280]">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" /> Strict tenant isolation
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" /> OpenAI, Gemini,
                    Anthropic &amp; Ollama
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" /> Zero hallucinated
                    pricing
                  </span>
                </div>
              </div>

              <div className="lg:col-span-6 flex items-center justify-center">
                <div className="relative w-full max-w-[580px] overflow-hidden rounded-3xl">
                  <img
                    src="/hero-sales-ai.jpg"
                    alt="Neqtra AI classifying an incoming prospect reply, drafting an approved response, and booking a meeting automatically"
                    className="w-full h-auto scale-[1.06] object-cover"
                    style={{
                      maskImage:
                        'radial-gradient(ellipse 88% 88% at 50% 50%, black 72%, transparent 100%)',
                      WebkitMaskImage:
                        'radial-gradient(ellipse 88% 88% at 50% 50%, black 72%, transparent 100%)',
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom-of-fold Provider Trust Strip */}
        <div className="max-w-6xl w-full mx-auto px-6 pb-8 pt-2">
          <p className="text-center text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9CA3AF] mb-4">
            Works with the tools you already send from
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
            {[
              { key: 'smartlead', name: 'Smartlead' },
              { key: 'instantly', name: 'Instantly' },
              { key: 'emailbison', name: 'EmailBison' },
              { key: 'plusvibe', name: 'Plusvibe' },
              { key: 'lemlist', name: 'Lemlist' },
              { key: 'gmail', name: 'Gmail' },
              { key: 'outlook', name: 'Outlook' },
              { key: 'hubspot', name: 'HubSpot' },
              { key: 'slack', name: 'Slack' },
            ].map((tool) => (
              <div
                key={tool.key}
                className="inline-flex items-center gap-2 text-xs font-medium text-[#4B5563]"
              >
                <ProviderIcon provider={tool.key} size={17} />
                <span>{tool.name}</span>
              </div>
            ))}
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
