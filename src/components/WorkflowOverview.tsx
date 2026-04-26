import { Activity, Bot, Building2, CheckCircle2, ChevronLeft, Map, Radio, ShieldCheck, Siren, User, Wrench, Zap } from 'lucide-react';
import { cn } from '../lib/utils';

interface WorkflowOverviewProps {
  onBack: () => void;
}

const portalFlows = [
  {
    title: 'Guest Portal',
    icon: User,
    tone: 'border-blue-500 bg-blue-500/10 text-blue-300',
    steps: [
      ['Check-In', 'Scan QR code, enter name and room number, then detect floor.'],
      ['Emergency Alert', 'Press Raise Alert, send instantly, optionally select alert type.'],
      ['Live Tracking', 'See responder location, ETA, and safety instructions.'],
      ['Safety Confirmation', 'Confirm safety within 60 seconds after incident resolution.'],
    ],
  },
  {
    title: 'Hotel Portal',
    icon: Building2,
    tone: 'border-purple-500 bg-purple-500/10 text-purple-300',
    steps: [
      ['Setup', 'Register property, generate hotel code, upload floor plans, add staff.'],
      ['Receive Alert', 'Alert card appears and floor plan highlights affected zone.'],
      ['Monitor Response', 'See responder location, track ETA, and view live map.'],
      ['Broadcast', 'Send affected-floor messages with multi-language translation.'],
      ['Safety Tracker', 'Monitor alerted, confirmed, and unconfirmed guest counts.'],
    ],
  },
  {
    title: 'Responder Portal',
    icon: Zap,
    tone: 'border-orange-500 bg-orange-500/10 text-orange-300',
    steps: [
      ['Registration', 'Agency registers, defines coverage zone, then verifies manually.'],
      ['Alert Dispatch', 'Dispatch is scored by distance, type match, and reliability.'],
      ['Accept Alert', 'Acceptance activates GPS and unlocks the alert floor plan.'],
      ['En Route', 'Live location broadcasts to guest and hotel dashboards.'],
      ['Resolution', 'Mark resolved to trigger the safety confirmation loop.'],
    ],
  },
];

const technicalSystems = [
  ['Real-Time Scoped Event Broadcasting', 'Socket.io delivers different payloads to guest, hotel, and responder rooms simultaneously.'],
  ['Context-Sensitive Access Control', 'Floor plans unlock only for accepted active alerts and revoke after resolution.'],
  ['AI-Powered Natural Language Triage', 'Classifies type, scores severity, generates instructions, and translates without blocking dispatch.'],
  ['Responder Scoring Algorithm', 'Weighted scoring combines distance, type match, reliability, and 30-second cascade behavior.'],
  ['GPS Movement and Live Tracking', 'Responder GPS broadcasts from accept press to the guest map and hotel live map.'],
];

const innovations = [
  ['Delivery App UX for Emergencies', 'Live dot tracking with ETA gives a calm, familiar waiting pattern during high-stress response.'],
  ['Safety Confirmation Ping', 'The incident loop stays open until every affected guest confirms safety or staff checks manually.'],
  ['State-Based Floor Plan Access', 'Responders receive floor plans only for accepted active alerts.'],
];

