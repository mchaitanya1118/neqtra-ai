import { Link } from 'react-router-dom';
import { Check, ArrowRight } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Badge, Card } from '../../components/ui/Primitives';

export function FeaturesPage() {
  const modules = [
    'Unified Multi-Channel Inbox with SSE real-time updates',
    'AI Agent Builder with 7 specialized sales agent types',
    'Multi-provider AI Engine (OpenAI, Gemini, Anthropic, Ollama)',
    'Lightweight Lead CRM & customizable 8-stage Sales Pipeline',
    'Tenant-isolated RAG Knowledge Base (PDF, DOCX, CSV, URLs, FAQs)',
    'Rule-based Follow-up Automation & Visual Workflow Builder',
    'Verified Calendar Booking (Google, Microsoft, Cal.com, Calendly)',
    'Stripe & Razorpay SaaS Billing + Platform Super Admin Console',
  ];

  return (
    <div className="max-w-5xl mx-auto px-6 py-16">
      <Badge variant="brand">Platform Architecture</Badge>
      <h1 className="text-3xl md:text-4xl font-display font-bold mt-3">
        Everything required to run an autonomous AI sales operation
      </h1>
      <p className="text-sm text-[#4B5563] mt-3 max-w-2xl leading-relaxed">
        Neqtra AI unifies inbox management, CRM pipelines, AI intelligence, and verified scheduling
        into a single multi-tenant SaaS workspace.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-10">
        {modules.map((m) => (
          <Card key={m} className="p-5 flex items-start gap-3">
            <Check className="h-4 w-4 text-[#059669] shrink-0 mt-0.5" />
            <span className="text-sm font-medium text-[#111827]">{m}</span>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function AgentsPublicPage() {
  const agents = [
    { name: 'Sales Reply Agent', desc: 'Drafts and sends contextual responses grounded in your approved knowledge base.' },
    { name: 'Lead Qualification Agent', desc: 'Scores inbound enquiries against BANT/MEDDIC criteria and updates CRM stages.' },
    { name: 'Follow-up Agent', desc: 'Schedules and executes timely follow-ups when prospects go quiet or ask to reconnect later.' },
    { name: 'Meeting Booking Agent', desc: 'Checks live calendar availability and books verified sales demos.' },
    { name: 'Customer Support Agent', desc: 'Triages existing customer inquiries and escalates sensitive issues to human teams.' },
    { name: 'Lead Research Agent', desc: 'Extracts company, role, and intent signals from incoming conversations.' },
    { name: 'Email Classification Agent', desc: 'Categorizes every inbound reply across 11 structured intent categories.' },
  ];

  return (
    <div className="max-w-5xl mx-auto px-6 py-16">
      <Badge variant="brand">AI Workforce</Badge>
      <h1 className="text-3xl md:text-4xl font-display font-bold mt-3">
        Seven purpose-built AI sales agents
      </h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-10">
        {agents.map((a) => (
          <Card key={a.name} className="p-5">
            <h3 className="text-base font-semibold text-[#111827]">{a.name}</h3>
            <p className="text-sm text-[#4B5563] mt-1.5 leading-relaxed">{a.desc}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function IntegrationsPublicPage() {
  const groups = [
    { title: 'Email & Outbound', items: ['Gmail / Google Workspace', 'Microsoft Outlook / 365', 'SMTP / IMAP', 'Instantly', 'Smartlead', 'Lemlist'] },
    { title: 'Calendar & Meetings', items: ['Google Calendar', 'Microsoft Calendar', 'Cal.com', 'Calendly'] },
    { title: 'CRM & Messaging', items: ['HubSpot', 'Salesforce', 'Pipedrive', 'Slack', 'WhatsApp Business', 'Authorized LinkedIn Partner API'] },
    { title: 'Automation & Data', items: ['n8n Webhooks & API', 'Google Sheets', 'Custom Webhooks'] },
  ];

  return (
    <div className="max-w-5xl mx-auto px-6 py-16">
      <Badge variant="brand">Ecosystem</Badge>
      <h1 className="text-3xl md:text-4xl font-display font-bold mt-3">
        Official, encrypted, health-monitored integrations
      </h1>
      <p className="text-sm text-[#4B5563] mt-3 max-w-2xl">
        All integration credentials are encrypted with AES-256-GCM server-side. Connections are
        marked active only after real authentication and health verification succeed.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-10">
        {groups.map((g) => (
          <Card key={g.title} className="p-6">
            <h3 className="text-sm font-semibold text-[#111827] mb-3">{g.title}</h3>
            <div className="flex flex-wrap gap-2">
              {g.items.map((item) => (
                <Badge key={item} variant="neutral">
                  {item}
                </Badge>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function PricingPage() {
  const plans = [
    {
      name: 'Starter',
      price: '$49',
      desc: 'For solo founders and early sales teams.',
      features: ['1 Workspace', '2 AI Agents', '1,000 AI Credits / mo', 'Unified Inbox', 'Basic Analytics'],
    },
    {
      name: 'Growth',
      price: '$149',
      desc: 'For scaling revenue teams needing automation.',
      popular: true,
      features: ['5 Workspaces', '10 AI Agents', '10,000 AI Credits / mo', 'Visual Workflow Builder', 'Multi-Channel Integrations'],
    },
    {
      name: 'Agency',
      price: '$399',
      desc: 'For agencies managing multiple client accounts.',
      features: ['25 Client Workspaces', '50 AI Agents', '50,000 AI Credits / mo', 'White-Label Options', 'Client Usage Controls'],
    },
    {
      name: 'Enterprise',
      price: 'Custom',
      desc: 'Custom limits, dedicated SLAs, and security.',
      features: ['Unlimited Workspaces', 'Custom AI Agent Limits', 'Custom Credit Pools', 'Priority Support', 'Custom Integrations'],
    },
  ];

  return (
    <div className="max-w-6xl mx-auto px-6 py-16">
      <div className="max-w-2xl">
        <Badge variant="brand">Transparent SaaS Pricing</Badge>
        <h1 className="text-3xl md:text-4xl font-display font-bold mt-3">
          Scale your AI sales team predictably
        </h1>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mt-10">
        {plans.map((p) => (
          <Card
            key={p.name}
            className={`p-6 flex flex-col justify-between ${
              p.popular ? 'border-[#111827] ring-1 ring-[#111827]' : ''
            }`}
          >
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-[#111827]">{p.name}</h3>
                {p.popular && <Badge variant="brand">Popular</Badge>}
              </div>
              <p className="text-3xl font-display font-bold text-[#111827] mt-4 tabular-nums">
                {p.price}
                {p.price !== 'Custom' && (
                  <span className="text-xs font-normal text-[#6B7280]"> /mo</span>
                )}
              </p>
              <p className="text-xs text-[#6B7280] mt-2">{p.desc}</p>
              <ul className="mt-6 space-y-2.5 text-xs text-[#374151]">
                {p.features.map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-[#059669]" /> {f}
                  </li>
                ))}
              </ul>
            </div>
            <Link to="/register" className="mt-8 block">
              <Button variant={p.popular ? 'primary' : 'secondary'} className="w-full">
                Get Started <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function ContactPage() {
  return (
    <div className="max-w-xl mx-auto px-6 py-16">
      <h1 className="text-3xl font-display font-bold text-[#111827]">Contact Neqtra AI</h1>
      <p className="text-sm text-[#4B5563] mt-2">
        Need enterprise volume pricing, custom integrations, or security documentation? Reach our
        team directly.
      </p>
      <Card className="p-6 mt-8 space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Sales</p>
          <p className="text-sm font-medium text-[#111827] mt-1">sales@neqtra.com</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Security</p>
          <p className="text-sm font-medium text-[#111827] mt-1">security@neqtra.com</p>
        </div>
      </Card>
    </div>
  );
}

export function LegalPage({ type }: { type: 'privacy' | 'terms' }) {
  const title = type === 'privacy' ? 'Privacy Policy' : 'Terms of Service';
  return (
    <div className="max-w-3xl mx-auto px-6 py-16 space-y-4">
      <h1 className="text-3xl font-display font-bold text-[#111827]">{title}</h1>
      <p className="text-xs text-[#6B7280]">Effective Date: December 2026</p>
      <p className="text-sm text-[#4B5563] leading-relaxed">
        Neqtra AI enforces strict multi-tenant data isolation, AES-256-GCM encryption for
        third-party credentials, opt-out and unsubscribe compliance, and comprehensive audit
        logging across all customer workspaces. Customer data is never shared across tenants.
      </p>
    </div>
  );
}
