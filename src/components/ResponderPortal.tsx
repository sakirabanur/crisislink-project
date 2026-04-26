import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Activity, AlertTriangle, CheckCircle2, ChevronLeft, Clock, Flame, MapPin, MessageSquare, Phone, Shield, ShieldAlert, Siren, UserCheck } from 'lucide-react';
import { cn } from '../lib/utils';
import { Alert, Message } from '../types';
import { useFirebase } from './FirebaseProvider';
import HotelBlueprint from './HotelBlueprint';
import LiveRouteMap from './LiveRouteMap';

interface ResponderPortalProps {
  onBack: () => void;
}

export default function ResponderPortal({ onBack }: ResponderPortalProps) {
  const { user, alerts, messages, hotelProfile, sendMessage, updateAlert, updateCurrentUser } = useFirebase();
  const [isAvailable, setIsAvailable] = useState(true);
  const [agencyName, setAgencyName] = useState(user?.agencyName || 'Chennai Fire & Rescue');
  const [coverageZone, setCoverageZone] = useState(user?.coverageZone || 'Zone A - Central Chennai');

  const pendingAlerts = alerts.filter((alert) => alert.status === 'dispatched');
  const activeAlert = alerts.find((alert) => alert.responderId === user?.uid && ['accepted', 'on_scene'].includes(alert.status)) || null;
  const resolvedAlerts = alerts
    .filter((alert) => alert.responderId === user?.uid && alert.status === 'resolved')
    .slice()
    .sort((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt));
  const followUpAlerts = alerts.filter((alert) => alert.followUpRequired && alert.status === 'resolved');

  const activeMessages = useMemo(() => {
    if (!activeAlert) {
      return [];
    }

    return messages
      .filter((message) => message.alertId === activeAlert.id)
      .slice()
      .sort((left, right) => Date.parse(left.timestamp) - Date.parse(right.timestamp));
  }, [activeAlert, messages]);

  const handleAcceptDispatch = async (alert: Alert) => {
    if (!user || !isAvailable) {
      return;
    }

    await updateAlert(alert.id, {
      status: 'accepted',
      responderId: user.uid,
      responderName: user.name,
      responderAgency: user.agencyName || agencyName,
    });
    setIsAvailable(false);
  };

  const handleUpdateStatus = async (status: 'on_scene' | 'resolved') => {
    if (!activeAlert) {
      return;
    }

    await updateAlert(activeAlert.id, { status });
    if (status === 'resolved') {
      setIsAvailable(true);
    }
  };

  const postOperationalMessage = async (text: string) => {
    if (!activeAlert || !user) {
      return;
    }

    await sendMessage({
      alertId: activeAlert.id,
      senderId: user.uid,
      senderName: user.name,
      senderRole: user.role,
      text,
      kind: 'chat',
      scope: 'room',
    });
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col border-x border-slate-800 bg-[radial-gradient(circle_at_top,#42200f_0%,#080b12_42%,#080b12_100%)] text-slate-100 shadow-2xl">
      <header className="flex h-16 items-center justify-between border-b border-slate-800 bg-slate-950/85 px-4 backdrop-blur">
        <button onClick={onBack} className="p-2 text-slate-400 transition-colors hover:text-white">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="text-center">
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.28em] text-orange-300">Responder App</div>
          <div className="text-xs text-slate-500">{isAvailable ? 'Available' : 'Busy on active scene'}</div>
        </div>
        <button
          onClick={() => !activeAlert && setIsAvailable((value) => !value)}
          className={cn(
            'relative h-7 w-14 rounded-full border transition-colors',
            isAvailable ? 'border-emerald-400/40 bg-emerald-500/15' : 'border-slate-700 bg-slate-900',
          )}
        >
          <span className={cn('absolute top-1 h-5 w-5 rounded-full transition-all', isAvailable ? 'left-8 bg-emerald-300' : 'left-1 bg-slate-600')} />
        </button>
      </header>

      <main className="flex-1 overflow-y-auto px-5 py-6 pb-12">
        {!user?.verified && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
            <section className="rounded-[24px] border border-orange-400/30 bg-orange-500/10 p-5">
              <div className="flex items-start gap-3">
                <div className="rounded-2xl bg-orange-400/15 p-3 text-orange-300">
                  <UserCheck className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-orange-100">Responder registration</h2>
                  <p className="mt-2 text-sm leading-relaxed text-orange-100/70">
                    Register the agency once, define coverage zone, and complete manual verification before live dispatch is enabled.
                  </p>
                </div>
              </div>
            </section>

            <Field label="Agency name">
              <input
                value={agencyName}
                onChange={(event) => setAgencyName(event.target.value)}
                className="w-full rounded-2xl border border-slate-800 bg-slate-900 px-4 py-4 text-sm outline-none transition-colors focus:border-orange-400"
              />
            </Field>

            <Field label="Coverage zone">
              <input
                value={coverageZone}
                onChange={(event) => setCoverageZone(event.target.value)}
                className="w-full rounded-2xl border border-slate-800 bg-slate-900 px-4 py-4 text-sm outline-none transition-colors focus:border-orange-400"
              />
            </Field>

            <button
              onClick={() => updateCurrentUser({ agencyName, coverageZone, verified: true })}
              className="w-full rounded-2xl bg-orange-500 py-4 text-sm font-bold uppercase tracking-[0.2em] text-white"
            >
              Mark manually verified
            </button>
          </motion.div>
        )}

        {user?.verified && followUpAlerts.length > 0 && !activeAlert && (
          <section className="mb-5 rounded-[24px] border border-red-400/35 bg-red-500/10 p-5">
            <div className="flex items-start gap-3">
              <div className="rounded-2xl bg-red-500/15 p-3 text-red-200">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-red-100">Safety follow-up required</div>
                <p className="mt-2 text-sm leading-relaxed text-red-100/75">
                  {followUpAlerts[0].guestName} in Room {followUpAlerts[0].room} has not confirmed safety after resolution. Physical check is required.
                </p>
              </div>
            </div>
          </section>
        )}

        {user?.verified && !activeAlert && (
          <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="space-y-5">
            <section className="rounded-[24px] border border-slate-800 bg-slate-900/85 p-5">
              <div className="flex items-start gap-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-[20px] bg-orange-500 text-xl font-bold text-white">
                  {user?.name.split(' ').map((part) => part[0]).join('')}
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-bold text-white">{user?.name}</h2>
                      <p className="mt-1 text-xs text-slate-500">{user?.agencyName || agencyName}</p>
                      <p className="mt-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">{user?.coverageZone || coverageZone}</p>
                    </div>
                    <span className="rounded-full border border-orange-400/35 bg-orange-500/10 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-orange-200">
                      {user?.responderType || 'fire'}
                    </span>
                  </div>

                  <div className="mt-5 grid grid-cols-3 gap-3">
                    <Stat value="142" label="Incidents" />
                    <Stat value="7m" label="Avg resp" />
                    <Stat value="97%" label="Reliability" />
                  </div>
                </div>
              </div>
            </section>

            <section className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">Pending dispatches</div>
                  <h3 className="mt-2 text-xl font-bold text-white">{pendingAlerts.length} live incident{pendingAlerts.length === 1 ? '' : 's'}</h3>
                </div>
              </div>

              {pendingAlerts.length === 0 ? (
                <div className="rounded-[24px] border border-slate-800 bg-slate-900/85 p-8 text-center">
                  <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-300/70" />
                  <div className="mt-4 font-mono text-[11px] font-bold uppercase tracking-[0.26em] text-slate-500">Station clear</div>
                </div>
              ) : (
                pendingAlerts.map((alert) => (
                  <IncomingAlertCard
                    key={alert.id}
                    alert={alert}
                    disabled={!isAvailable}
                    onAccept={() => void handleAcceptDispatch(alert)}
                  />
                ))
              )}
            </section>

            <section className="rounded-[24px] border border-slate-800 bg-slate-900/85 p-5">
              <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">Incident history</div>
              <div className="mt-4 space-y-3">
                {resolvedAlerts.length === 0 ? (
                  <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-400">
                    Completed incidents appear here with access revocation and follow-up state.
                  </div>
                ) : (
                  resolvedAlerts.map((alert) => (
                    <HistoryRow key={alert.id} alert={alert} />
                  ))
                )}
              </div>
            </section>
          </motion.div>
        )}

        {user?.verified && activeAlert && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
            <section className={cn(
              'rounded-[26px] border p-5 shadow-[0_20px_80px_rgba(0,0,0,0.28)]',
              activeAlert.type === 'fire'
                ? 'border-red-400/30 bg-[linear-gradient(180deg,rgba(69,10,10,0.95)_0%,rgba(8,11,18,0.96)_78%)]'
                : 'border-emerald-400/30 bg-[linear-gradient(180deg,rgba(6,42,30,0.95)_0%,rgba(8,11,18,0.96)_78%)]',
            )}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.28em] text-orange-200">
                    <Siren className="h-4 w-4" />
                    Incoming active response
                  </div>
                  <h2 className="mt-3 font-mono text-3xl font-bold uppercase tracking-[0.16em] text-white">
                    {activeAlert.type}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-slate-200">
                    {activeAlert.hotelName} · Floor {activeAlert.currentFloor || activeAlert.floor} · Room {activeAlert.room}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-right">
                  <div className="font-mono text-2xl font-bold text-orange-200">{activeAlert.dispatchScore?.total || '--'}</div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-300">Match score</div>
                </div>
              </div>

              <div className="mt-5 rounded-2xl border border-white/10 bg-black/20 p-4 text-sm leading-relaxed text-white/90">
                {activeAlert.description || 'No guest narrative supplied. Respond using hotel floor, room, and live route context.'}
              </div>

              <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4 text-[11px] leading-relaxed text-orange-100/80">
                {activeAlert.dispatchEscalated ? 'Cascade escalation already triggered for this incident.' : 'If nobody accepts within 30 seconds, the next eligible responder in zone is notified automatically.'}
              </div>
            </section>

            <section className="rounded-[24px] border border-slate-800 bg-slate-900/85 p-5">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <div className="font-mono text-4xl font-bold text-orange-300">
                    {activeAlert.status === 'on_scene' ? '0m' : activeAlert.responderEtaMinutes ? `${activeAlert.responderEtaMinutes}m` : '--'}
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">ETA</div>
                </div>
                <div className="rounded-full border border-orange-400/30 bg-orange-500/10 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-orange-200">
                  {activeAlert.status.replace('_', ' ')}
                </div>
              </div>

              <div className="mt-5">
                <LiveRouteMap alert={activeAlert} compact title="Your route to the hotel" />
              </div>

              <div className="mt-5">
                <HotelBlueprint
                  mode="responder"
                  floor={activeAlert.currentFloor || activeAlert.floor}
                  currentRoom={activeAlert.room}
                  alert={activeAlert}
                  hotelProfile={hotelProfile}
                  compact
                  title={`Scoped floor plan - Floor ${activeAlert.currentFloor || activeAlert.floor}`}
                  subtitle={`Room ${activeAlert.room} stays highlighted so you can move from hotel entry to the correct core and final room approach without delay.`}
                />
              </div>

              <div className="mt-5 grid gap-4">
                <InfoPanel
                  title="Floor-plan access unlocked"
                  body={`Scope released for Floor ${activeAlert.currentFloor || activeAlert.floor}, Room ${activeAlert.room}, and this alert only. Access revokes when the incident closes.`}
                  tone="emerald"
                />
                <InfoPanel
                  title="Live GPS broadcast"
                  body={`Current coordinates ${activeAlert.responderLocation?.lat.toFixed(4)}, ${activeAlert.responderLocation?.lng.toFixed(4)} are visible to guest and hotel command.`}
                  tone="sky"
                />
              </div>
            </section>

            <section className="grid grid-cols-2 gap-3">
              <QuickAction
                icon={<MessageSquare className="h-5 w-5" />}
                label="Chat guest"
                onClick={() => void postOperationalMessage('Responder update: keep your phone nearby. I am approaching your floor now.')}
              />
              <QuickAction
                icon={<Phone className="h-5 w-5" />}
                label="Call hotel"
                onClick={() => void postOperationalMessage('Responder update: coordinate stairwell access and keep corridor clear.')}
              />
            </section>

            <section className="rounded-[24px] border border-slate-800 bg-slate-900/85 p-5">
              <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">Live room thread</div>
              <div className="mt-4 space-y-3">
                {activeMessages.length === 0 ? (
                  <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-400">
                    No room-scoped messages yet. Dispatch and operational updates appear here automatically.
                  </div>
                ) : (
                  activeMessages.map((message) => (
                    <MessageRow key={message.id} message={message} responderId={user?.uid} />
                  ))
                )}
              </div>
            </section>

            <section className="rounded-[24px] border border-slate-800 bg-slate-900/85 p-5">
              <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">Operational protocol</div>
              <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-950 p-4">
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-orange-300">
                  <Clock className="h-4 w-4" />
                  Priority response
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-300">
                  Confirm guest location, move via the closest safe stair core, and keep hotel command updated while the access window is active.
                </p>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                {activeAlert.status === 'accepted' ? (
                  <button
                    onClick={() => void handleUpdateStatus('on_scene')}
                    className="col-span-2 rounded-2xl bg-orange-500 py-4 text-sm font-bold uppercase tracking-[0.22em] text-white"
                  >
                    Mark on scene
                  </button>
                ) : (
                  <button
                    onClick={() => void handleUpdateStatus('resolved')}
                    className="col-span-2 rounded-2xl bg-emerald-500 py-4 text-sm font-bold uppercase tracking-[0.22em] text-emerald-950"
                  >
                    Resolve incident
                  </button>
                )}
              </div>
            </section>
          </motion.div>
        )}
      </main>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">{label}</div>
      {children}
    </label>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-950 p-3 text-center">
      <div className="font-mono text-lg font-bold text-orange-300">{value}</div>
      <div className="text-[9px] font-bold uppercase tracking-[0.18em] text-slate-500">{label}</div>
    </div>
  );
}

