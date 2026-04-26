import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { AlertCircle, ChevronLeft, Flame, Hotel, MapPin, MessageSquare, Shield, Activity, Send, ScanLine, Languages, Route, TimerReset } from 'lucide-react';
import { QUICK_REPLY_CHIPS, getInstructionCopy } from '../demoData';
import { cn } from '../lib/utils';
import { Alert, AlertType, Message } from '../types';
import { useFirebase } from './FirebaseProvider';
import HotelBlueprint from './HotelBlueprint';
import LiveRouteMap from './LiveRouteMap';

interface GuestPortalProps {
  onBack: () => void;
}

type GuestView = 'home' | 'checkin' | 'alert' | 'tracking' | 'chat';

export default function GuestPortal({ onBack }: GuestPortalProps) {
  const {
    user,
    alerts,
    messages,
    hotelProfile,
    createAlert,
    sendMessage,
    updateAlert,
    updateCurrentUser,
  } = useFirebase();
  const [view, setView] = useState<GuestView>('home');
  const [selectedType, setSelectedType] = useState<AlertType | null>(null);
  const [description, setDescription] = useState('');
  const [activeAlert, setActiveAlert] = useState<Alert | null>(null);
  const [loading, setLoading] = useState(false);
  const [checkInName, setCheckInName] = useState(user?.name || '');
  const [checkInRoom, setCheckInRoom] = useState(user?.roomNumber || '604');
  const [hotelCode, setHotelCode] = useState(user?.hotelCode || hotelProfile.code);
  const [useCurrentFloor, setUseCurrentFloor] = useState(false);
  const [currentFloor, setCurrentFloor] = useState(String(user?.floorNumber || 6));
  const [chatDraft, setChatDraft] = useState('');
  const [confirmationCountdown, setConfirmationCountdown] = useState(60);

  useEffect(() => {
    if (!user) {
      return;
    }

    const alertData = alerts.find((alert) => (
      alert.guestId === user.uid &&
      (
        ['dispatched', 'accepted', 'on_scene'].includes(alert.status) ||
        (alert.status === 'resolved' && alert.safetyConfirmations?.[user.uid] !== true)
      )
    ));

    setActiveAlert(alertData || null);

    if (alertData && (view === 'home' || view === 'alert' || view === 'checkin')) {
      setView('tracking');
    }

    if (!alertData && (view === 'tracking' || view === 'chat')) {
      setView('home');
    }
  }, [alerts, user, view]);

  useEffect(() => {
    if (!activeAlert?.safetyDeadlineAt || activeAlert.status !== 'resolved') {
      setConfirmationCountdown(60);
      return;
    }

    const updateCountdown = () => {
      const remaining = Math.max(0, Math.ceil((Date.parse(activeAlert.safetyDeadlineAt || '') - Date.now()) / 1000));
      setConfirmationCountdown(remaining);
    };

    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(timer);
  }, [activeAlert?.safetyDeadlineAt, activeAlert?.status]);

  const alertMessages = useMemo(() => {
    if (!activeAlert) {
      return [];
    }

    return messages
      .filter((message) => message.alertId === activeAlert.id)
      .slice()
      .sort((left, right) => Date.parse(left.timestamp) - Date.parse(right.timestamp));
  }, [activeAlert, messages]);

  const handleRaiseAlert = async () => {
    if (!user || !selectedType) {
      return;
    }

    setLoading(true);

    try {
      const room = user.roomNumber || '604';
      const floor = Number(room.charAt(0)) || 6;
      const raisedAlert = await createAlert({
        hotelCode: hotelProfile.code,
        guestId: user.uid,
        guestName: user.name,
        floor,
        currentFloor: useCurrentFloor ? Number(currentFloor) : floor,
        room,
        type: selectedType,
        severity: 'critical',
        status: 'dispatched',
        description,
        safetyConfirmations: {},
      });

      await classifyAlert(raisedAlert.id, selectedType, description, useCurrentFloor ? Number(currentFloor) : floor, room);
      setDescription('');
      setSelectedType(null);
      setUseCurrentFloor(false);
      setView('tracking');
    } catch (error) {
      console.error('Unable to raise alert', error);
    } finally {
      setLoading(false);
    }
  };

  const classifyAlert = async (alertId: string, fallbackType: AlertType, text: string, floor: number, room: string) => {
    try {
      const response = await fetch('/api/classify-alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          hotelName: hotelProfile.name,
          floor,
          room,
        }),
      });

      if (!response.ok) {
        throw new Error('classification_failed');
      }

      const classification = await response.json();
      await updateAlert(alertId, {
        type: classification.type,
        severity: classification.severity,
        instruction: classification.instruction,
        translatedInstruction: classification.translatedInstruction,
        language: classification.language,
      });
    } catch (error) {
      const fallback = getInstructionCopy(fallbackType);
      await updateAlert(alertId, {
        type: fallbackType,
        severity: fallbackType === 'general' ? 'high' : 'critical',
        instruction: fallback.instruction,
        translatedInstruction: fallback.translatedInstruction,
        language: fallback.language,
      });
      console.error('AI classification failed, using fallback copy', error);
    }
  };

  const handleCheckIn = () => {
    const roomNumber = checkInRoom.trim() || '604';
    const detectedFloor = Number(roomNumber.charAt(0)) || 6;
    updateCurrentUser({
      name: checkInName.trim() || user?.name || 'Guest',
      roomNumber,
      floorNumber: detectedFloor,
      hotelCode: hotelCode.trim().toUpperCase() || hotelProfile.code,
    });
    setCurrentFloor(String(detectedFloor));
    setView('home');
  };

  const handleConfirmSafe = async () => {
    if (!user || !activeAlert) {
      return;
    }

    await updateAlert(activeAlert.id, {
      safetyConfirmations: {
        ...(activeAlert.safetyConfirmations || {}),
        [user.uid]: true,
      },
    });
    setView('home');
  };

  const postMessage = async (text: string) => {
    if (!user || !activeAlert || !text.trim()) {
      return;
    }

    await sendMessage({
      alertId: activeAlert.id,
      senderId: user.uid,
      senderName: user.name,
      senderRole: user.role,
      text: text.trim(),
      kind: 'chat',
      scope: 'room',
    });
  };

  const handleChatSubmit = async () => {
    await postMessage(chatDraft);
    setChatDraft('');
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col border-x border-slate-800 bg-[radial-gradient(circle_at_top,#15304a_0%,#080b12_42%,#080b12_100%)] text-slate-100 shadow-2xl">
      <header className="flex h-16 items-center justify-between border-b border-slate-800 bg-slate-950/85 px-4 backdrop-blur">
        <button onClick={onBack} className="p-2 text-slate-400 transition-colors hover:text-white">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="text-center">
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.28em] text-sky-300">Guest Portal</div>
          <div className="text-xs text-slate-500">{hotelProfile.name}</div>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-[10px] font-bold text-white">
          {user?.name.split(' ').map((part) => part[0]).join('')}
        </div>
      </header>

      <main className="flex-1 overflow-y-auto px-5 py-6 pb-28">
        {view === 'home' && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
            <section className="rounded-[22px] border border-slate-800 bg-slate-900/85 p-5 shadow-[0_20px_60px_rgba(0,0,0,0.35)]">
              <div className="text-[11px] font-bold uppercase tracking-[0.24em] text-slate-500">Checked In</div>
              <h2 className="mt-3 text-2xl font-bold tracking-tight">{user?.name}</h2>
              <div className="mt-4 flex flex-wrap gap-2">
                <Pill label={`Floor ${user?.floorNumber || 6}`} />
                <Pill label={`Room ${user?.roomNumber || '604'}`} />
                <Pill label={user?.hotelCode || hotelProfile.code} />
              </div>
            </section>

            <section className="rounded-[22px] border border-sky-500/30 bg-sky-500/10 p-5">
              <div className="flex items-start gap-3">
                <div className="rounded-2xl bg-sky-400/15 p-3 text-sky-300">
                  <Route className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-sky-100">Safety briefing</h3>
                  <p className="mt-2 text-sm leading-relaxed text-sky-100/70">
                    Nearest exit: {hotelProfile.exitRoute}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-sky-100/70">
                    Assembly point: {hotelProfile.assemblyPoint}
                  </p>
                </div>
              </div>
            </section>

            <HotelBlueprint
              mode="guest"
              floor={user?.floorNumber || 6}
              currentRoom={user?.roomNumber || '604'}
              hotelProfile={hotelProfile}
              compact
              title="Your floor blueprint"
              subtitle="The highlighted path gives you the nearest stair core and assembly direction before an alert even starts."
            />

            <button
              onClick={() => setView('checkin')}
              className="w-full rounded-[22px] border border-sky-500/25 bg-slate-900/80 p-5 text-left transition-all hover:border-sky-400/60"
            >
              <div className="flex items-center gap-3">
                <div className="rounded-2xl bg-sky-400/15 p-3 text-sky-300">
                  <ScanLine className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-white">QR Check-In</div>
                  <div className="text-xs leading-relaxed text-slate-400">
                    Update hotel code, guest name, and room number with automatic floor detection.
                  </div>
                </div>
              </div>
            </button>

            <button
              onClick={() => setView('alert')}
              className="flex h-36 w-full flex-col items-center justify-center gap-3 rounded-[28px] border border-red-500/30 bg-[linear-gradient(180deg,#ef4444_0%,#991b1b_100%)] text-white shadow-[0_0_40px_rgba(239,68,68,0.35)] transition-transform hover:scale-[1.01] active:scale-[0.99]"
            >
              <AlertCircle className="h-11 w-11" />
              <span className="font-mono text-xl font-bold uppercase tracking-[0.32em]">Raise Alert</span>
            </button>
          </motion.div>
        )}

        {view === 'checkin' && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
            <section className="rounded-[22px] border border-sky-500/30 bg-sky-500/10 p-5 text-center">
              <div className="mx-auto grid h-28 w-28 grid-cols-4 gap-1 rounded-2xl border border-sky-300/40 bg-slate-950 p-3">
                {Array.from({ length: 16 }).map((_, index) => (
                  <div key={index} className={cn('rounded-sm', index % 3 === 0 || index === 5 || index === 14 ? 'bg-sky-300' : 'bg-slate-800')} />
                ))}
              </div>
              <h2 className="mt-4 text-xl font-bold text-sky-100">Hotel QR detected</h2>
              <p className="mt-2 text-xs leading-relaxed text-sky-100/65">Use the room welcome card or front desk screen to open this portal in under 15 seconds.</p>
            </section>

            <Field label="Hotel code">
              <input
                value={hotelCode}
                onChange={(event) => setHotelCode(event.target.value.toUpperCase())}
                className="w-full rounded-2xl border border-slate-800 bg-slate-900 px-4 py-4 text-sm outline-none transition-colors focus:border-sky-400"
              />
            </Field>

            <Field label="Guest name">
              <input
                value={checkInName}
                onChange={(event) => setCheckInName(event.target.value)}
                className="w-full rounded-2xl border border-slate-800 bg-slate-900 px-4 py-4 text-sm outline-none transition-colors focus:border-sky-400"
              />
            </Field>

            <Field label="Room number">
              <input
                value={checkInRoom}
                onChange={(event) => setCheckInRoom(event.target.value)}
                className="w-full rounded-2xl border border-slate-800 bg-slate-900 px-4 py-4 text-sm outline-none transition-colors focus:border-sky-400"
              />
            </Field>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
              <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">Detected floor</div>
              <div className="mt-2 font-mono text-2xl font-bold text-sky-300">{Number((checkInRoom.trim() || '604').charAt(0)) || 6}</div>
            </div>

            <button onClick={handleCheckIn} className="w-full rounded-2xl bg-sky-500 py-4 text-sm font-bold uppercase tracking-[0.24em] text-slate-950">
              Complete Check-In
            </button>
          </motion.div>
        )}

        {view === 'alert' && (
          <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="space-y-5">
            <section className="rounded-[22px] border border-slate-800 bg-slate-900/85 p-5">
              <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">Send first, classify second</div>
              <h2 className="mt-3 text-2xl font-bold tracking-tight">What kind of help do you need?</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                The alert is sent immediately. Type and details add context after the dispatch has already started.
              </p>
            </section>

            <div className="grid grid-cols-2 gap-3">
              <TypeButton active={selectedType === 'fire'} onClick={() => setSelectedType('fire')} icon={<Flame />} label="Fire" accent="fire" />
              <TypeButton active={selectedType === 'medical'} onClick={() => setSelectedType('medical')} icon={<Activity />} label="Medical" accent="medical" />
              <TypeButton active={selectedType === 'security'} onClick={() => setSelectedType('security')} icon={<Shield />} label="Security" accent="security" />
              <TypeButton active={selectedType === 'general'} onClick={() => setSelectedType('general')} icon={<AlertCircle />} label="General" accent="general" />
            </div>

            <Field label="What is happening?">
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Example: smoke outside my room, guest fainted, door forced open"
                className="min-h-28 w-full rounded-2xl border border-slate-800 bg-slate-900 px-4 py-4 text-sm outline-none transition-colors focus:border-sky-400"
              />
            </Field>

            <section className="rounded-[22px] border border-slate-800 bg-slate-900/85 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-white">Not in your room right now?</div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    Report your current floor for this alert without changing your checked-in room profile.
                  </p>
                </div>
                <button
                  onClick={() => setUseCurrentFloor((value) => !value)}
                  className={cn(
                    'relative h-7 w-14 rounded-full border transition-colors',
                    useCurrentFloor ? 'border-sky-400 bg-sky-400/15' : 'border-slate-700 bg-slate-950',
                  )}
                >
                  <span
                    className={cn(
                      'absolute top-1 h-5 w-5 rounded-full transition-all',
                      useCurrentFloor ? 'left-8 bg-sky-300' : 'left-1 bg-slate-600',
                    )}
                  />
                </button>
              </div>

              {useCurrentFloor && (
                <div className="mt-4">
                  <label className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">Current floor</label>
                  <select
                    value={currentFloor}
                    onChange={(event) => setCurrentFloor(event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-950 px-4 py-4 text-sm outline-none transition-colors focus:border-sky-400"
                  >
                    {Array.from({ length: 12 }).map((_, index) => (
                      <option key={index + 1} value={index + 1}>Floor {index + 1}</option>
                    ))}
                  </select>
                </div>
              )}
            </section>

            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => setView('home')} className="rounded-2xl border border-slate-700 bg-slate-900 py-4 text-sm font-bold uppercase tracking-[0.18em] text-slate-200">
                Cancel
              </button>
              <button
                onClick={handleRaiseAlert}
                disabled={!selectedType || loading}
                className="rounded-2xl bg-sky-500 py-4 text-sm font-bold uppercase tracking-[0.18em] text-slate-950 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? 'Dispatching' : 'Send Alert'}
              </button>
            </div>
          </motion.div>
        )}

        {view === 'tracking' && activeAlert && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
            <section className="overflow-hidden rounded-[24px] border border-cyan-500/25 bg-slate-900/85">
              <LiveRouteMap alert={activeAlert} compact title="Responder navigation to hotel" />
              <div className="space-y-4 p-5">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <div className="font-mono text-4xl font-bold text-sky-300">
                      {activeAlert.status === 'resolved' ? `${confirmationCountdown}s` : activeAlert.responderEtaMinutes ? `${activeAlert.responderEtaMinutes}m` : '--'}
                    </div>
                    <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">
                      {activeAlert.status === 'resolved' ? 'Safety confirmation window' : 'Estimated arrival'}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold text-white">{activeAlert.responderName || 'Finding best responder'}</div>
                    <div className="text-xs text-slate-500">{activeAlert.responderAgency || 'Emergency services'}</div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <StatusPill label={activeAlert.status.replace('_', ' ')} tone={activeAlert.status === 'resolved' ? 'emerald' : activeAlert.status === 'accepted' || activeAlert.status === 'on_scene' ? 'sky' : 'amber'} />
                  <StatusPill label={`Room ${activeAlert.room}`} tone="slate" />
                  <StatusPill label={`Floor ${activeAlert.currentFloor || activeAlert.floor}`} tone="slate" />
                </div>
              </div>
            </section>

            <section className="rounded-[22px] border border-sky-500/25 bg-slate-900/85 p-5">
              <div className="flex items-center gap-3">
                <div className="rounded-2xl bg-sky-400/15 p-3 text-sky-300">
                  <Languages className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Live instruction</h3>
                  <p className="text-xs text-slate-500">Delivered in the guest device language after AI triage.</p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-slate-200">{activeAlert.instruction}</p>
              {activeAlert.translatedInstruction && activeAlert.translatedInstruction !== activeAlert.instruction && (
                <p className="mt-3 rounded-2xl border border-slate-800 bg-slate-950 p-4 text-sm leading-relaxed text-slate-300">
                  {activeAlert.translatedInstruction}
                </p>
              )}
            </section>

            <HotelBlueprint
              mode="guest"
              floor={activeAlert.currentFloor || activeAlert.floor}
              currentRoom={user?.roomNumber || activeAlert.room}
              alert={activeAlert}
              hotelProfile={hotelProfile}
              compact
              title={`Escape blueprint - Floor ${activeAlert.currentFloor || activeAlert.floor}`}
              subtitle={`Room ${activeAlert.room} stays pinned with the nearest stairwell and assembly route visible while responders are on the way.`}
            />

            <section className="rounded-[22px] border border-slate-800 bg-slate-900/85 p-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold text-white">Live incident thread</h3>
                  <p className="text-xs text-slate-500">Same room-scoped thread visible to hotel command and responder.</p>
                </div>
                <button onClick={() => setView('chat')} className="text-xs font-bold uppercase tracking-[0.2em] text-sky-300">
                  Open chat
                </button>
              </div>
              <div className="mt-4 space-y-3">
                {alertMessages.slice(-2).map((message) => (
                  <MessagePreview key={message.id} message={message} selfId={user?.uid} />
                ))}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {QUICK_REPLY_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    onClick={() => void postMessage(chip)}
                    className="rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-sky-200"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </section>

            {activeAlert.status === 'resolved' && activeAlert.safetyConfirmations?.[user?.uid || ''] !== true && (
              <section className="rounded-[22px] border border-amber-400/40 bg-amber-500/10 p-5">
                <div className="flex items-start gap-3">
                  <div className="rounded-2xl bg-amber-400/15 p-3 text-amber-300">
                    <TimerReset className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-amber-100">Confirm your safety</h3>
                    <p className="mt-2 text-sm leading-relaxed text-amber-100/75">
                      This incident stays open until you confirm safety. If you do not respond within {confirmationCountdown} seconds, hotel command and the responder will be re-alerted for a manual check.
                    </p>
                    <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-950">
                      <div
                        className="h-full rounded-full bg-amber-400 transition-all"
                        style={{ width: `${Math.max(5, Math.min(100, (confirmationCountdown / 60) * 100))}%` }}
                      />
                    </div>
                    <div className="mt-4 flex gap-3">
                      <button
                        onClick={handleConfirmSafe}
                        className="flex-1 rounded-2xl bg-emerald-500 py-4 text-sm font-bold uppercase tracking-[0.18em] text-emerald-950"
                      >
                        I Am Safe
                      </button>
                      <button
                        onClick={() => void postMessage('I still need help. Please check Room ' + (activeAlert.room || user?.roomNumber || '604') + '.')}
                        className="flex-1 rounded-2xl border border-red-400/40 bg-red-500/10 py-4 text-sm font-bold uppercase tracking-[0.18em] text-red-200"
                      >
                        Still Need Help
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            )}
          </motion.div>
        )}

        {view === 'chat' && activeAlert && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
            <section className="rounded-[22px] border border-slate-800 bg-slate-900/85 p-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">Room-scoped chat</div>
                  <h2 className="mt-2 text-2xl font-bold tracking-tight">Incident messages</h2>
                </div>
                <button onClick={() => setView('tracking')} className="text-xs font-bold uppercase tracking-[0.18em] text-sky-300">
                  Back to track
                </button>
              </div>
            </section>

            <section className="space-y-3 rounded-[22px] border border-slate-800 bg-slate-950/70 p-4">
              {alertMessages.length === 0 ? (
                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 text-sm text-slate-400">
                  Messages appear here the moment hotel command or the assigned responder sends an update.
                </div>
              ) : (
                alertMessages.map((message) => (
                  <ChatBubble key={message.id} message={message} selfId={user?.uid} />
                ))
              )}
            </section>

            <div className="flex flex-wrap gap-2">
              {QUICK_REPLY_CHIPS.map((chip) => (
                <button
                  key={chip}
                  onClick={() => void postMessage(chip)}
                  className="rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-sky-200"
                >
                  {chip}
                </button>
              ))}
            </div>

            <div className="rounded-[22px] border border-slate-800 bg-slate-900/85 p-4">
              <div className="flex gap-3">
                <textarea
                  value={chatDraft}
                  onChange={(event) => setChatDraft(event.target.value)}
                  placeholder="Send a direct update to hotel command and the assigned responder"
                  className="min-h-24 flex-1 rounded-2xl border border-slate-800 bg-slate-950 px-4 py-4 text-sm outline-none transition-colors focus:border-sky-400"
                />
                <button
                  onClick={handleChatSubmit}
                  className="flex h-24 w-16 items-center justify-center rounded-2xl bg-sky-500 text-slate-950"
                >
                  <Send className="h-5 w-5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 mx-auto flex max-w-md gap-2 border-t border-slate-800 bg-slate-950/95 px-4 pb-3 pt-2 backdrop-blur">
        <NavButton active={view === 'home'} onClick={() => setView('home')} icon={<Hotel className="h-5 w-5" />} label="Home" />
        <NavButton active={view === 'tracking'} onClick={() => activeAlert && setView('tracking')} icon={<MapPin className="h-5 w-5" />} label="Track" disabled={!activeAlert} />
        <NavButton active={view === 'chat'} onClick={() => activeAlert && setView('chat')} icon={<MessageSquare className="h-5 w-5" />} label="Chat" disabled={!activeAlert} />
      </nav>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">{label}</div>
      {children}
    </label>
  );
}