export default function WorkflowOverview({ onBack }: WorkflowOverviewProps) {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/90 backdrop-blur px-6 py-4">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <button onClick={onBack} className="flex items-center gap-2 text-sm font-bold text-slate-400 transition-colors hover:text-white">
            <ChevronLeft className="h-4 w-4" />
            Portals
          </button>
          <div className="text-center">
            <div className="font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-cyan-300">Workflow Blueprint</div>
            <h1 className="text-2xl font-bold tracking-tight text-white">CrisisLink Interactive Breakdown</h1>
          </div>
          <div className="w-20" />
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-6 py-8">
        <section className="grid gap-5 lg:grid-cols-3">
          {portalFlows.map((flow) => (
            <div key={flow.title} className={cn('rounded-2xl border p-6 shadow-2xl', flow.tone)}>
              <div className="mb-5 flex items-center gap-4">
                <div className="rounded-2xl bg-white/10 p-3">
                  <flow.icon className="h-7 w-7" />
                </div>
                <h2 className="text-2xl font-bold">{flow.title}</h2>
              </div>
              <div className="space-y-3">
                {flow.steps.map(([title, body], index) => (
                  <div key={title} className="rounded-xl border border-white/10 bg-slate-950/55 p-4">
                    <div className="text-sm font-bold text-white">{index + 1}. {title}</div>
                    <p className="mt-2 text-sm leading-relaxed text-slate-200">{body}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>

        <section className="rounded-2xl border border-red-500/70 bg-red-950/30 p-7">
          <SectionTitle icon={Siren} title="Emergency Alert Lifecycle" tone="text-red-200" />
          <div className="mt-6 grid gap-4 md:grid-cols-4">
            {['Guest presses alert', 'Alert created', 'Responder scored', 'Dispatch sent'].map((step, index) => (
              <LifecycleCard key={step} number={index + 1} title={step} />
            ))}
          </div>
          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            <InfoPanel title="Guest View" body="Live tracking appears, responder ETA starts, and safety instructions arrive in the device language." tone="border-blue-400/70 bg-blue-500/10" />
            <InfoPanel title="Hotel View" body="Alert card appears on the dashboard, floor plan highlights the affected zone, and responder location is visible." tone="border-purple-400/70 bg-purple-500/10" />
            <InfoPanel title="Responder Action" body="Accept notification, activate GPS tracking, and unlock the relevant floor plan." tone="border-orange-400/70 bg-orange-500/10" />
          </div>
          <div className="mt-6 rounded-xl border border-cyan-400/80 bg-cyan-500/10 p-5">
            <div className="flex items-center gap-3 text-lg font-bold text-cyan-200">
              <Bot className="h-5 w-5" />
              AI Classification Runs in Background
            </div>
            <div className="mt-4 grid gap-3 text-sm text-slate-100 md:grid-cols-4">
              <span>Classifies alert type</span>
              <span>Scores severity</span>
              <span>Generates safety instruction</span>
              <span>Translates to guest language</span>
            </div>
            <p className="mt-4 text-sm italic text-cyan-100/80">Principle: send first, classify second. The alert is already in motion.</p>
          </div>
        </section>

        <section className="rounded-2xl border border-emerald-500/70 bg-emerald-950/25 p-7">
          <SectionTitle icon={CheckCircle2} title="Safety Confirmation Loop" tone="text-emerald-200" />
          <div className="mt-6 grid items-center gap-4 md:grid-cols-3">
            <LifecycleCard number={1} title="Responder marks resolved" tone="border-orange-500 text-orange-200" />
            <LifecycleCard number={2} title="Affected guests pinged" body="Are you safe?" tone="border-blue-500 text-blue-200" />
            <LifecycleCard number={3} title="Guests confirm" body="Tap I am safe" tone="border-emerald-500 text-emerald-200" />
          </div>
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <InfoPanel title="If No Confirmation in 60 Seconds" body="Responder is re-alerted, the hotel sees the unconfirmed room, and physical check is required." tone="border-red-400/70 bg-red-500/10" />
            <InfoPanel title="Hotel Dashboard Live Count" body="Floor 6: 3 guests alerted, 2 confirmed safe, 1 unconfirmed." tone="border-purple-400/70 bg-purple-500/10" />
          </div>
        </section>

        <section className="rounded-2xl border border-cyan-500/70 bg-cyan-950/20 p-7">
          <SectionTitle icon={Radio} title="Real-Time Event Bus" tone="text-cyan-200" />
          <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_auto_1fr] lg:items-center">
            <EventNode title="Guest Portal" body="Live updates" tone="border-blue-400 bg-blue-500/10 text-blue-200" />
            <div className="mx-auto flex h-36 w-36 items-center justify-center rounded-full border-4 border-cyan-400 bg-cyan-400/10 text-center text-cyan-200">
              <div>
                <div className="text-xl font-bold">Socket.io</div>
                <div className="text-xs">Event Bus</div>
              </div>
            </div>
            <EventNode title="Hotel Portal" body="Live dashboard" tone="border-purple-400 bg-purple-500/10 text-purple-200" />
          </div>
          <EventNode title="Responder Portal" body="GPS broadcast" tone="mx-auto mt-5 max-w-sm border-orange-400 bg-orange-500/10 text-orange-200" />
          <p className="mt-6 text-center text-sm text-slate-200"><span className="font-bold text-cyan-200">Scoped broadcasting:</span> one alert event triggers distinct payloads for guest, hotel, and responder.</p>
        </section>

        <section className="rounded-2xl border border-indigo-500/70 bg-indigo-950/25 p-7">
          <SectionTitle icon={Wrench} title="Five Non-Trivial Technical Systems" tone="text-indigo-200" />
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            {technicalSystems.map(([title, body], index) => (
              <InfoPanel key={title} title={`${index + 1}. ${title}`} body={body} tone={index === 4 ? 'border-emerald-400/70 bg-slate-950/70 lg:col-span-2' : 'border-white/10 bg-slate-950/70'} />
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-amber-400/80 bg-amber-950/25 p-7">
          <SectionTitle icon={ShieldCheck} title="Unique Innovations" tone="text-amber-200" />
          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            {innovations.map(([title, body]) => (
              <InfoPanel key={title} title={title} body={body} tone="border-amber-400/70 bg-slate-950/60" />
            ))}
          </div>
          <div className="mt-6 rounded-xl border border-amber-400/70 bg-slate-950/60 p-6 text-center">
            <h3 className="text-xl font-bold text-amber-200">Core Principle</h3>
            <p className="mx-auto mt-4 max-w-3xl text-lg leading-relaxed text-slate-100">
              From the moment a guest presses a button to the moment the last guest confirms safety, every actor operates from the same live picture of the same incident.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

function SectionTitle({ icon: Icon, title, tone }: { icon: any; title: string; tone: string }) {
  return (
    <div className={cn('flex items-center justify-center gap-3 text-center text-3xl font-bold tracking-tight', tone)}>
      <Icon className="h-8 w-8" />
      <h2>{title}</h2>
    </div>
  );
}

function LifecycleCard({ number, title, body, tone = 'border-white/15 text-white' }: { key?: string; number: number; title: string; body?: string; tone?: string }) {
  return (
    <div className={cn('rounded-xl border bg-slate-950/70 p-5 text-center', tone)}>
      <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-lg font-bold">{number}</div>
      <h3 className="font-bold">{title}</h3>
      {body && <p className="mt-3 text-sm text-slate-200">{body}</p>}
    </div>
  );
}

function InfoPanel({ title, body, tone }: { key?: string; title: string; body: string; tone: string }) {
  return (
    <div className={cn('rounded-xl border p-5', tone)}>
      <h3 className="font-bold text-white">{title}</h3>
      <p className="mt-3 text-sm leading-relaxed text-slate-200">{body}</p>
    </div>
  );
}

function EventNode({ title, body, tone }: { title: string; body: string; tone: string }) {
  return (
    <div className={cn('rounded-xl border p-8 text-center', tone)}>
      <h3 className="text-lg font-bold">{title}</h3>
      <p className="mt-3 text-sm font-bold text-white">{body}</p>
    </div>
  );
}
