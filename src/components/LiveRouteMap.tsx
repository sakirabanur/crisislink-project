import { useEffect, useMemo, useRef, useState } from 'react';
import { Radio, ShieldCheck } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { HOTEL_COORDS, RESPONDER_START } from '../demoData';
import { Alert } from '../types';
import { cn } from '../lib/utils';

interface LiveRouteMapProps {
  alert?: Alert | null;
  title?: string;
  compact?: boolean;
  className?: string;
}

type RoutePoint = [number, number];

const DARK_TILE_URL = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
const MAP_ATTRIBUTION = 'Map tiles © OpenStreetMap contributors, © CARTO';

const hotelIcon = L.divIcon({
  className: 'crisislink-map-icon',
  html: `
    <div style="position:relative;width:32px;height:32px;">
      <div style="
        position:absolute;
        inset:3px;
        border-radius:9999px;
        background:rgba(249,115,22,0.14);
        animation:crisislinkPulse 2.1s ease-out infinite;
      "></div>
      <div style="
        position:absolute;
        left:7px;
        top:7px;
        width:18px;
        height:18px;
        border-radius:9999px;
        background:#f97316;
        border:2px solid white;
        box-shadow:0 8px 20px rgba(249,115,22,0.35);
      "></div>
    </div>
  `,
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

const responderActiveIcon = L.divIcon({
  className: 'crisislink-map-icon',
  html: `
    <div style="position:relative;width:34px;height:34px;">
      <div style="
        position:absolute;
        inset:3px;
        border-radius:9999px;
        background:rgba(56,189,248,0.14);
        animation:crisislinkPulse 1.9s ease-out infinite;
      "></div>
      <div style="
        position:absolute;
        left:7px;
        top:9px;
        width:20px;
        height:14px;
        border-radius:7px;
        border:2px solid rgba(255,255,255,0.92);
        background:linear-gradient(135deg,#60a5fa,#1d4ed8);
        transform:rotate(-16deg);
        box-shadow:0 8px 18px rgba(34,211,238,0.32);
      ">
        <div style="
          position:absolute;
          left:6px;
          top:1px;
          width:8px;
          height:8px;
          border-radius:9999px;
          background:#ef4444;
          color:white;
          font:700 6px/8px 'DM Sans',sans-serif;
          text-align:center;
        ">+</div>
        <div style="
          position:absolute;
          left:2px;
          top:-3px;
          width:5px;
          height:3px;
          border-radius:9999px;
          background:#38bdf8;
        "></div>
        <div style="
          position:absolute;
          left:8px;
          top:-3px;
          width:5px;
          height:3px;
          border-radius:9999px;
          background:#ef4444;
        "></div>
      </div>
    </div>
  `,
  iconSize: [34, 34],
  iconAnchor: [17, 17],
});

const responderQueuedIcon = L.divIcon({
  className: 'crisislink-map-icon',
  html: `
    <div style="
      width:16px;
      height:16px;
      border-radius:9999px;
      background:#334155;
      border:2px solid rgba(255,255,255,0.8);
      box-shadow:0 6px 16px rgba(15,23,42,0.38);
    "></div>
  `,
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

export default function LiveRouteMap({
  alert,
  title = 'Live responder navigation',
  compact = false,
  className,
}: LiveRouteMapProps) {
  const mapRootRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const hotelMarkerRef = useRef<L.Marker | null>(null);
  const responderMarkerRef = useRef<L.Marker | null>(null);
  const fullRouteRef = useRef<L.Polyline | null>(null);
  const progressRouteRef = useRef<L.Polyline | null>(null);
  const glowRouteRef = useRef<L.Polyline | null>(null);
  const [routePoints, setRoutePoints] = useState<RoutePoint[]>(() => buildFallbackRoute(RESPONDER_START, HOTEL_COORDS));

  const hasResponder = Boolean(alert?.responderLocation);
  const progress = alert?.navigationProgress ?? (hasResponder ? 58 : 8);
  const clampedProgress = Math.min(Math.max(progress, 6), 100);
  const eta = alert?.responderEtaMinutes ?? (hasResponder ? Math.max(1, Math.round(8 - clampedProgress / 16)) : undefined);

  useEffect(() => {
    let cancelled = false;

    async function loadRoute() {
      try {
        const response = await fetch(
          `https://router.project-osrm.org/route/v1/driving/${RESPONDER_START.lng},${RESPONDER_START.lat};${HOTEL_COORDS.lng},${HOTEL_COORDS.lat}?overview=full&geometries=geojson`,
        );
        if (!response.ok) {
          throw new Error('route_fetch_failed');
        }

        const payload = await response.json();
        const geometry = payload?.routes?.[0]?.geometry?.coordinates;
        if (!Array.isArray(geometry) || geometry.length < 2) {
          throw new Error('route_geometry_missing');
        }

        const parsed = geometry.map(([lng, lat]: [number, number]) => [lat, lng] as RoutePoint);
        if (!cancelled) {
          setRoutePoints(parsed);
        }
      } catch {
        if (!cancelled) {
          setRoutePoints(buildFallbackRoute(RESPONDER_START, HOTEL_COORDS));
        }
      }
    }

    void loadRoute();

    return () => {
      cancelled = true;
    };
  }, []);

  const fullRoute = useMemo(
    () => routePoints.map(([lat, lng]) => L.latLng(lat, lng)),
    [routePoints],
  );

  const markerIndex = useMemo(() => {
    if (fullRoute.length <= 1) {
      return 0;
    }
    return Math.max(0, Math.min(fullRoute.length - 1, Math.round((fullRoute.length - 1) * (clampedProgress / 100))));
  }, [clampedProgress, fullRoute.length]);

  const responderRoute = useMemo(
    () => fullRoute.slice(0, hasResponder ? markerIndex + 1 : 1),
    [fullRoute, hasResponder, markerIndex],
  );

  const markerPoint = responderRoute[responderRoute.length - 1] || fullRoute[0] || L.latLng(RESPONDER_START.lat, RESPONDER_START.lng);

  useEffect(() => {
    if (!mapRootRef.current || mapRef.current || fullRoute.length === 0) {
      return;
    }

    const map = L.map(mapRootRef.current, {
      zoomControl: false,
      scrollWheelZoom: false,
      attributionControl: false,
    });

    L.tileLayer(DARK_TILE_URL, {
      subdomains: ['a', 'b', 'c', 'd'],
      maxZoom: 20,
    }).addTo(map);

    hotelMarkerRef.current = L.marker(fullRoute[fullRoute.length - 1], { icon: hotelIcon }).addTo(map);
    responderMarkerRef.current = L.marker(markerPoint, {
      icon: hasResponder ? responderActiveIcon : responderQueuedIcon,
      opacity: hasResponder ? 1 : 0.78,
    }).addTo(map);

    hotelMarkerRef.current.bindTooltip(alert?.hotelName || 'Hotel', {
      direction: 'top',
      offset: [0, -18],
    });
    responderMarkerRef.current.bindTooltip(alert?.responderName || 'Responder', {
      direction: 'top',
      offset: [0, -18],
    });

    fullRouteRef.current = L.polyline(fullRoute, {
      color: '#1e293b',
      opacity: 0.82,
      weight: 5,
      lineCap: 'round',
    }).addTo(map);

    glowRouteRef.current = L.polyline(responderRoute, {
      color: '#38bdf8',
      opacity: 0.18,
      weight: 8,
      lineCap: 'round',
    }).addTo(map);

    progressRouteRef.current = L.polyline(responderRoute, {
      color: '#38bdf8',
      opacity: 0.92,
      weight: 4,
      lineCap: 'round',
    }).addTo(map);

    map.fitBounds(L.latLngBounds(fullRoute), {
      padding: [36, 36],
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      hotelMarkerRef.current = null;
      responderMarkerRef.current = null;
      fullRouteRef.current = null;
      progressRouteRef.current = null;
      glowRouteRef.current = null;
    };
  }, [alert?.hotelName, alert?.responderName, fullRoute, hasResponder, markerPoint, responderRoute]);

  useEffect(() => {
    if (!mapRef.current || !hotelMarkerRef.current || !responderMarkerRef.current || !fullRouteRef.current || !progressRouteRef.current || !glowRouteRef.current || fullRoute.length === 0) {
      return;
    }

    hotelMarkerRef.current.setLatLng(fullRoute[fullRoute.length - 1]);
    hotelMarkerRef.current.setTooltipContent(alert?.hotelName || 'Hotel');
    responderMarkerRef.current.setLatLng(markerPoint);
    responderMarkerRef.current.setIcon(hasResponder ? responderActiveIcon : responderQueuedIcon);
    responderMarkerRef.current.setOpacity(hasResponder ? 1 : 0.78);
    responderMarkerRef.current.setTooltipContent(alert?.responderName || 'Responder');
    fullRouteRef.current.setLatLngs(fullRoute);
    glowRouteRef.current.setLatLngs(responderRoute);
    progressRouteRef.current.setLatLngs(responderRoute);

    mapRef.current.fitBounds(L.latLngBounds(fullRoute), {
      padding: [36, 36],
      animate: true,
      duration: 0.7,
    });
  }, [alert?.hotelName, alert?.responderName, fullRoute, hasResponder, markerPoint, responderRoute]);

  return (
    <div className={cn('relative overflow-hidden rounded-[24px] border border-cyan-500/25 bg-slate-950 shadow-inner', compact ? 'h-60' : 'min-h-[360px]', className)}>
      <div ref={mapRootRef} className="absolute inset-0" />
      <div className={cn(
        'absolute inset-0',
        compact
          ? 'bg-[linear-gradient(180deg,rgba(8,11,18,0.12)_0%,rgba(8,11,18,0.02)_34%,rgba(8,11,18,0.24)_100%)]'
          : 'bg-[linear-gradient(180deg,rgba(8,11,18,0.18)_0%,rgba(8,11,18,0.04)_32%,rgba(8,11,18,0.38)_100%)]',
      )} />

      <div className={cn(
        'absolute z-[500] flex items-start justify-between gap-2',
        compact ? 'left-3 right-3 top-3' : 'left-4 right-4 top-4 gap-3',
      )}>
        <div className={cn(
          'rounded-[20px] border border-cyan-400/18 bg-slate-950/64 backdrop-blur',
          compact ? 'max-w-[72%] px-3 py-2' : 'max-w-[70%] px-4 py-3',
        )}>
          <div className={cn(
            'flex items-center gap-2 font-bold text-cyan-100',
            compact ? 'text-[11px]' : 'text-sm',
          )}>
            <Radio className="h-4 w-4 text-cyan-300" />
            <span className={cn(compact && 'truncate')}>{title}</span>
          </div>
          {!compact && (
            <p className="mt-1 text-[11px] font-medium text-slate-400">
              {hasResponder
                ? `${alert?.responderName || 'Responder'} is moving toward ${alert?.hotelName || 'the hotel'}`
                : 'Waiting for responder acceptance'}
            </p>
          )}
        </div>

        <div className={cn(
          'rounded-[18px] border border-cyan-400/20 bg-slate-950/64 text-right backdrop-blur',
          compact ? 'px-3 py-2' : 'px-3 py-2',
        )}>
          <div className={cn('font-mono font-bold text-cyan-300', compact ? 'text-lg' : 'text-xl')}>{hasResponder && eta !== undefined ? `${eta}m` : '--'}</div>
          <div className="text-[9px] font-bold uppercase tracking-widest text-slate-500">ETA</div>
        </div>
      </div>

      {compact ? (
        <div className="absolute bottom-3 left-3 z-[500] flex gap-2">
          <MapStat compact label="Route" value={hasResponder ? `${Math.round(clampedProgress)}%` : 'Queued'} />
          <MapStat compact label="Status" value={alert ? alert.status.replace('_', ' ') : 'Waiting'} />
        </div>
      ) : (
        <div className="absolute bottom-4 left-4 right-4 z-[500] grid gap-2 sm:grid-cols-4">
          <MapStat label="Route" value={hasResponder ? `${Math.round(clampedProgress)}%` : 'Queued'} />
          <MapStat label="Floor" value={alert ? `${alert.currentFloor || alert.floor}` : '--'} />
          <MapStat label="Status" value={alert ? alert.status.replace('_', ' ') : 'Waiting'} />
          <MapStat label="GPS" value={`${markerPoint.lat.toFixed(3)}, ${markerPoint.lng.toFixed(3)}`} />
        </div>
      )}

      {alert?.accessRevoked && !compact && (
        <div className="absolute bottom-28 right-4 z-[500] rounded-[18px] border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-200 backdrop-blur">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4" />
            Access revoked after closure
          </div>
        </div>
      )}

      <div className={cn(
        'pointer-events-none absolute z-[500] text-[10px] font-medium text-slate-500',
        compact ? 'bottom-3 right-3' : 'bottom-2 left-4 rounded-full border border-slate-700 bg-slate-950/62 px-3 py-1 backdrop-blur',
      )}>
        {MAP_ATTRIBUTION}
      </div>
    </div>
  );
}

function MapStat({ label, value, compact = false }: { label: string; value: string; compact?: boolean }) {
  return (
    <div className={cn(
      'border border-slate-700/60 bg-slate-950/64 backdrop-blur',
      compact ? 'rounded-[14px] px-3 py-2' : 'rounded-[18px] p-3',
    )}>
      <div className="text-[9px] font-bold uppercase tracking-widest text-slate-500">{label}</div>
      <div className={cn('truncate font-mono font-bold text-slate-100', compact ? 'mt-0.5 text-[11px]' : 'mt-1 text-xs')}>{value}</div>
    </div>
  );
}

function buildFallbackRoute(start: { lat: number; lng: number }, end: { lat: number; lng: number }): RoutePoint[] {
  const midOne: RoutePoint = [
    start.lat - ((start.lat - end.lat) * 0.28),
    start.lng + ((end.lng - start.lng) * 0.22),
  ];
  const midTwo: RoutePoint = [
    start.lat - ((start.lat - end.lat) * 0.58),
    start.lng + ((end.lng - start.lng) * 0.62),
  ];

  return [
    [start.lat, start.lng],
    midOne,
    midTwo,
    [end.lat, end.lng],
  ];
}
