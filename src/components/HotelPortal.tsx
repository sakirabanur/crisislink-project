import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, BarChart3, Bell, Building2, ChevronRight, ClipboardList, Download, Flame, Languages, Map as MapIcon, MessageCircle, RadioTower, Search, Settings, ShieldCheck, Siren, Upload, Users } from 'lucide-react';
import { BROADCAST_PRESETS, ROOM_GRID } from '../demoData';
import { buildIncidentReport, downloadIncidentReportPdf } from '../lib/reports';
import { cn } from '../lib/utils';
import { Alert, GuestDirectoryEntry, Message, TimelineEntry } from '../types';
import { useFirebase } from './FirebaseProvider';
import HotelBlueprint from './HotelBlueprint';
import LiveRouteMap from './LiveRouteMap';

interface HotelPortalProps {
  onBack: () => void;
}

type HotelTab = 'dashboard' | 'alerts' | 'map' | 'guests' | 'responders' | 'messages' | 'reports' | 'settings';

export default function HotelPortal({ onBack }: HotelPortalProps) {
  const {
    user,
    alerts,
    messages,
    hotelProfile,
    guestDirectory,
    updateAlert,
    updateCurrentUser,
    updateHotelProfile,
    sendMessage,
  } = useFirebase();
  const [activeTab, setActiveTab] = useState<HotelTab>('dashboard');
  const [hotelCode, setHotelCode] = useState(hotelProfile.code);
  const [staffName, setStaffName] = useState('');
  const [broadcastText, setBroadcastText] = useState(BROADCAST_PRESETS[0].english);
  const [broadcastScope, setBroadcastScope] = useState<'floor' | 'hotel'>('floor');
  const [selectedPreset, setSelectedPreset] = useState(BROADCAST_PRESETS[0].id);

  useEffect(() => {
    setHotelCode(hotelProfile.code);
  }, [hotelProfile.code]);

  useEffect(() => {
    const preset = BROADCAST_PRESETS.find((item) => item.id === selectedPreset);
    if (preset) {
      setBroadcastText(preset.english);
    }
  }, [selectedPreset]);

  const hotelAlerts = useMemo(() => alerts.filter((alert) => alert.hotelCode === hotelProfile.code), [alerts, hotelProfile.code]);
  const activeAlerts = hotelAlerts.filter((alert) => alert.status !== 'resolved');
  const resolvedAlerts = hotelAlerts.filter((alert) => alert.status === 'resolved');
  const primaryAlert = activeAlerts[0] || resolvedAlerts[0] || null;
  const focusFloor = primaryAlert?.currentFloor || primaryAlert?.floor || 6;
  const activeResponderCount = new Set(activeAlerts.map((alert) => alert.responderId).filter(Boolean)).size;
  const affectedRooms = new Set(activeAlerts.map((alert) => alert.room));
  const confirmedSafeCount = hotelAlerts.filter((alert) => alert.guestId && alert.safetyConfirmations?.[alert.guestId]).length;
  const unconfirmedSafeCount = Math.max(activeAlerts.length - confirmedSafeCount, 0) + resolvedAlerts.filter((alert) => alert.guestId && !alert.safetyConfirmations?.[alert.guestId]).length;
  const safetyPercent = activeAlerts.length ? Math.max(0, Math.min(100, Math.round((confirmedSafeCount / activeAlerts.length) * 100))) : 100;
  const broadcastTargetAlert = primaryAlert;
  const eventStream = messages
    .filter((message) => primaryAlert ? message.alertId === primaryAlert.id : true)
    .slice()
    .sort((left, right) => Date.parse(right.timestamp) - Date.parse(left.timestamp))
    .slice(0, 6);

  const guestRows = guestDirectory
    .filter((guest) => guest.hotelCode === hotelProfile.code)
    .map((guest) => ({
      ...guest,
      latestAlert: hotelAlerts
        .filter((alert) => alert.room === guest.room)
        .slice()
        .sort((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt))[0],
    }));
  const reportDocuments = useMemo(
    () => Object.fromEntries(
      resolvedAlerts.map((alert) => [
        alert.id,
        buildIncidentReport(alert, hotelProfile, guestDirectory, hotelAlerts),
      ]),
    ) as Record<string, ReturnType<typeof buildIncidentReport>>,
    [guestDirectory, hotelAlerts, hotelProfile, resolvedAlerts],
  );

  const handleSaveHotelSetup = () => {
    const cleanedCode = hotelCode.trim().toUpperCase() || hotelProfile.code;
    updateHotelProfile({ code: cleanedCode });
    updateCurrentUser({ hotelCode: cleanedCode });
  };

  const handleAddStaff = () => {
    if (!staffName.trim()) {
      return;
    }

    updateHotelProfile({
      staff: [...hotelProfile.staff, staffName.trim()],
    });
    setStaffName('');
  };

  const handleUploadFloorPlan = () => {
    const nextFloor = hotelProfile.floorPlans.length + 5;
    updateHotelProfile({
      floorPlans: [...hotelProfile.floorPlans, `Floor ${nextFloor} evacuation map`],
    });
  };

  const handleSendBroadcast = async () => {
    if (!user || !broadcastTargetAlert) {
      return;
    }

    await sendMessage({
      alertId: broadcastTargetAlert.id,
      senderId: user.uid,
      senderName: user.name,
      senderRole: user.role,
      text: broadcastText,
      kind: 'broadcast',
      scope: broadcastScope,
    });
  };

  const handleAllClear = async (alert: Alert) => {
    await updateAlert(alert.id, { status: 'resolved' });
  };

  return (
    <div className="flex h-screen bg-[#080b12] text-slate-100">
      <aside className="hidden w-64 flex-col border-r border-slate-800 bg-[linear-gradient(180deg,#101a2e_0%,#080b12_100%)] lg:flex">
        <div className="border-b border-slate-800 px-6 py-6">
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.28em] text-violet-300">CrisisLink</div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-white">Hotel HQ</div>
          <div className="mt-1 text-xs text-slate-500">{hotelProfile.name}</div>
        </div>

        <nav className="flex-1 py-4">
          <SidebarItem active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} icon={<BarChart3 />} label="Dashboard" />
          <SidebarItem active={activeTab === 'alerts'} onClick={() => setActiveTab('alerts')} icon={<Siren />} label="Active Alerts" badge={activeAlerts.length ? String(activeAlerts.length) : undefined} />
          <SidebarItem active={activeTab === 'map'} onClick={() => setActiveTab('map')} icon={<MapIcon />} label="Blueprint" />
          <SidebarItem active={activeTab === 'guests'} onClick={() => setActiveTab('guests')} icon={<Users />} label="Guests" />
          <SidebarItem active={activeTab === 'responders'} onClick={() => setActiveTab('responders')} icon={<RadioTower />} label="Responders" />
          <SidebarItem active={activeTab === 'messages'} onClick={() => setActiveTab('messages')} icon={<MessageCircle />} label="Messages" />
          <SidebarItem active={activeTab === 'reports'} onClick={() => setActiveTab('reports')} icon={<ClipboardList />} label="Reports" />
          <SidebarItem active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} icon={<Settings />} label="Settings" />
        </nav>

        <div className="border-t border-slate-800 px-6 py-4">
          <button onClick={onBack} className="w-full rounded-2xl border border-slate-700 bg-slate-900/80 py-3 text-[11px] font-bold uppercase tracking-[0.2em] text-slate-300 transition-colors hover:text-white">
            Switch portal
          </button>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-slate-800 bg-slate-950/85 px-5 backdrop-blur lg:px-8">
          <div className="relative w-full max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              placeholder="Search guests, rooms, incidents"
              className="w-full rounded-2xl border border-slate-800 bg-slate-900 px-10 py-3 text-sm outline-none transition-colors focus:border-violet-400"
            />
          </div>
          <div className="ml-4 flex items-center gap-3">
            <button className="relative rounded-2xl border border-slate-800 bg-slate-900 p-3 text-slate-300">
              <Bell className="h-4 w-4" />
              {activeAlerts.length > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500" />}
            </button>
            <button
              onClick={() => setActiveTab('messages')}
              className="rounded-2xl bg-violet-500 px-4 py-3 text-[11px] font-bold uppercase tracking-[0.2em] text-white"
            >
              Broadcast
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-6 lg:px-8">
          {(activeTab === 'dashboard' || activeTab === 'alerts') && (
            <div className="space-y-6">
              <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <MetricCard label="Active alerts" value={String(activeAlerts.length)} sub={activeAlerts[0] ? `Floor ${focusFloor} - ${activeAlerts[0].type}` : 'No live incidents'} tone="critical" />
                <MetricCard label="Guests checked in" value={String(hotelProfile.totalCheckedIn)} sub="Across 10 floors" tone="hotel" />
                <MetricCard label="Responders active" value={String(activeResponderCount)} sub={activeResponderCount ? 'Live route visible' : 'No accepted dispatch'} tone="guest" />
                <MetricCard label="Unconfirmed safe" value={String(unconfirmedSafeCount)} sub={unconfirmedSafeCount ? `Floor ${focusFloor} follow-up` : 'All clear'} tone="warning" />
              </section>

              {activeTab === 'dashboard' && (
                <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
                  <div className="space-y-6">
                    <Card title={`Safety tracker - Floor ${focusFloor}`} subtitle={`${confirmedSafeCount} confirmed safe · ${unconfirmedSafeCount} unconfirmed`}>
                      <div className="mb-4 flex items-end justify-between gap-4">
                        <div>
                          <div className="font-mono text-3xl font-bold text-emerald-300">{safetyPercent}%</div>
                          <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">Current confirmation rate</div>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <MiniMetric label="Alerted" value={String(activeAlerts.length || resolvedAlerts.length)} tone="text-amber-300" />
                          <MiniMetric label="Safe" value={String(confirmedSafeCount)} tone="text-emerald-300" />
                          <MiniMetric label="Need check" value={String(unconfirmedSafeCount)} tone="text-red-300" />
                        </div>
                      </div>
                      <div className="mb-5 h-2 overflow-hidden rounded-full bg-slate-950">
                        <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${safetyPercent}%` }} />
                      </div>
                      <div className="grid grid-cols-4 gap-3 md:grid-cols-6">
                        {ROOM_GRID.map((room) => {
                          const roomAlert = hotelAlerts
                            .filter((alert) => alert.room === room)
                            .slice()
                            .sort((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt))[0];
                          const isConfirmed = roomAlert?.guestId ? roomAlert.safetyConfirmations?.[roomAlert.guestId] : false;
                          return (
                            <RoomDot
                              key={room}
                              room={room}
                              state={!roomAlert ? 'clear' : isConfirmed ? 'safe' : roomAlert.status === 'resolved' ? 'needs-check' : 'alert'}
                            />
                          );
                        })}
                      </div>
                    </Card>

                    <Card title="Live active alerts" subtitle="Alert cards expand into timeline, responder ETA, and floor actions">
                      {activeAlerts.length === 0 ? (
                        <EmptyState title="Property secure" body="No active incidents are currently open in the hotel." />
                      ) : (
                        <div className="space-y-4">
                          {activeAlerts.map((alert) => (
                            <AlertCard
                              key={alert.id}
                              alert={alert}
                              onOpenMap={() => setActiveTab('map')}
                              onBroadcast={() => setActiveTab('messages')}
                              onResolve={() => void handleAllClear(alert)}
                            />
                          ))}
                        </div>
                      )}
                    </Card>
                  </div>

                  <div className="space-y-6">
                    <Card title="Live responder feed" subtitle="Same route visible to guest, hotel, and responder">
                      <LiveRouteMap alert={primaryAlert} compact title="Zone A responder navigation" />
                    </Card>

                    <Card title="Event stream" subtitle="Most recent room-scoped broadcasts and system events">
                      <div className="space-y-3">
                        {eventStream.length === 0 ? (
                          <EmptyState title="No live updates yet" body="Broadcasts, chat, and dispatch events will stream here as soon as an incident starts." />
                        ) : (
                          eventStream.map((message) => (
                            <EventRow key={message.id} message={message} />
                          ))
                        )}
                      </div>
                    </Card>
                  </div>
                </section>
              )}

              {activeTab === 'alerts' && (
                <section className="space-y-4">
                  {activeAlerts.length === 0 ? (
                    <Card title="Active alerts" subtitle="No open incidents">
                      <EmptyState title="No active incidents" body="Responder routes, floor-plan unlocks, and live broadcast controls appear here during a live alert." />
                    </Card>
                  ) : (
                    activeAlerts.map((alert) => (
                      <DetailedAlertCard
                        key={alert.id}
                        alert={alert}
                        onOpenMap={() => setActiveTab('map')}
                        onBroadcast={() => setActiveTab('messages')}
                        onResolve={() => void handleAllClear(alert)}
                      />
                    ))
                  )}
                </section>
              )}
            </div>
          )}

          {activeTab === 'map' && (
            <div className="space-y-6">
              <Card title={`Blueprint - Floor ${focusFloor}`} subtitle="Shared hotel floor plan with exits, occupied rooms, affected area, and responder room path">
                <LiveRouteMap alert={primaryAlert} title="Responder navigation to hotel" className="mb-6" />
                <HotelBlueprint
                  mode="hotel"
                  floor={focusFloor}
                  alert={primaryAlert}
                  alerts={hotelAlerts}
                  guestDirectory={guestDirectory}
                  hotelProfile={hotelProfile}
                  title={`Hotel blueprint - Floor ${focusFloor}`}
                  subtitle="Management can follow guest occupancy, the affected room, exit cores, and the responder approach on the same live plan."
                />
              </Card>
            </div>
          )}

          {activeTab === 'guests' && (
            <Card title="Guest safety list" subtitle="Live room status for current and resolved incidents">
              <div className="space-y-3">
                {guestRows.map((guest) => (
                  <GuestRow key={guest.id} guest={guest} />
                ))}
              </div>
            </Card>
          )}

          {activeTab === 'responders' && (
            <div className="space-y-6">
              <Card title="Responder dispatch pool" subtitle="Distance, type match, and reliability drive the score before cascade">
                <div className="grid gap-4 xl:grid-cols-2">
                  {(activeAlerts.length ? activeAlerts : resolvedAlerts.slice(0, 1)).map((alert) => (
                    <ResponderCard key={alert.id} alert={alert} />
                  ))}
                </div>
              </Card>
            </div>
          )}

          {activeTab === 'messages' && (
            <div className="grid gap-6 xl:grid-cols-[1fr_0.95fr]">
              <Card title="Broadcast composer" subtitle="Preset messages can target the affected floor or the entire hotel">
                <div className="grid gap-3 md:grid-cols-3">
                  {BROADCAST_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => setSelectedPreset(preset.id)}
                      className={cn(
                        'rounded-2xl border px-4 py-4 text-left transition-all',
                        selectedPreset === preset.id
                          ? 'border-amber-400/40 bg-amber-500/10 text-amber-100'
                          : 'border-slate-800 bg-slate-900/80 text-slate-300',
                      )}
                    >
                      <div className="text-sm font-bold">{preset.label}</div>
                    </button>
                  ))}
                </div>

                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  <label>
                    <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">Scope</div>
                    <div className="grid grid-cols-2 gap-2">
                      <ScopeButton active={broadcastScope === 'floor'} onClick={() => setBroadcastScope('floor')} label={`Floor ${focusFloor}`} />
                      <ScopeButton active={broadcastScope === 'hotel'} onClick={() => setBroadcastScope('hotel')} label="Whole hotel" />
                    </div>
                  </label>
                  <label>
                    <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">Delivery note</div>
                    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 px-4 py-4 text-sm text-slate-300">
                      {broadcastTargetAlert ? `Bound to Room ${broadcastTargetAlert.room}, Floor ${focusFloor}` : 'No active alert available'}
                    </div>
                  </label>
                </div>

                <label className="mt-5 block">
                  <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">Broadcast text</div>
                  <textarea
                    value={broadcastText}
                    onChange={(event) => setBroadcastText(event.target.value)}
                    className="min-h-36 w-full rounded-2xl border border-slate-800 bg-slate-900 px-4 py-4 text-sm outline-none transition-colors focus:border-amber-400"
                  />
                </label>

                <button
                  onClick={() => void handleSendBroadcast()}
                  disabled={!broadcastTargetAlert}
                  className="mt-5 rounded-2xl bg-amber-400 px-5 py-4 text-[11px] font-bold uppercase tracking-[0.22em] text-slate-950 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Send broadcast
                </button>
              </Card>

              <Card title="Multi-language preview" subtitle="Same broadcast rendered in common hotel guest languages">
                <PreviewCard label="English" text={broadcastText} />
                <PreviewCard label="Tamil" text={BROADCAST_PRESETS.find((preset) => preset.id === selectedPreset)?.tamil || broadcastText} />
                <PreviewCard label="Hindi" text={BROADCAST_PRESETS.find((preset) => preset.id === selectedPreset)?.hindi || broadcastText} />

                <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-950 p-4">
                  <div className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
                    <Languages className="h-4 w-4" />
                    Recent broadcasts
                  </div>
                  <div className="space-y-3">
                    {eventStream.filter((message) => message.kind === 'broadcast').slice(0, 4).map((message) => (
                      <EventRow key={message.id} message={message} />
                    ))}
                  </div>
                </div>
              </Card>
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="space-y-6">
              {resolvedAlerts.length === 0 ? (
                <Card title="Incident reports" subtitle="Reports appear five seconds after an incident closes">
                  <EmptyState title="No reports yet" body="Resolve an incident and the full event log, response times, and guest safety outcome will appear here." />
                </Card>
              ) : (
                resolvedAlerts.map((alert) => (
                  <Card
                    key={alert.id}
                    title={`Incident report - ${reportDocuments[alert.id]?.incidentId || `Room ${alert.room}`}`}
                    subtitle={alert.reportReady ? 'Auto-generated report ready' : 'Generating report from live event log'}
                  >
                    <div className="space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-950 p-4">
                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">Output format</div>
                          <div className="mt-2 text-sm font-bold text-white">Structured incident report with PDF export</div>
                        </div>
                        <button
                          onClick={() => downloadIncidentReportPdf(reportDocuments[alert.id])}
                          disabled={!alert.reportReady}
                          className="inline-flex items-center gap-2 rounded-2xl bg-violet-500 px-4 py-3 text-[11px] font-bold uppercase tracking-[0.18em] text-white disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Download className="h-4 w-4" />
                          Download PDF
                        </button>
                      </div>

                      <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
                        <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">Report preview</div>
                        <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-[12px] leading-6 text-slate-200">
                          {reportDocuments[alert.id]?.previewText}
                        </pre>
                      </div>
                    </div>
                  </Card>
                ))
              )}
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
              <Card title="Hotel setup" subtitle="Register property, generate hotel code, upload floor plans, and add staff">
                <div className="grid gap-4 md:grid-cols-2">
                  <label>
                    <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">Hotel code</div>
                    <input
                      value={hotelCode}
                      onChange={(event) => setHotelCode(event.target.value.toUpperCase())}
                      className="w-full rounded-2xl border border-slate-800 bg-slate-900 px-4 py-4 text-sm outline-none transition-colors focus:border-violet-400"
                    />
                  </label>
                  <label>
                    <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">Add staff</div>
                    <div className="flex gap-2">
                      <input
                        value={staffName}
                        onChange={(event) => setStaffName(event.target.value)}
                        placeholder="Staff member"
                        className="min-w-0 flex-1 rounded-2xl border border-slate-800 bg-slate-900 px-4 py-4 text-sm outline-none transition-colors focus:border-violet-400"
                      />
                      <button onClick={handleAddStaff} className="rounded-2xl bg-violet-500 px-4 text-sm font-bold text-white">
                        Add
                      </button>
                    </div>
                  </label>
                </div>

                <div className="mt-5 flex flex-wrap gap-3">
                  <button onClick={handleSaveHotelSetup} className="rounded-2xl bg-violet-500 px-5 py-4 text-[11px] font-bold uppercase tracking-[0.2em] text-white">
                    Save hotel code
                  </button>
                  <button onClick={handleUploadFloorPlan} className="rounded-2xl border border-violet-400/35 bg-violet-500/10 px-5 py-4 text-[11px] font-bold uppercase tracking-[0.2em] text-violet-100">
                    Upload floor plan
                  </button>
                </div>
              </Card>

              <Card title="Configured assets" subtitle="Everything linked to this property">
                <SetupList title="Staff" items={hotelProfile.staff} />
                <SetupList title="Floor plans" items={hotelProfile.floorPlans} />
              </Card>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function SidebarItem({
  active,
  onClick,
  icon,
  label,
  badge,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactElement;
  label: string;
  badge?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'relative flex w-full items-center gap-4 px-6 py-3 text-left transition-colors',
        active ? 'bg-violet-500/10 text-violet-200' : 'text-slate-500 hover:text-slate-200',
      )}
    >
      {React.cloneElement(icon, { className: 'h-5 w-5' })}
      <span className="flex-1 text-sm font-bold">{label}</span>
      {badge && <span className="rounded-full bg-red-500 px-2 py-1 text-[10px] font-bold text-white">{badge}</span>}
      {active && <span className="absolute right-0 top-2 bottom-2 w-1 rounded-full bg-violet-400" />}
    </button>
  );
}

function Card({ title, subtitle, children }: { key?: React.Key; title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[26px] border border-slate-800 bg-slate-900/85 p-5 shadow-[0_20px_80px_rgba(0,0,0,0.28)]">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white">{title}</h2>
          {subtitle && <p className="mt-2 text-sm leading-relaxed text-slate-400">{subtitle}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function MetricCard({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone: 'critical' | 'hotel' | 'guest' | 'warning';
}) {
  const tones = {
    critical: 'text-red-300',
    hotel: 'text-violet-300',
    guest: 'text-sky-300',
    warning: 'text-amber-300',
  };

  return (
    <div className="rounded-[24px] border border-slate-800 bg-slate-900/85 p-5">
      <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">{label}</div>
      <div className={cn('mt-3 text-4xl font-bold tracking-tight', tones[tone])}>{value}</div>
      <div className="mt-2 text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">{sub}</div>
    </div>
  );
}

function MiniMetric({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-3 text-center">
      <div className={cn('font-mono text-lg font-bold', tone)}>{value}</div>
      <div className="text-[9px] font-bold uppercase tracking-[0.18em] text-slate-500">{label}</div>
    </div>
  );
}

function RoomDot({ room, state }: { key?: React.Key; room: string; state: 'safe' | 'alert' | 'needs-check' | 'clear' }) {
  const tones = {
    safe: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
    alert: 'border-red-400/40 bg-red-500/15 text-red-200',
    'needs-check': 'border-amber-400/40 bg-amber-500/15 text-amber-200',
    clear: 'border-slate-800 bg-slate-950 text-slate-500',
  };

  const labels = {
    safe: 'Safe',
    alert: 'Alert',
    'needs-check': 'Check',
    clear: 'Clear',
  };

  return (
    <div className={cn('rounded-2xl border p-4 text-center', tones[state])}>
      <div className="font-mono text-lg font-bold">{room}</div>
      <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.18em]">{labels[state]}</div>
    </div>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-8 text-center">
      <div className="text-lg font-bold text-white">{title}</div>
      <p className="mt-3 text-sm leading-relaxed text-slate-400">{body}</p>
    </div>
  );
}

function AlertCard({
  alert,
  onOpenMap,
  onBroadcast,
  onResolve,
}: {
  key?: React.Key;
  alert: Alert;
  onOpenMap: () => void;
  onBroadcast: () => void;
  onResolve: () => void;
}) {
  return (
    <div className="rounded-[24px] border border-red-400/25 bg-slate-950/80 p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <TypeBadge type={alert.type} />
            <span className="rounded-full border border-red-400/30 bg-red-500/10 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-red-200">
              {alert.severity}
            </span>
          </div>
          <h3 className="mt-4 text-lg font-bold text-white">Room {alert.room} · Floor {alert.currentFloor || alert.floor}</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">{alert.description || 'Guest raised an emergency alert without extra text.'}</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 px-4 py-3 text-right">
          <div className="font-mono text-2xl font-bold text-sky-300">{alert.dispatchScore?.total || '--'}</div>
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Dispatch score</div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <ActionButton label="Floor plan" onClick={onOpenMap} />
        <ActionButton label="Broadcast" onClick={onBroadcast} />
        <ActionButton label="Message" onClick={onBroadcast} />
        <ActionButton label="Mark scene safe" onClick={onResolve} />
      </div>
    </div>
  );
}

function DetailedAlertCard({
  alert,
  onOpenMap,
  onBroadcast,
  onResolve,
}: {
  key?: React.Key;
  alert: Alert;
  onOpenMap: () => void;
  onBroadcast: () => void;
  onResolve: () => void;
}) {
  return (
    <Card title={`Alert ${alert.id.slice(-6)} - Room ${alert.room}`} subtitle={`${alert.type} · ${alert.severity} · ${alert.status.replace('_', ' ')}`}>
      <div className="grid gap-5 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
            <div className="grid grid-cols-2 gap-3">
              <MiniMetric label="Floor" value={String(alert.currentFloor || alert.floor)} tone="text-violet-300" />
              <MiniMetric label="ETA" value={alert.responderEtaMinutes ? `${alert.responderEtaMinutes}m` : '--'} tone="text-sky-300" />
              <MiniMetric label="Score" value={String(alert.dispatchScore?.total || '--')} tone="text-orange-300" />
              <MiniMetric label="Responder" value={alert.responderName ? 'Assigned' : 'Searching'} tone="text-emerald-300" />
            </div>
            <p className="mt-4 text-sm leading-relaxed text-slate-300">{alert.instruction}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <ActionButton label="Floor plan" onClick={onOpenMap} />
            <ActionButton label="Broadcast to floor" onClick={onBroadcast} />
            <ActionButton label="Generate report" onClick={onResolve} />
            <ActionButton label="Mark scene safe" onClick={onResolve} />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
          <div className="mb-4 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Event timeline</div>
          <div className="space-y-3">
            {(alert.timeline || []).map((entry) => (
              <TimelineRow key={entry.id} entry={entry} />
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}

function ActionButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="rounded-full border border-slate-700 bg-slate-900/80 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-200 transition-colors hover:border-violet-400/40"
    >
      {label}
    </button>
  );
}

function EventRow({ message }: { key?: React.Key; message: Message }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-4">
      <div className="flex items-center justify-between gap-4">
        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">{message.senderName}</span>
        <span className="font-mono text-[10px] text-slate-500">
          {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-slate-200">{message.text}</p>
    </div>
  );
}

function GuestRow({ guest }: { key?: React.Key; guest: GuestDirectoryEntry & { latestAlert?: Alert } }) {
  const latestAlert = guest.latestAlert;
  const isConfirmed = latestAlert?.guestId ? latestAlert.safetyConfirmations?.[latestAlert.guestId] : false;

  const tone = !latestAlert
    ? 'border-slate-800 bg-slate-950 text-slate-400'
    : isConfirmed
      ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-100'
      : latestAlert.status === 'resolved'
        ? 'border-amber-400/30 bg-amber-500/10 text-amber-100'
        : 'border-red-400/30 bg-red-500/10 text-red-100';

  const label = !latestAlert
    ? 'Checked in'
    : isConfirmed
      ? 'Confirmed safe'
      : latestAlert.status === 'resolved'
        ? 'Needs follow-up'
        : 'Alerted';

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-[22px] border border-slate-800 bg-slate-950/80 p-4">
      <div>
        <div className="text-sm font-bold text-white">{guest.name}</div>
        <div className="mt-1 text-xs text-slate-500">Room {guest.room} · Floor {guest.currentFloor || guest.floor}</div>
      </div>
      <span className={cn('rounded-full border px-3 py-2 text-[10px] font-bold uppercase tracking-[0.18em]', tone)}>
        {label}
      </span>
    </div>
  );
}

function ResponderCard({ alert }: { key?: React.Key; alert: Alert }) {
  return (
    <div className="rounded-[24px] border border-slate-800 bg-slate-950/80 p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-sm font-bold text-white">{alert.responderName || 'Best-fit responder pending'}</div>
          <div className="mt-1 text-xs text-slate-500">{alert.responderAgency || 'Chennai Fire & Rescue'}</div>
        </div>
        <span className="rounded-full border border-orange-400/30 bg-orange-500/10 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-orange-200">
          {alert.status.replace('_', ' ')}
        </span>
      </div>
      <div className="mt-4 grid grid-cols-4 gap-3">
        <MiniMetric label="Total" value={String(alert.dispatchScore?.total || '--')} tone="text-orange-300" />
        <MiniMetric label="Distance" value={String(alert.dispatchScore?.distance || '--')} tone="text-sky-300" />
        <MiniMetric label="Type" value={String(alert.dispatchScore?.typeMatch || '--')} tone="text-violet-300" />
        <MiniMetric label="Reliability" value={String(alert.dispatchScore?.reliability || '--')} tone="text-emerald-300" />
      </div>
      <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-4 text-sm leading-relaxed text-slate-300">
        Floor-plan access is scoped to this accepted alert only and revokes immediately after incident resolution.
      </div>
    </div>
  );
}

function PreviewCard({ label, text }: { label: string; text: string }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
      <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-200">{label}</div>
      <p className="mt-3 text-sm leading-relaxed text-slate-200">{text}</p>
    </div>
  );
}

function ScopeButton({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'rounded-2xl border px-4 py-4 text-sm font-bold transition-colors',
        active ? 'border-amber-400/35 bg-amber-500/10 text-amber-100' : 'border-slate-800 bg-slate-900 text-slate-300',
      )}
    >
      {label}
    </button>
  );
}

function SetupList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="mb-5 last:mb-0">
      <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">{title}</div>
      <div className="space-y-3">
        {items.map((item) => (
          <div key={item} className="rounded-2xl border border-slate-800 bg-slate-950 px-4 py-3 text-sm text-slate-300">
            {item}
          </div>
        ))}
      </div>
    </div>
  );
}

function TypeBadge({ type }: { type: Alert['type'] }) {
  const tones = {
    fire: 'border-red-400/35 bg-red-500/10 text-red-200',
    medical: 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200',
    security: 'border-violet-400/35 bg-violet-500/10 text-violet-200',
    general: 'border-slate-700 bg-slate-900 text-slate-300',
  };

  return (
    <span className={cn('rounded-full border px-3 py-2 text-[10px] font-bold uppercase tracking-[0.18em]', tones[type])}>
      {type}
    </span>
  );
}

function TimelineRow({ entry }: { key?: React.Key; entry: TimelineEntry }) {
  const tones = {
    critical: 'border-red-400/25 bg-red-500/10',
    warning: 'border-amber-400/25 bg-amber-500/10',
    info: 'border-sky-400/25 bg-sky-500/10',
    success: 'border-emerald-400/25 bg-emerald-500/10',
  };

  return (
    <div className={cn('rounded-2xl border p-4', tones[entry.tone])}>
      <div className="flex items-center justify-between gap-4">
        <div className="text-sm font-bold text-white">{entry.label}</div>
        <div className="font-mono text-[10px] text-slate-500">
          {new Date(entry.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-slate-200">{entry.detail}</p>
    </div>
  );
}