function Pill({ label }: { label: string }) {
  return (
    <span className="rounded-full border border-slate-700 bg-slate-950/80 px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-slate-300">
      {label}
    </span>
  );
}

function StatusPill({ label, tone }: { label: string; tone: 'sky' | 'amber' | 'emerald' | 'slate' }) {
  const tones = {
    sky: 'border-sky-400/30 bg-sky-400/10 text-sky-200',
    amber: 'border-amber-400/30 bg-amber-400/10 text-amber-200',
    emerald: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200',
    slate: 'border-slate-700 bg-slate-950 text-slate-300',
  };

  return (
    <span className={cn('rounded-full border px-3 py-2 text-[10px] font-bold uppercase tracking-[0.18em]', tones[tone])}>
      {label}
    </span>
  );
}

function TypeButton({
  active,
  onClick,
  icon,
  label,
  accent,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  accent: 'fire' | 'medical' | 'security' | 'general';
}) {
  const accents = {
    fire: active ? 'border-red-400/50 bg-red-500/10 text-red-200' : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-red-500/30',
    medical: active ? 'border-emerald-400/50 bg-emerald-500/10 text-emerald-200' : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-emerald-500/30',
    security: active ? 'border-violet-400/50 bg-violet-500/10 text-violet-200' : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-violet-500/30',
    general: active ? 'border-slate-500/60 bg-slate-800 text-white' : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600',
  };

  return (
    <button onClick={onClick} className={cn('rounded-[22px] border p-5 text-left transition-all', accents[accent])}>
      <div className="flex items-center gap-3">
        <div className="rounded-2xl bg-black/20 p-3">{icon}</div>
        <div className="text-sm font-bold">{label}</div>
      </div>
    </button>
  );
}

