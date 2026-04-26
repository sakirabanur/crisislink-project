import { AlertTriangle, Building2, DoorOpen, Navigation, RadioTower, Users } from 'lucide-react';
import { buildEscapePath, buildFloorBlueprint, buildResponderFloorPath } from '../demoData';
import { Alert, BlueprintPoint, GuestDirectoryEntry, HotelProfile } from '../types';
import { cn } from '../lib/utils';

type BlueprintMode = 'guest' | 'hotel' | 'responder';

interface HotelBlueprintProps {
  mode: BlueprintMode;
  floor: number;
  currentRoom?: string;
  alert?: Alert | null;
  alerts?: Alert[];
  guestDirectory?: GuestDirectoryEntry[];
  hotelProfile: HotelProfile;
  title?: string;
  subtitle?: string;
  compact?: boolean;
  className?: string;
}

const MODE_META: Record<BlueprintMode, {
  accent: string;
  panel: string;
  icon: typeof DoorOpen;
  label: string;
}> = {
  guest: {
    accent: 'text-sky-200',
    panel: 'border-sky-400/20 bg-sky-500/8',
    icon: DoorOpen,
    label: 'Escape route',
  },
  hotel: {
    accent: 'text-violet-200',
    panel: 'border-violet-400/20 bg-violet-500/8',
    icon: Building2,
    label: 'Full floor visibility',
  },
  responder: {
    accent: 'text-orange-200',
    panel: 'border-orange-400/20 bg-orange-500/8',
    icon: RadioTower,
    label: 'Target room path',
  },
};