function IncomingAlertCard({
  alert,
  disabled,
  onAccept,
}: {
  key?: React.Key;
  alert: Alert;
  disabled: boolean;
  onAccept: () => void;
}) {
  const countdown = alert.dispatchDeadline ? Math.max(0, Math.ceil((Date.parse(alert.dispatchDeadline) - Date.now()) / 1000)) : 30;

  return (
    <button
      onClick={onAccept}
      disabled={disabled}
      className={cn(
        'w-full rounded-[28px] border p-5 text-left shadow-[0_20px_80px_rgba(0,0,0,0.28)] transition-transform',
        alert.type === 'fire'
          ? 'border-red-400/30 bg-[linear-gradient(180deg,rgba(127,29,29,0.95)_0%,rgba(69,10,10,0.98)_100%)]'
          : 'border-emerald-400/30 bg-[linear-gradient(180deg,rgba(6,78,59,0.95)_0%,rgba(6,46,31,0.98)_100%)]',
        disabled && 'cursor-not-allowed opacity-55',
      )}
    >
      <div className="flex items-start justify-between gap-4 text-white">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.26em] text-white/70">
            {alert.type === 'fire' ? <Flame className="h-4 w-4" /> : <Activity className="h-4 w-4" />}
            incoming
          </div>
          <h3 className="mt-3 font-mono text-3xl font-bold uppercase tracking-[0.14em]">{alert.type}</h3>
          <p className="mt-3 text-sm text-white/75">{alert.hotelName} · Floor {alert.currentFloor || alert.floor} · Room {alert.room}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-right">
          <div className="font-mono text-2xl font-bold">{alert.dispatchScore?.total || '--'}</div>
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/70">Match</div>
        </div>
      </div>

      <div className="mt-5 rounded-2xl border border-white/10 bg-black/20 p-4 text-sm leading-relaxed text-white/90">
        {alert.description || 'No guest description provided.'}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-white/75">
        <DispatchMetric label="Distance" value={String(alert.dispatchScore?.distance || '--')} />
        <DispatchMetric label="Type" value={String(alert.dispatchScore?.typeMatch || '--')} />
        <DispatchMetric label="Reliability" value={String(alert.dispatchScore?.reliability || '--')} />
      </div>

      <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-3 text-[11px] text-white/80">
        Next cascade in {countdown}s if not accepted.
      </div>

      <div className="mt-4 rounded-2xl bg-white/10 py-4 text-center font-mono text-[11px] font-bold uppercase tracking-[0.28em] text-white">
        Accept alert
      </div>
    </button>
  );
}

function DispatchMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/20 p-3 text-center">
      <div className="font-mono text-base font-bold text-white">{value}</div>
      <div>{label}</div>
    </div>
  );
}

function InfoPanel({ title, body, tone }: { title: string; body: string; tone: 'emerald' | 'sky' }) {
  const tones = {
    emerald: 'border-emerald-400/30 bg-emerald-500/10 text-emerald-100',
    sky: 'border-sky-400/30 bg-sky-500/10 text-sky-100',
  };

  return (
    <div className={cn('rounded-2xl border p-4', tones[tone])}>
      <div className="text-[10px] font-bold uppercase tracking-[0.2em]">{title}</div>
      <p className="mt-3 text-sm leading-relaxed">{body}</p>
    </div>
  );
}

function QuickAction({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center gap-2 rounded-2xl border border-slate-800 bg-slate-900/85 p-4 text-slate-300 transition-colors hover:border-orange-400/35 hover:text-white"
    >
      {icon}
      <span className="text-[10px] font-bold uppercase tracking-[0.18em]">{label}</span>
    </button>
  );
}

function MessageRow({ message, responderId }: { key?: React.Key; message: Message; responderId?: string }) {
  const mine = message.senderId === responderId;
  return (
    <div className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
      <div className={cn('max-w-[84%] rounded-[20px] border px-4 py-3', mine ? 'border-orange-400/30 bg-orange-500/10' : 'border-slate-800 bg-slate-950')}>
        <div className="flex items-center justify-between gap-3">
          <span className={cn('text-[10px] font-bold uppercase tracking-[0.18em]', mine ? 'text-orange-200' : 'text-slate-400')}>
            {message.senderName}
          </span>
          <span className="font-mono text-[10px] text-slate-500">
            {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-slate-100">{message.text}</p>
      </div>
    </div>
  );
}

function HistoryRow({ alert }: { key?: React.Key; alert: Alert }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-sm font-bold text-white">{alert.hotelName} · Room {alert.room}</div>
          <div className="mt-1 text-xs text-slate-500">{alert.type} · {alert.severity}</div>
        </div>
        <span className={cn(
          'rounded-full border px-3 py-2 text-[10px] font-bold uppercase tracking-[0.18em]',
          alert.followUpRequired ? 'border-red-400/35 bg-red-500/10 text-red-200' : 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200',
        )}>
          {alert.followUpRequired ? 'Follow-up open' : 'Closed'}
        </span>
      </div>
      <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-3 text-sm text-slate-300">
        Floor-plan access revoked: {alert.accessRevoked ? 'Yes' : 'No'}
      </div>
    </div>
  );
}
