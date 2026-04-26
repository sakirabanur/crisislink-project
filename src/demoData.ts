import { Alert, AlertType, BlueprintPoint, BlueprintRoom, DispatchScore, FloorBlueprint, GuestDirectoryEntry, HotelProfile, TimelineEntry, TimelineTone } from './types';

export const HOTEL_COORDS = {
  lat: 13.0505,
  lng: 80.2824,
};

export const RESPONDER_START = {
  lat: 13.0827,
  lng: 80.2707,
};

export const DEMO_HOTEL_PROFILE: HotelProfile = {
  code: 'GR4X2K',
  name: 'Hotel Grand Chennai',
  city: 'Chennai',
  exitRoute: 'Use Exit Stairwell B beside the west service corridor.',
  assemblyPoint: 'Assembly Point A, west forecourt near the fountain.',
  totalCheckedIn: 47,
  staff: ['Maya Iyer', 'Anil Kumar', 'Front Desk Team'],
  floorPlans: ['Floor 5 evacuation map', 'Floor 6 evacuation map', 'Floor 7 evacuation map'],
};

export const DEMO_GUEST_DIRECTORY: GuestDirectoryEntry[] = [
  { id: 'demo-guest', name: 'Anaya Rao', room: '604', floor: 6, language: 'English', hotelCode: 'GR4X2K' },
  { id: 'guest-601', name: 'Priya Sharma', room: '601', floor: 6, language: 'Hindi', hotelCode: 'GR4X2K' },
  { id: 'guest-602', name: 'Karthik Raman', room: '602', floor: 6, language: 'Tamil', hotelCode: 'GR4X2K' },
  { id: 'guest-603', name: 'Fatima Noor', room: '603', floor: 6, language: 'English', hotelCode: 'GR4X2K' },
  { id: 'guest-608', name: 'Daniel Joseph', room: '608', floor: 6, language: 'English', hotelCode: 'GR4X2K' },
  { id: 'guest-610', name: 'Meera Das', room: '610', floor: 6, language: 'Hindi', hotelCode: 'GR4X2K' },
  { id: 'guest-714', name: 'Claire Martin', room: '714', floor: 7, language: 'French', hotelCode: 'GR4X2K' },
  { id: 'guest-910', name: 'Aarav Singh', room: '910', floor: 9, language: 'English', hotelCode: 'GR4X2K' },
];

export const ROOM_GRID = ['601', '602', '603', '604', '605', '606', '607', '608', '609', '610', '611', '612'];

const BLUEPRINT_ROOM_TEMPLATE: Array<Omit<BlueprintRoom, 'room'> & { suffix: string }> = [
  { suffix: '01', x: 156, y: 118, width: 86, height: 88, wing: 'north' },
  { suffix: '02', x: 258, y: 118, width: 86, height: 88, wing: 'north' },
  { suffix: '03', x: 360, y: 118, width: 86, height: 88, wing: 'north' },
  { suffix: '04', x: 462, y: 118, width: 86, height: 88, wing: 'north' },
  { suffix: '05', x: 564, y: 118, width: 86, height: 88, wing: 'north' },
  { suffix: '06', x: 666, y: 118, width: 86, height: 88, wing: 'north' },
  { suffix: '07', x: 156, y: 392, width: 86, height: 88, wing: 'south' },
  { suffix: '08', x: 258, y: 392, width: 86, height: 88, wing: 'south' },
  { suffix: '09', x: 360, y: 392, width: 86, height: 88, wing: 'south' },
  { suffix: '10', x: 462, y: 392, width: 86, height: 88, wing: 'south' },
  { suffix: '11', x: 564, y: 392, width: 86, height: 88, wing: 'south' },
  { suffix: '12', x: 666, y: 392, width: 86, height: 88, wing: 'south' },
  { suffix: '13', x: 786, y: 130, width: 82, height: 50, wing: 'east' },
  { suffix: '14', x: 786, y: 188, width: 82, height: 50, wing: 'east' },
  { suffix: '15', x: 786, y: 246, width: 82, height: 50, wing: 'east' },
  { suffix: '16', x: 786, y: 304, width: 82, height: 50, wing: 'east' },
  { suffix: '17', x: 786, y: 362, width: 82, height: 50, wing: 'east' },
  { suffix: '18', x: 786, y: 420, width: 82, height: 50, wing: 'east' },
];

export const QUICK_REPLY_CHIPS = [
  'Still in my room',
  'Need help moving',
  'Safe to use stairs?',
];

function roomNumberForFloor(floor: number, suffix: string) {
  return `${floor}${suffix}`;
}

function roomCenter(room: BlueprintRoom): BlueprintPoint {
  return {
    x: room.x + (room.width / 2),
    y: room.y + (room.height / 2),
  };
}

function roomDoor(room: BlueprintRoom): BlueprintPoint {
  if (room.wing === 'north') {
    return { x: room.x + (room.width / 2), y: room.y + room.height };
  }

  if (room.wing === 'south') {
    return { x: room.x + (room.width / 2), y: room.y };
  }

  return { x: room.x, y: room.y + (room.height / 2) };
}