export default function HotelBlueprint({
  mode,
  floor,
  currentRoom,
  alert,
  alerts,
  guestDirectory = [],
  hotelProfile,
  title,
  subtitle,
  compact = false,
  className,
}: HotelBlueprintProps) {
  const blueprint = buildFloorBlueprint(floor);
  const floorAlerts = (alerts || (alert ? [alert] : [])).filter((item) => (item.currentFloor || item.floor) === floor);
  const affectedRooms = new Set(floorAlerts.map((item) => item.room));
  const resolvedRooms = new Set(floorAlerts.filter((item) => item.status === 'resolved').map((item) => item.room));
  const occupiedGuests = guestDirectory.filter((guest) => (guest.currentFloor || guest.floor) === floor);
  const occupiedRooms = new Map<string, number>();
  const focusRoom = alert?.room || currentRoom;
  const focusAlert = alert || floorAlerts[0] || null;
  const escapePath = buildEscapePath(blueprint, currentRoom || focusRoom);
  const responderPath = buildResponderFloorPath(blueprint, focusRoom, focusAlert?.type === 'fire');
  const progressValue = focusAlert
    ? focusAlert.status === 'resolved'
      ? 100
      : focusAlert.status === 'on_scene'
        ? 100
        : Math.max(18, Math.round((focusAlert.navigationProgress || 18) * 0.52))
    : 0;
  const responderProgressPath = trimPath(responderPath, progressValue);
  const meta = MODE_META[mode];
  const MetaIcon = meta.icon;

  occupiedGuests.forEach((guest) => {
    occupiedRooms.set(guest.room, (occupiedRooms.get(guest.room) || 0) + 1);
  });

  return (
    <section className={cn('rounded-[24px] border border-slate-800 bg-slate-950/80 p-4 shadow-[0_20px_60px_rgba(0,0,0,0.28)]', className)}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">Hotel blueprint + floor plan</div>
          <h3 className="mt-2 text-lg font-bold text-white">{title || `${hotelProfile.name} - Floor ${floor}`}</h3>
          <p className="mt-1 text-sm leading-relaxed text-slate-400">
            {subtitle || getDefaultSubtitle(mode, hotelProfile, focusRoom)}
          </p>
        </div>
        <div className={cn('rounded-2xl border px-3 py-2 text-right', meta.panel)}>
          <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">{meta.label}</div>
          <div className={cn('mt-1 font-mono text-xl font-bold', meta.accent)}>F{floor}</div>
        </div>
      </div>

      <div className={cn('crisislink-blueprint-grid relative overflow-hidden rounded-[22px] border border-slate-800 bg-[#09101d]', compact ? 'h-[340px]' : 'h-[430px]')}>
        <svg viewBox="0 0 1000 640" className="h-full w-full">
          <defs>
            <linearGradient id="corridorGlow" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#123056" />
              <stop offset="50%" stopColor="#1d4f7a" />
              <stop offset="100%" stopColor="#123056" />
            </linearGradient>
            <linearGradient id="buildingFill" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0d1728" />
              <stop offset="100%" stopColor="#0a1220" />
            </linearGradient>
          </defs>

          <rect x="124" y="94" width="640" height="414" rx="24" fill="url(#buildingFill)" stroke="rgba(56,189,248,0.28)" strokeWidth="2" />
          <rect x="764" y="118" width="136" height="372" rx="24" fill="url(#buildingFill)" stroke="rgba(56,189,248,0.28)" strokeWidth="2" />
          <rect x="450" y="494" width="108" height="70" rx="20" fill="rgba(8,11,18,0.92)" stroke="rgba(148,163,184,0.24)" strokeWidth="1.5" />

          {blueprint.corridorPaths.map((path, index) => (
            <polyline
              key={`corridor-${index}`}
              points={toPointString(path)}
              fill="none"
              stroke="url(#corridorGlow)"
              strokeWidth={26}
              strokeLinecap="round"
              opacity={0.9}
            />
          ))}

          {blueprint.stairwells.map((stairwell) => (
            <g key={stairwell.id}>
              <rect
                x={stairwell.x}
                y={stairwell.y}
                width={stairwell.width}
                height={stairwell.height}
                rx="16"
                fill="rgba(15,23,42,0.92)"
                stroke={stairwell.id === 'B' ? 'rgba(34,197,94,0.58)' : 'rgba(59,130,246,0.48)'}
                strokeWidth="2"
              />
              <text x={stairwell.x + (stairwell.width / 2)} y={stairwell.y + 52} textAnchor="middle" fill="#dbeafe" fontSize="13" fontWeight="700">
                {stairwell.label}
              </text>
              <text x={stairwell.x + (stairwell.width / 2)} y={stairwell.y + 74} textAnchor="middle" fill="#94a3b8" fontSize="11">
                Exit core
              </text>
            </g>
          ))}

          <g>
            <rect
              x={blueprint.liftCore.x}
              y={blueprint.liftCore.y}
              width={blueprint.liftCore.width}
              height={blueprint.liftCore.height}
              rx="18"
              fill="rgba(15,23,42,0.95)"
              stroke="rgba(148,163,184,0.3)"
              strokeWidth="2"
            />
            <text x={blueprint.liftCore.x + (blueprint.liftCore.width / 2)} y={blueprint.liftCore.y + 46} textAnchor="middle" fill="#e2e8f0" fontSize="13" fontWeight="700">
              {blueprint.liftCore.label}
            </text>
            <text x={blueprint.liftCore.x + (blueprint.liftCore.width / 2)} y={blueprint.liftCore.y + 68} textAnchor="middle" fill="#94a3b8" fontSize="11">
              Vertical core
            </text>
          </g>

          {escapePath.length > 1 && (mode === 'guest' || mode === 'hotel') && (
            <>
              <polyline
                points={toPointString(escapePath)}
                fill="none"
                stroke="rgba(34,211,238,0.2)"
                strokeWidth={14}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <polyline
                points={toPointString(escapePath)}
                fill="none"
                stroke="#22d3ee"
                strokeWidth={5}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="crisislink-blueprint-dash"
              />
            </>
          )}

          {responderPath.length > 1 && (mode === 'hotel' || mode === 'responder') && (
            <>
              <polyline
                points={toPointString(responderPath)}
                fill="none"
                stroke="rgba(249,115,22,0.18)"
                strokeWidth={14}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <polyline
                points={toPointString(responderPath)}
                fill="none"
                stroke="rgba(251,146,60,0.75)"
                strokeWidth={4}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="10 10"
              />
              {responderProgressPath.length > 1 && (
                <polyline
                  points={toPointString(responderProgressPath)}
                  fill="none"
                  stroke="#fb923c"
                  strokeWidth={6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="crisislink-blueprint-flow"
                />
              )}
            </>
          )}

          {blueprint.rooms.map((room) => {
            const isFocused = focusRoom === room.room;
            const isAffected = affectedRooms.has(room.room);
            const isResolved = resolvedRooms.has(room.room);
            const occupancy = occupiedRooms.get(room.room) || 0;
            const roomFill = isAffected
              ? 'rgba(239,68,68,0.22)'
              : isResolved
                ? 'rgba(16,185,129,0.18)'
                : isFocused
                  ? mode === 'guest'
                    ? 'rgba(14,165,233,0.16)'
                    : mode === 'hotel'
                      ? 'rgba(139,92,246,0.18)'
                      : 'rgba(249,115,22,0.18)'
                  : 'rgba(15,23,42,0.94)';
            const roomStroke = isAffected
              ? 'rgba(248,113,113,0.8)'
              : isResolved
                ? 'rgba(52,211,153,0.7)'
                : isFocused
                  ? mode === 'guest'
                    ? 'rgba(56,189,248,0.8)'
                    : mode === 'hotel'
                      ? 'rgba(167,139,250,0.75)'
                      : 'rgba(251,146,60,0.82)'
                  : 'rgba(71,85,105,0.62)';

            return (
              <g key={room.room}>
                <rect
                  x={room.x}
                  y={room.y}
                  width={room.width}
                  height={room.height}
                  rx="16"
                  fill={roomFill}
                  stroke={roomStroke}
                  strokeWidth={isFocused || isAffected ? 2.5 : 1.5}
                />
                <text x={room.x + 12} y={room.y + 28} fill="#e2e8f0" fontSize="13" fontWeight="700">
                  {room.room}
                </text>
                <text x={room.x + 12} y={room.y + 48} fill="#64748b" fontSize="11">
                  {room.wing === 'north' ? 'North wing' : room.wing === 'south' ? 'South wing' : 'East wing'}
                </text>
                {occupancy > 0 && (
                  <g>
                    <circle cx={room.x + room.width - 18} cy={room.y + 18} r="9" fill="rgba(148,163,184,0.16)" stroke="rgba(226,232,240,0.36)" />
                    <text x={room.x + room.width - 18} y={room.y + 22} textAnchor="middle" fill="#f8fafc" fontSize="10" fontWeight="700">
                      {occupancy}
                    </text>
                  </g>
                )}
                {isAffected && (
                  <circle
                    cx={room.x + room.width - 18}
                    cy={room.y + room.height - 18}
                    r="8"
                    fill="#fb7185"
                    className="crisislink-blueprint-pulse"
                  />
                )}
              </g>
            );
          })}

          {focusRoom && renderFocusMarker(blueprint.rooms.find((room) => room.room === focusRoom)?.x, blueprint.rooms.find((room) => room.room === focusRoom)?.y, blueprint.rooms.find((room) => room.room === focusRoom)?.width, blueprint.rooms.find((room) => room.room === focusRoom)?.height, mode)}

          <g>
            <circle cx={blueprint.assemblyPoint.x} cy={blueprint.assemblyPoint.y} r="18" fill="rgba(16,185,129,0.16)" stroke="rgba(16,185,129,0.8)" strokeWidth="2" />
            <text x={blueprint.assemblyPoint.x + 28} y={blueprint.assemblyPoint.y + 4} fill="#a7f3d0" fontSize="12" fontWeight="700">
              Assembly
            </text>
          </g>

          {focusAlert && (mode === 'hotel' || mode === 'responder') && responderProgressPath.length > 0 && (
            <g>
              <circle
                cx={responderProgressPath[responderProgressPath.length - 1].x}
                cy={responderProgressPath[responderProgressPath.length - 1].y}
                r="12"
                fill="rgba(249,115,22,0.2)"
                stroke="#fb923c"
                strokeWidth="2.5"
              />
              <circle
                cx={responderProgressPath[responderProgressPath.length - 1].x}
                cy={responderProgressPath[responderProgressPath.length - 1].y}
                r="4"
                fill="#fff7ed"
              />
            </g>
          )}
        </svg>

        <div className="pointer-events-none absolute left-3 top-3 rounded-full border border-slate-700 bg-slate-950/78 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
          Blueprint view
        </div>
      </div>

      <div className={cn('mt-4 grid gap-3', compact ? 'sm:grid-cols-2' : 'lg:grid-cols-4')}>
        <InfoChip
          icon={MetaIcon}
          label={mode === 'guest' ? 'Escape route' : mode === 'hotel' ? 'Visible floor' : 'Target room'}
          value={mode === 'guest' ? hotelProfile.exitRoute : mode === 'hotel' ? `${occupiedGuests.length} guests visible on this floor` : `Room ${focusRoom || '--'} on Floor ${floor}`}
        />
        <InfoChip
          icon={AlertTriangle}
          label="Affected room"
          value={focusRoom ? `Room ${focusRoom}${focusAlert?.status ? ` · ${focusAlert.status.replace('_', ' ')}` : ''}` : 'No active room selected'}
        />
        <InfoChip
          icon={Users}
          label="Assembly point"
          value={focusAlert?.assemblyPoint || hotelProfile.assemblyPoint}
        />
        <InfoChip
          icon={Navigation}
          label={mode === 'responder' ? 'Approach path' : mode === 'hotel' ? 'Responder access' : 'Nearest safe stair'}
          value={mode === 'responder'
            ? `${focusAlert?.type === 'fire' ? 'Stair' : 'Lift'} core path to Room ${focusRoom || '--'}`
            : mode === 'hotel'
              ? `${Math.max(floorAlerts.filter((item) => item.status !== 'resolved').length, 0)} live incident route${floorAlerts.filter((item) => item.status !== 'resolved').length === 1 ? '' : 's'} on this floor`
              : 'Use the marked stair core and move to the assembly point'}
        />
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <Legend label="Focused room" tone="bg-slate-200" />
        <Legend label="Affected room" tone="bg-red-400" />
        {(mode === 'guest' || mode === 'hotel') && <Legend label="Escape route" tone="bg-cyan-400" />}
        {(mode === 'hotel' || mode === 'responder') && <Legend label="Responder path" tone="bg-orange-400" />}
        <Legend label="Assembly" tone="bg-emerald-400" />
      </div>
    </section>
  );
}

function getDefaultSubtitle(mode: BlueprintMode, hotelProfile: HotelProfile, focusRoom?: string) {
  if (mode === 'guest') {
    return `Your floor blueprint stays visible so you can move from Room ${focusRoom || '--'} to the nearest safe stair without guessing.`;
  }

  if (mode === 'responder') {
    return `Scoped floor access shows the core route, affected room, and final approach path for ${hotelProfile.name}.`;
  }

  return 'Hotel command can watch affected rooms, guest occupancy, exits, and responder approach on one shared floor plan.';
}

function InfoChip({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof DoorOpen;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-[18px] border border-slate-800 bg-slate-900/75 p-3">
      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
        <Icon className="h-4 w-4" />
        {label}
      </div>
      <p className="mt-2 text-sm leading-relaxed text-slate-200">{value}</p>
    </div>
  );
}

function Legend({ label, tone }: { label: string; tone: string }) {
  return (
    <div className="flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900/70 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
      <span className={cn('h-2.5 w-2.5 rounded-full', tone)} />
      {label}
    </div>
  );
}

function renderFocusMarker(x?: number, y?: number, width?: number, height?: number, mode?: BlueprintMode) {
  if (x === undefined || y === undefined || width === undefined || height === undefined || !mode) {
    return null;
  }

  const tone = mode === 'guest' ? '#38bdf8' : mode === 'hotel' ? '#a78bfa' : '#fb923c';
  return (
    <rect
      x={x - 5}
      y={y - 5}
      width={width + 10}
      height={height + 10}
      rx="20"
      fill="none"
      stroke={tone}
      strokeWidth="2"
      strokeDasharray="9 9"
    />
  );
}

function toPointString(points: BlueprintPoint[]) {
  return points.map((point) => `${point.x},${point.y}`).join(' ');
}

function trimPath(points: BlueprintPoint[], progress: number) {
  if (points.length <= 1) {
    return points;
  }

  const safeProgress = Math.max(0, Math.min(100, progress));
  if (safeProgress === 0) {
    return [points[0]];
  }

  let totalLength = 0;
  const segmentLengths: number[] = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    const segment = distance(points[index], points[index + 1]);
    segmentLengths.push(segment);
    totalLength += segment;
  }

  const targetLength = (totalLength * safeProgress) / 100;
  let consumed = 0;
  const trimmed = [points[0]];

  for (let index = 0; index < segmentLengths.length; index += 1) {
    const segmentLength = segmentLengths[index];
    const start = points[index];
    const end = points[index + 1];

    if (consumed + segmentLength <= targetLength) {
      trimmed.push(end);
      consumed += segmentLength;
      continue;
    }

    const remaining = targetLength - consumed;
    const ratio = segmentLength === 0 ? 0 : remaining / segmentLength;
    trimmed.push({
      x: start.x + ((end.x - start.x) * ratio),
      y: start.y + ((end.y - start.y) * ratio),
    });
    break;
  }

  return trimmed;
}

function distance(left: BlueprintPoint, right: BlueprintPoint) {
  return Math.hypot(right.x - left.x, right.y - left.y);
}