function NavButton({
  active,
  onClick,
  icon,
  label,
  disabled,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'flex flex-1 flex-col items-center gap-1 rounded-2xl py-3 transition-colors',
        active ? 'bg-sky-400/10 text-sky-300' : 'text-slate-500 hover:text-slate-200',
        disabled && 'cursor-not-allowed opacity-40',
      )}
    >
      {icon}
      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em]">{label}</span>
    </button>
  );
}

function MessagePreview({ message, selfId }: { key?: React.Key; message: Message; selfId?: string }) {
  const mine = message.senderId === selfId;
  return (
    <div className={cn('rounded-2xl border p-4', mine ? 'border-sky-400/30 bg-sky-500/10' : 'border-slate-800 bg-slate-950')}>
      <div className="flex items-center justify-between gap-3">
        <span className={cn('text-[10px] font-bold uppercase tracking-[0.18em]', mine ? 'text-sky-200' : 'text-slate-400')}>
          {message.senderName}
        </span>
        <span className="font-mono text-[10px] text-slate-500">
          {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-slate-200">{message.text}</p>
    </div>
  );
}

function ChatBubble({ message, selfId }: { key?: React.Key; message: Message; selfId?: string }) {
  const mine = message.senderId === selfId;
  return (
    <div className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
      <div className={cn('max-w-[82%] rounded-[20px] border px-4 py-3', mine ? 'border-sky-400/30 bg-sky-500/15' : 'border-slate-800 bg-slate-900/90')}>
        <div className="flex items-center justify-between gap-3">
          <span className={cn('text-[10px] font-bold uppercase tracking-[0.18em]', mine ? 'text-sky-200' : 'text-slate-400')}>
            {message.senderName}
          </span>
          <span className="font-mono text-[10px] text-slate-500">
            {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-slate-100">{message.text}</p>
        <div className="mt-2 text-[10px] font-mono uppercase tracking-[0.18em] text-slate-500">
          {message.deliveryStatus || 'delivered'}
        </div>
      </div>
    </div>
  );
}
