/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { buildSeedResolvedAlert, createTimelineEntry, DEMO_GUEST_DIRECTORY, DEMO_HOTEL_PROFILE, getInstructionCopy, HOTEL_COORDS, RESPONDER_START, scoreDispatch } from '../demoData';
import { Alert, GuestDirectoryEntry, HotelProfile, Message, User, UserRole } from '../types';

interface FirebaseContextType {
  user: User | null;
  alerts: Alert[];
  messages: Message[];
  hotelProfile: HotelProfile;
  guestDirectory: GuestDirectoryEntry[];
  loading: boolean;
  setDemoUser: (role: UserRole | null) => void;
  updateCurrentUser: (patch: Partial<User>) => void;
  updateHotelProfile: (patch: Partial<HotelProfile>) => void;
  createAlert: (alert: Omit<Alert, 'id' | 'createdAt' | 'updatedAt' | 'hotelName' | 'dispatchScore' | 'timeline' | 'responderEtaMinutes' | 'instruction' | 'translatedInstruction' | 'language' | 'reportReady' | 'reportReadyAt'>) => Promise<Alert>;
  updateAlert: (alertId: string, patch: Partial<Alert>) => Promise<void>;
  sendMessage: (input: Pick<Message, 'alertId' | 'senderId' | 'senderName' | 'senderRole' | 'text' | 'kind' | 'scope'> & Partial<Pick<Message, 'translatedText'>>) => Promise<void>;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextType | undefined>(undefined);
const ALERTS_KEY = 'crisislink-demo-alerts-v2';
const MESSAGES_KEY = 'crisislink-demo-messages-v2';
const HOTEL_KEY = 'crisislink-demo-hotel-v2';
const GUESTS_KEY = 'crisislink-demo-guests-v2';

const demoUsers: Record<UserRole, User> = {
  guest: {
    uid: 'demo-guest',
    email: 'guest@crisislink.demo',
    name: 'Anaya Rao',
    role: 'guest',
    hotelCode: DEMO_HOTEL_PROFILE.code,
    floorNumber: 6,
    roomNumber: '604',
  },
  staff: {
    uid: 'demo-staff',
    email: 'ops@crisislink.demo',
    name: 'Maya Iyer',
    role: 'staff',
    hotelCode: DEMO_HOTEL_PROFILE.code,
  },
  responder: {
    uid: 'demo-responder',
    email: 'responder@crisislink.demo',
    name: 'Arjun Menon',
    role: 'responder',
    agencyName: 'Chennai Fire & Rescue',
    responderType: 'fire',
    coverageZone: 'Zone A - Central Chennai',
    verified: false,
  },
  admin: {
    uid: 'demo-admin',
    email: 'admin@crisislink.demo',
    name: 'CrisisLink Admin',
    role: 'admin',
    hotelCode: DEMO_HOTEL_PROFILE.code,
  },
};

function readStoredValue<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) as T : fallback;
  } catch {
    return fallback;
  }
}

function nowIso() {
  return new Date().toISOString();
}

function buildMessage(
  alertId: string,
  senderName: string,
  senderRole: Message['senderRole'],
  text: string,
  kind: Message['kind'],
  scope: Message['scope'] = 'room',
  senderId: string = senderRole,
  translatedText?: string,
) {
  return {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    alertId,
    senderId,
    senderName,
    senderRole,
    text,
    translatedText,
    timestamp: nowIso(),
    kind,
    scope,
    deliveryStatus: 'delivered' as const,
  };
}