export function buildFloorBlueprint(floor: number): FloorBlueprint {
  return {
    floor,
    label: `Floor ${floor}`,
    rooms: BLUEPRINT_ROOM_TEMPLATE.map((room) => ({
      room: roomNumberForFloor(floor, room.suffix),
      x: room.x,
      y: room.y,
      width: room.width,
      height: room.height,
      wing: room.wing,
    })),
    stairwells: [
      { id: 'B', label: 'Stair B', x: 96, y: 232, width: 44, height: 116 },
      { id: 'A', label: 'Stair A', x: 892, y: 232, width: 44, height: 116 },
    ],
    liftCore: {
      label: 'Lift Core',
      x: 458,
      y: 236,
      width: 92,
      height: 108,
    },
    responderEntry: { x: 504, y: 580 },
    assemblyPoint: { x: 80, y: 556 },
    corridorPaths: [
      [{ x: 140, y: 290 }, { x: 780, y: 290 }],
      [{ x: 780, y: 290 }, { x: 892, y: 290 }],
      [{ x: 140, y: 290 }, { x: 96, y: 290 }],
      [{ x: 780, y: 160 }, { x: 780, y: 462 }],
    ],
  };
}

export function getBlueprintRoom(blueprint: FloorBlueprint, roomNumber?: string) {
  if (!roomNumber) {
    return undefined;
  }

  return blueprint.rooms.find((room) => room.room === roomNumber);
}

export function buildEscapePath(blueprint: FloorBlueprint, roomNumber?: string): BlueprintPoint[] {
  const room = getBlueprintRoom(blueprint, roomNumber);
  if (!room) {
    return [];
  }

  const door = roomDoor(room);
  const stairwell = room.wing === 'east' || door.x > 520 ? blueprint.stairwells.find((item) => item.id === 'A') : blueprint.stairwells.find((item) => item.id === 'B');

  if (!stairwell) {
    return [];
  }

  const corridorNode = room.wing === 'east'
    ? { x: 780, y: door.y }
    : { x: door.x, y: 290 };
  const stairNode = {
    x: stairwell.x + (stairwell.width / 2),
    y: stairwell.y + (stairwell.height / 2),
  };
  const exitNode = {
    x: stairwell.id === 'B' ? 42 : 958,
    y: stairNode.y,
  };

  return [
    roomCenter(room),
    door,
    corridorNode,
    stairNode,
    exitNode,
  ];
}

export function buildResponderFloorPath(
  blueprint: FloorBlueprint,
  roomNumber?: string,
  preferStairs = false,
): BlueprintPoint[] {
  const room = getBlueprintRoom(blueprint, roomNumber);
  if (!room) {
    return [];
  }

  const door = roomDoor(room);
  const stairwell = room.wing === 'east' || door.x > 520 ? blueprint.stairwells.find((item) => item.id === 'A') : blueprint.stairwells.find((item) => item.id === 'B');
  const coreNode = preferStairs && stairwell
    ? {
      x: stairwell.x + (stairwell.width / 2),
      y: stairwell.y + (stairwell.height / 2),
    }
    : {
      x: blueprint.liftCore.x + (blueprint.liftCore.width / 2),
      y: blueprint.liftCore.y + (blueprint.liftCore.height / 2),
    };
  const corridorNode = room.wing === 'east'
    ? { x: 780, y: door.y }
    : { x: door.x, y: 290 };
  const branchNode = room.wing === 'east'
    ? { x: 780, y: 290 }
    : corridorNode;

  return [
    blueprint.responderEntry,
    { x: blueprint.responderEntry.x, y: 498 },
    { x: coreNode.x, y: 498 },
    coreNode,
    branchNode,
    corridorNode,
    door,
    roomCenter(room),
  ];
}

export const BROADCAST_PRESETS = [
  {
    id: 'fire-evac',
    label: 'Fire evacuation',
    english: 'Critical incident on your floor. Leave by the nearest safe stairwell and move to Assembly Point A.',
    tamil: 'Ungal floor-il mukkiya apayam undu. Migavum padhukappana stairwell vazhiyaaga purappattu Assembly Point A-kku sellavum.',
    hindi: 'Aapke floor par gambhir ghatna hai. Sabse surakshit stairwell se nikal kar Assembly Point A par pahuchein.',
  },
  {
    id: 'shelter',
    label: 'Shelter in place',
    english: 'Stay in your room, seal the door if needed, and wait for direct instructions from hotel command.',
    tamil: 'Ungal araiyil thangavum, thevaiyendraal vaasalai moodavum, hotel command-in neraana vazhikaattal varum varai kathirkkavum.',
    hindi: 'Apne kamre mein rahiye, zarurat ho to darwaza band kijiye, aur hotel command ke nirdesh ka intezar kijiye.',
  },
  {
    id: 'all-clear',
    label: 'All clear',
    english: 'The incident has been handled. Please confirm you are safe in the CrisisLink app.',
    tamil: 'Sambavam kaiyaalappattadhu. CrisisLink app-il neengal padhukappaga ullirgal enbadha urudhipaduthavum.',
    hindi: 'Ghatna sambhaal li gayi hai. Kripya CrisisLink app mein apni suraksha ki pushti karein.',
  },
];

