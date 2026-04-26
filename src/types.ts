export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export type UserRole = 'guest' | 'staff' | 'responder' | 'admin';

export type AlertType = 'fire' | 'medical' | 'security' | 'general';
export type AlertSeverity = 'critical' | 'high' | 'medium';
export type AlertStatus = 'open' | 'dispatched' | 'accepted' | 'on_scene' | 'resolved';
export type TimelineTone = 'info' | 'critical' | 'warning' | 'success';
export type MessageKind = 'chat' | 'broadcast' | 'system';
export type MessageScope = 'room' | 'floor' | 'hotel';

export interface User {
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  hotelCode?: string;
  roomNumber?: string;
  floorNumber?: number;
  agencyName?: string;
  responderType?: AlertType;
  coverageZone?: string;
  verified?: boolean;
}

export interface DispatchScore {
  distance: number;
  typeMatch: number;
  reliability: number;
  total: number;
}

export interface BlueprintPoint {
  x: number;
  y: number;
}

export interface BlueprintRoom {
  room: string;
  x: number;
  y: number;
  width: number;
  height: number;
  wing: 'north' | 'south' | 'east';
}

export interface FloorBlueprint {
  floor: number;
  label: string;
  rooms: BlueprintRoom[];
  stairwells: Array<{
    id: 'A' | 'B';
    label: string;
    x: number;
    y: number;
    width: number;
    height: number;
  }>;
  liftCore: {
    label: string;
    x: number;
    y: number;
    width: number;
    height: number;
  };
  responderEntry: BlueprintPoint;
  assemblyPoint: BlueprintPoint;
  corridorPaths: BlueprintPoint[][];
}

export interface TimelineEntry {
  id: string;
  label: string;
  detail: string;
  at: string;
  tone: TimelineTone;
}

export interface Alert {
  id: string;
  hotelCode: string;
  hotelName: string;
  guestId: string;
  guestName: string;
  floor: number;
  currentFloor?: number;
  room: string;
  type: AlertType;
  severity: AlertSeverity;
  status: AlertStatus;
  description?: string;
  instruction?: string;
  translatedInstruction?: string;
  language?: string;
  createdAt: string;
  updatedAt: string;
  responderId?: string;
  responderName?: string;
  responderAgency?: string;
  responderLocation?: {
    lat: number;
    lng: number;
  };
  navigationProgress?: number;
  responderEtaMinutes?: number;
  safetyConfirmations?: {
    [uid: string]: boolean;
  };
  dispatchDeadline?: string;
  safetyDeadlineAt?: string;
  reportReadyAt?: string;
  reportReady?: boolean;
  followUpRequired?: boolean;
  dispatchEscalated?: boolean;
  accessRevoked?: boolean;
  assemblyPoint?: string;
  exitRoute?: string;
  dispatchScore?: DispatchScore;
  timeline?: TimelineEntry[];
}

export interface Message {
  id: string;
  alertId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  text: string;
  translatedText?: string;
  timestamp: string;
  kind: MessageKind;
  scope?: MessageScope;
  deliveryStatus?: 'sent' | 'delivered';
}

export interface HotelProfile {
  code: string;
  name: string;
  city: string;
  exitRoute: string;
  assemblyPoint: string;
  totalCheckedIn: number;
  staff: string[];
  floorPlans: string[];
}

export interface GuestDirectoryEntry {
  id: string;
  name: string;
  room: string;
  floor: number;
  currentFloor?: number;
  language: string;
  hotelCode: string;
}