function withUpdatedTimeline(alert: Alert, entry: ReturnType<typeof createTimelineEntry>) {
  return [...(alert.timeline || []), entry];
}

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUserProfile, setFirebaseUserProfile] = useState<User | null>(null);
  const [demoUser, setDemoUserState] = useState<User | null>(null);
  const [alerts, setAlerts] = useState<Alert[]>(() => readStoredValue(ALERTS_KEY, [buildSeedResolvedAlert()]));
  const [messages, setMessages] = useState<Message[]>(() => readStoredValue(MESSAGES_KEY, []));
  const [hotelProfile, setHotelProfile] = useState<HotelProfile>(() => readStoredValue(HOTEL_KEY, DEMO_HOTEL_PROFILE));
  const [guestDirectory, setGuestDirectory] = useState<GuestDirectoryEntry[]>(() => readStoredValue(GUESTS_KEY, DEMO_GUEST_DIRECTORY));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    localStorage.setItem(ALERTS_KEY, JSON.stringify(alerts));
  }, [alerts]);

  useEffect(() => {
    localStorage.setItem(MESSAGES_KEY, JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
    localStorage.setItem(HOTEL_KEY, JSON.stringify(hotelProfile));
  }, [hotelProfile]);

  useEffect(() => {
    localStorage.setItem(GUESTS_KEY, JSON.stringify(guestDirectory));
  }, [guestDirectory]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const userRef = doc(db, 'users', firebaseUser.uid);
        const unsubscribeUser = onSnapshot(userRef, (snapshot) => {
          if (snapshot.exists()) {
            setFirebaseUserProfile(snapshot.data() as User);
          } else {
            const newUser: User = {
              uid: firebaseUser.uid,
              email: firebaseUser.email || '',
              name: firebaseUser.displayName || 'Guest',
              role: 'guest',
              hotelCode: hotelProfile.code,
              floorNumber: 6,
              roomNumber: '604',
            };
            setDoc(userRef, {
              ...newUser,
              createdAt: serverTimestamp(),
            });
            setFirebaseUserProfile(newUser);
          }
          setLoading(false);
        });

        return () => unsubscribeUser();
      }

      setFirebaseUserProfile(null);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [hotelProfile.code]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      const queuedMessages: Message[] = [];
      setAlerts((currentAlerts) => {
        const now = Date.now();
        let changed = false;

        const nextAlerts = currentAlerts.map((alert) => {
          let nextAlert = alert;
          let nextTimeline = alert.timeline || [];

          if (
            alert.status === 'dispatched' &&
            alert.dispatchDeadline &&
            Date.parse(alert.dispatchDeadline) <= now &&
            !alert.dispatchEscalated
          ) {
            nextAlert = {
              ...nextAlert,
              dispatchEscalated: true,
              dispatchDeadline: new Date(now + 30000).toISOString(),
              updatedAt: nowIso(),
            };
            nextTimeline = withUpdatedTimeline(nextAlert, createTimelineEntry(
              'Cascade notice',
              'No responder accepted in 30 seconds. The next eligible unit was notified.',
              'warning',
            ));
            queuedMessages.push(buildMessage(alert.id, 'Dispatch Engine', 'admin', 'Cascade dispatch triggered for the next responder in zone.', 'system', 'hotel'));
            changed = true;
          }

          if ((alert.status === 'accepted' || alert.status === 'on_scene') && alert.responderLocation) {
            const nextProgress = alert.status === 'on_scene'
              ? 100
              : Math.min((alert.navigationProgress || 22) + 7, 94);
            const ratio = nextProgress / 100;
            const nextLocation = alert.status === 'on_scene'
              ? HOTEL_COORDS
              : {
                lat: RESPONDER_START.lat + ((HOTEL_COORDS.lat - RESPONDER_START.lat) * ratio),
                lng: RESPONDER_START.lng + ((HOTEL_COORDS.lng - RESPONDER_START.lng) * ratio),
              };

            if (nextProgress !== alert.navigationProgress || nextLocation.lat !== alert.responderLocation.lat || nextLocation.lng !== alert.responderLocation.lng) {
              nextAlert = {
                ...nextAlert,
                responderLocation: nextLocation,
                navigationProgress: nextProgress,
                responderEtaMinutes: alert.status === 'on_scene' ? 0 : Math.max(1, Math.round((100 - nextProgress) / 14)),
                updatedAt: nowIso(),
              };
              changed = true;
            }
          }

          if (
            alert.status === 'resolved' &&
            alert.safetyDeadlineAt &&
            Date.parse(alert.safetyDeadlineAt) <= now &&
            alert.safetyConfirmations?.[alert.guestId] !== true &&
            !alert.followUpRequired
          ) {
            nextAlert = {
              ...nextAlert,
              followUpRequired: true,
              updatedAt: nowIso(),
            };
            nextTimeline = withUpdatedTimeline(nextAlert, createTimelineEntry(
              'Safety follow-up required',
              `No confirmation arrived from Room ${alert.room} within 60 seconds. Manual check needed.`,
              'critical',
            ));
            queuedMessages.push(buildMessage(alert.id, 'Hotel Command', 'staff', `Room ${alert.room} has not confirmed safety. Responder follow-up required.`, 'system', 'floor'));
            changed = true;
          }

          if (
            alert.status === 'resolved' &&
            alert.reportReadyAt &&
            Date.parse(alert.reportReadyAt) <= now &&
            !alert.reportReady
          ) {
            nextAlert = {
              ...nextAlert,
              reportReady: true,
              updatedAt: nowIso(),
            };
            changed = true;
          }

          if (nextTimeline !== nextAlert.timeline) {
            nextAlert = {
              ...nextAlert,
              timeline: nextTimeline,
            };
          }

          return nextAlert;
        });

        return changed ? nextAlerts : currentAlerts;
      });

      if (queuedMessages.length) {
        setMessages((currentMessages) => [...queuedMessages, ...currentMessages]);
      }
    }, 3000);

    return () => window.clearInterval(interval);
  }, []);

  const user = useMemo(() => demoUser || firebaseUserProfile, [demoUser, firebaseUserProfile]);

  const setDemoUser = (role: UserRole | null) => {
    if (!role) {
      setDemoUserState(null);
      return;
    }

    if (role === 'guest') {
      const guestRecord = guestDirectory.find((entry) => entry.id === 'demo-guest');
      setDemoUserState({
        ...demoUsers.guest,
        name: guestRecord?.name || demoUsers.guest.name,
        roomNumber: guestRecord?.room || demoUsers.guest.roomNumber,
        floorNumber: guestRecord?.floor || demoUsers.guest.floorNumber,
        hotelCode: guestRecord?.hotelCode || hotelProfile.code,
      });
      return;
    }

    if (role === 'staff') {
      setDemoUserState({
        ...demoUsers.staff,
        hotelCode: hotelProfile.code,
      });
      return;
    }

    setDemoUserState(demoUsers[role]);
  };

  const updateCurrentUser = (patch: Partial<User>) => {
    setDemoUserState((current) => (current ? { ...current, ...patch } : current));
    setFirebaseUserProfile((current) => (current ? { ...current, ...patch } : current));

    const activeUser = demoUser || firebaseUserProfile;
    if (activeUser?.role === 'guest') {
      setGuestDirectory((currentEntries) => currentEntries.map((entry) => (
        entry.id === activeUser.uid
          ? {
            ...entry,
            name: patch.name || entry.name,
            room: patch.roomNumber || entry.room,
            floor: patch.floorNumber || entry.floor,
            currentFloor: patch.floorNumber || entry.currentFloor,
            hotelCode: patch.hotelCode || entry.hotelCode,
          }
          : entry
      )));
    }
  };

  const updateHotelProfile = (patch: Partial<HotelProfile>) => {
    setHotelProfile((currentProfile) => ({ ...currentProfile, ...patch }));
  };

  const createAlert = async (alert: Omit<Alert, 'id' | 'createdAt' | 'updatedAt' | 'hotelName' | 'dispatchScore' | 'timeline' | 'responderEtaMinutes' | 'instruction' | 'translatedInstruction' | 'language' | 'reportReady' | 'reportReadyAt'>) => {
    const timestamp = nowIso();
    const instructionCopy = getInstructionCopy(alert.type);
    const currentFloor = alert.currentFloor || alert.floor;
    const nextAlert: Alert = {
      ...alert,
      id: `alert-${Date.now()}`,
      hotelName: hotelProfile.name,
      status: 'dispatched',
      createdAt: timestamp,
      updatedAt: timestamp,
      currentFloor,
      dispatchDeadline: new Date(Date.now() + 30000).toISOString(),
      reportReady: false,
      reportReadyAt: undefined,
      followUpRequired: false,
      dispatchEscalated: false,
      accessRevoked: false,
      responderEtaMinutes: 7,
      instruction: instructionCopy.instruction,
      translatedInstruction: instructionCopy.translatedInstruction,
      language: instructionCopy.language,
      assemblyPoint: hotelProfile.assemblyPoint,
      exitRoute: hotelProfile.exitRoute,
      dispatchScore: scoreDispatch(alert.type),
      timeline: [
        createTimelineEntry('Alert raised', `${alert.guestName} pressed RAISE ALERT from Room ${alert.room}.`, 'critical'),
        createTimelineEntry('Hotel notified', `${hotelProfile.name} command centre received the incident immediately.`, 'warning'),
        createTimelineEntry('Dispatch scored', 'Responder dispatch scoring ran in the background without delaying the alert.', 'info'),
      ],
    };

    setAlerts((currentAlerts) => [nextAlert, ...currentAlerts]);
    setMessages((currentMessages) => [
      buildMessage(nextAlert.id, 'Hotel Command', 'staff', 'Alert received. Stay near the room entrance if it is safe and keep this chat open.', 'system', 'room'),
      buildMessage(nextAlert.id, 'CrisisLink', 'admin', 'Hotel HQ and responders were notified simultaneously. AI triage is now enriching the alert.', 'system', 'hotel'),
      ...currentMessages,
    ]);

    return nextAlert;
  };

  const updateAlert = async (alertId: string, patch: Partial<Alert>) => {
    const queuedMessages: Message[] = [];

    setAlerts((currentAlerts) => currentAlerts.map((alert) => {
      if (alert.id !== alertId) {
        return alert;
      }

      let nextAlert: Alert = {
        ...alert,
        ...patch,
        updatedAt: nowIso(),
      };
      let nextTimeline = alert.timeline || [];

      if (patch.status && patch.status !== alert.status) {
        if (patch.status === 'accepted') {
          nextAlert = {
            ...nextAlert,
            responderEtaMinutes: 6,
            navigationProgress: patch.navigationProgress || 22,
            responderLocation: patch.responderLocation || RESPONDER_START,
            accessRevoked: false,
          };
          nextTimeline = withUpdatedTimeline(nextAlert, createTimelineEntry(
            'Responder accepted',
            `${patch.responderName || 'Assigned responder'} accepted the dispatch and GPS broadcast began.`,
            'info',
          ));
          queuedMessages.push(buildMessage(alert.id, patch.responderName || 'Responder', 'responder', `I have accepted the alert for Room ${alert.room}. Live ETA is now visible to guest and hotel command.`, 'chat', 'room', patch.responderId || 'responder'));
        }

        if (patch.status === 'on_scene') {
          nextAlert = {
            ...nextAlert,
            navigationProgress: 100,
            responderEtaMinutes: 0,
            responderLocation: HOTEL_COORDS,
          };
          nextTimeline = withUpdatedTimeline(nextAlert, createTimelineEntry(
            'Responder on scene',
            `Responder reached Floor ${alert.currentFloor || alert.floor} and unlocked the scoped floor plan.`,
            'info',
          ));
          queuedMessages.push(buildMessage(alert.id, 'Responder', 'responder', 'On scene now. Beginning in-person assessment.', 'chat', 'room', patch.responderId || alert.responderId || 'responder'));
        }

        if (patch.status === 'resolved') {
          nextAlert = {
            ...nextAlert,
            accessRevoked: true,
            navigationProgress: 100,
            responderEtaMinutes: 0,
            safetyDeadlineAt: new Date(Date.now() + 60000).toISOString(),
            reportReadyAt: new Date(Date.now() + 5000).toISOString(),
            reportReady: false,
          };
          nextTimeline = withUpdatedTimeline(nextAlert, createTimelineEntry(
            'Incident resolved',
            'Responder marked the incident resolved. Safety confirmation countdown started for affected guests.',
            'success',
          ));
          queuedMessages.push(buildMessage(alert.id, 'Hotel Command', 'staff', 'The situation has been handled. Please confirm whether you are safe.', 'broadcast', 'floor'));
        }
      }

      const previousSafe = alert.safetyConfirmations?.[alert.guestId] === true;
      const nextSafe = nextAlert.safetyConfirmations?.[alert.guestId] === true;
      if (!previousSafe && nextSafe) {
        nextTimeline = withUpdatedTimeline(nextAlert, createTimelineEntry(
          'Guest confirmed safe',
          `${alert.guestName} confirmed safety from Room ${alert.room}.`,
          'success',
        ));
        queuedMessages.push(buildMessage(alert.id, alert.guestName, 'guest', 'I am safe.', 'chat', 'room', alert.guestId));
      }

      if (patch.description && patch.description !== alert.description) {
        nextTimeline = withUpdatedTimeline(nextAlert, createTimelineEntry(
          'Guest context updated',
          'Additional incident details were added after the alert was already in motion.',
          'info',
        ));
      }

      if (patch.instruction && patch.instruction !== alert.instruction) {
        nextTimeline = withUpdatedTimeline(nextAlert, createTimelineEntry(
          'AI triage completed',
          `AI classified the alert as ${nextAlert.type} with ${nextAlert.severity} severity.`,
          'warning',
        ));
      }

      nextAlert.timeline = nextTimeline;
      return nextAlert;
    }));

    if (queuedMessages.length) {
      setMessages((currentMessages) => [...queuedMessages, ...currentMessages]);
    }
  };

  const sendMessage = async (input: Pick<Message, 'alertId' | 'senderId' | 'senderName' | 'senderRole' | 'text' | 'kind' | 'scope'> & Partial<Pick<Message, 'translatedText'>>) => {
    const nextMessage: Message = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      alertId: input.alertId,
      senderId: input.senderId,
      senderName: input.senderName,
      senderRole: input.senderRole,
      text: input.text,
      translatedText: input.translatedText,
      timestamp: nowIso(),
      kind: input.kind,
      scope: input.scope,
      deliveryStatus: 'delivered',
    };

    setMessages((currentMessages) => [nextMessage, ...currentMessages]);
  };

  const signIn = async () => {
    return Promise.resolve();
  };

  const signOut = async () => {
    setDemoUserState(null);
    await auth.signOut();
  };

  return (
    <FirebaseContext.Provider
      value={{
        user,
        alerts,
        messages,
        hotelProfile,
        guestDirectory,
        loading,
        setDemoUser,
        updateCurrentUser,
        updateHotelProfile,
        createAlert,
        updateAlert,
        sendMessage,
        signIn,
        signOut,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}

export const useFirebase = () => {
  const context = useContext(FirebaseContext);
  if (!context) {
    throw new Error('useFirebase must be used within FirebaseProvider');
  }
  return context;
};