export function getInstructionCopy(type: AlertType) {
  switch (type) {
    case 'fire':
      return {
        instruction: 'Stay low, avoid elevators, and move toward Exit Stairwell B if smoke is not blocking your path.',
        translatedInstruction: 'Stay low, avoid elevators, and move toward Exit Stairwell B if smoke is not blocking your path.',
        language: 'English',
      };
    case 'medical':
      return {
        instruction: 'Keep the patient still, clear a path to the room, and keep the line open for responder questions.',
        translatedInstruction: 'Keep the patient still, clear a path to the room, and keep the line open for responder questions.',
        language: 'English',
      };
    case 'security':
      return {
        instruction: 'Lock the door, stay away from the corridor, and keep responding in chat only if it is safe.',
        translatedInstruction: 'Lock the door, stay away from the corridor, and keep responding in chat only if it is safe.',
        language: 'English',
      };
    default:
      return {
        instruction: 'Help is already on the way. Stay calm, keep your phone nearby, and follow direct hotel updates.',
        translatedInstruction: 'Help is already on the way. Stay calm, keep your phone nearby, and follow direct hotel updates.',
        language: 'English',
      };
  }
}

export function scoreDispatch(type: AlertType): DispatchScore {
  const distance = 92;
  const reliability = 97;
  const typeMatch = type === 'fire' ? 100 : type === 'medical' ? 96 : 88;
  return {
    distance,
    reliability,
    typeMatch,
    total: Math.round((distance * 0.4) + (typeMatch * 0.35) + (reliability * 0.25)),
  };
}

export function createTimelineEntry(label: string, detail: string, tone: TimelineTone = 'info'): TimelineEntry {
  return {
    id: `${label.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    label,
    detail,
    tone,
    at: new Date().toISOString(),
  };
}

export function buildSeedResolvedAlert(): Alert {
  const now = Date.now();
  return {
    id: 'seed-report-318',
    hotelCode: DEMO_HOTEL_PROFILE.code,
    hotelName: DEMO_HOTEL_PROFILE.name,
    guestId: 'guest-318',
    guestName: 'Neha Kapoor',
    floor: 3,
    room: '318',
    type: 'medical',
    severity: 'high',
    status: 'resolved',
    description: 'Guest reported chest discomfort and difficulty breathing.',
    instruction: 'Remain seated, unlock the door if safe, and keep the airway clear until medical staff arrive.',
    translatedInstruction: 'Remain seated, unlock the door if safe, and keep the airway clear until medical staff arrive.',
    language: 'English',
    createdAt: new Date(now - 1000 * 60 * 34).toISOString(),
    updatedAt: new Date(now - 1000 * 60 * 20).toISOString(),
    responderId: 'demo-responder',
    responderName: 'Arjun Menon',
    responderAgency: 'Chennai Fire & Rescue',
    responderLocation: HOTEL_COORDS,
    navigationProgress: 100,
    responderEtaMinutes: 0,
    safetyConfirmations: {
      'guest-318': true,
    },
    reportReadyAt: new Date(now - 1000 * 60 * 19).toISOString(),
    reportReady: true,
    followUpRequired: false,
    dispatchEscalated: false,
    accessRevoked: true,
    assemblyPoint: DEMO_HOTEL_PROFILE.assemblyPoint,
    exitRoute: DEMO_HOTEL_PROFILE.exitRoute,
    dispatchScore: scoreDispatch('medical'),
    timeline: [
      {
        id: 'seed-raised',
        label: 'Alert raised',
        detail: 'Guest in Room 318 pressed RAISE ALERT and included medical symptoms.',
        at: new Date(now - 1000 * 60 * 34).toISOString(),
        tone: 'critical',
      },
      {
        id: 'seed-dispatch',
        label: 'Dispatch scored',
        detail: 'Medical unit scored highest in zone coverage and was notified first.',
        at: new Date(now - 1000 * 60 * 33).toISOString(),
        tone: 'warning',
      },
      {
        id: 'seed-accepted',
        label: 'Responder accepted',
        detail: 'Arjun Menon accepted the dispatch and floor-plan access was released.',
        at: new Date(now - 1000 * 60 * 31).toISOString(),
        tone: 'info',
      },
      {
        id: 'seed-scene',
        label: 'On scene',
        detail: 'Responder marked on scene at Floor 3, Room 318.',
        at: new Date(now - 1000 * 60 * 26).toISOString(),
        tone: 'info',
      },
      {
        id: 'seed-resolved',
        label: 'Incident resolved',
        detail: 'Guest stabilized and hotel command sent final safety confirmation.',
        at: new Date(now - 1000 * 60 * 20).toISOString(),
        tone: 'success',
      },
      {
        id: 'seed-safe',
        label: 'Guest confirmed safe',
        detail: 'Safety confirmation received before the 60-second follow-up window elapsed.',
        at: new Date(now - 1000 * 60 * 19).toISOString(),
        tone: 'success',
      },
    ],
  };
}
