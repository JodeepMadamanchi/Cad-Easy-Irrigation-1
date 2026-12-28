import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { FieldGeometry, IrrigationPlan, LatLng, Point2D } from '../types/irrigation';
import { localMetersToLatLng } from '../utils/geometry';

export type MapClickMode = 'corner' | 'borewell' | 'mainhead' | 'obstacle' | 'none';

interface LeafletFieldMapProps {
  cornersLatLng: LatLng[];
  borewellLatLng: LatLng | null;
  mainheadLatLng: LatLng | null;
  obstacles: Array<{ id: string; label: string; latLng: LatLng; radiusM: number }>;
  field?: FieldGeometry | null;
  plan?: IrrigationPlan | null;
  clickMode: MapClickMode;
  onMapClick?: (latLng: LatLng) => void;
  showMainline?: boolean;
  showSubmain?: boolean;
  showLaterals?: boolean;
  showEmitters?: boolean;
  showZones?: boolean;
  showLengths?: boolean;
  showObstacles?: boolean;
  selectedZone?: number | null;
  fitSignal?: number;
  jumpTarget?: LatLng | null;
  className?: string;
}

function makeDivBadge(text: string, bg: string, shape: 'circle' | 'square' = 'circle') {
  const radius = shape === 'circle' ? '9999px' : '8px';
  return L.divIcon({
    className: 'jalrekha-marker-label',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:${radius};background:${bg};color:#fff;font-weight:700;font-size:13px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);">${text}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

function toLatLngTuple(pt: Point2D, origin: LatLng): [number, number] {
  const ll = localMetersToLatLng(pt, origin);
  return [ll.lat, ll.lng];
}

export function LeafletFieldMap({
  cornersLatLng,
  borewellLatLng,
  mainheadLatLng,
  obstacles,
  field = null,
  plan = null,
  clickMode,
  onMapClick,
  showMainline = true,
  showSubmain = true,
  showLaterals = true,
  showEmitters = true,
  showZones = true,
  showLengths = true,
  showObstacles = true,
  selectedZone = null,
  fitSignal = 0,
  jumpTarget = null,
  className = 'h-[480px] w-full rounded-xl',
}: LeafletFieldMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onMapClickRef = useRef(onMapClick);
  const clickModeRef = useRef(clickMode);
  const lastFittedCountRef = useRef(0);

  useEffect(() => {
    onMapClickRef.current = onMapClick;
    clickModeRef.current = clickMode;
  }, [onMapClick, clickMode]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    // Neutral global agricultural overview when zero user coordinates exist yet (never pre-fills a fake farm)
    const map = L.map(containerRef.current, {
      center: [17.385, 78.486],
      zoom: 5,
      zoomControl: true,
    });

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 20,
        attribution: 'Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics',
      },
    ).addTo(map);

    const group = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (clickModeRef.current !== 'none' && onMapClickRef.current) {
        onMapClickRef.current({ lat: e.latlng.lat, lng: e.latlng.lng });
      }
    });

    mapRef.current = map;
    layerGroupRef.current = group;

    // Ensure Leaflet sizes correctly inside flex/grid containers
    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !jumpTarget) return;
    map.setView([jumpTarget.lat, jumpTarget.lng], 17, { animate: true });
  }, [jumpTarget]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const container = map.getContainer();
    container.style.cursor = clickMode === 'none' ? 'grab' : 'crosshair';
  }, [clickMode]);

  // Draw all vector layers
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (cornersLatLng.length >= 2) {
      if (cornersLatLng.length >= 3) {
        L.polygon(
          cornersLatLng.map((c) => [c.lat, c.lng] as [number, number]),
          {
            color: '#FFFFFF',
            weight: 3,
            fillColor: '#15803D',
            fillOpacity: plan ? 0.08 : 0.18,
          },
        ).addTo(group);
      } else {
        L.polyline(
          cornersLatLng.map((c) => [c.lat, c.lng] as [number, number]),
          { color: '#FFFFFF', weight: 3, dashArray: '6,6' },
        ).addTo(group);
      }
    }

    // Draw planned irrigation layers using exact WGS84 inverse projection from local meters
    if (plan && field?.originLatLng) {
      const origin = field.originLatLng;

      if (showZones) {
        plan.zones.forEach((z) => {
          const isSelected = selectedZone === z.index;
          const isDimmed = selectedZone !== null && !isSelected;
          L.polygon(
            z.polygon.map((p) => toLatLngTuple(p, origin)),
            {
              color: z.color,
              weight: isSelected ? 3 : 1.5,
              dashArray: '6,4',
              fillColor: z.color,
              fillOpacity: isSelected ? 0.28 : isDimmed ? 0.04 : 0.14,
            },
          ).addTo(group);
        });
      }

      if (showLaterals) {
        plan.zones.forEach((z) => {
          const isDimmed = selectedZone !== null && selectedZone !== z.index;
          z.lateralSegments.forEach((seg) => {
            L.polyline(
              [toLatLngTuple(seg.start, origin), toLatLngTuple(seg.end, origin)],
              {
                color: '#38BDF8',
                weight: 2,
                opacity: isDimmed ? 0.25 : 0.92,
              },
            ).addTo(group);
          });
        });
      }

      if (showEmitters) {
        plan.zones.forEach((z) => {
          const isDimmed = selectedZone !== null && selectedZone !== z.index;
          if (z.emitters.length > 0 && z.emitters[0].radiusM) {
            z.emitters.forEach((em) => {
              const ll = localMetersToLatLng({ x: em.x, y: em.y }, origin);
              L.circle([ll.lat, ll.lng], {
                radius: em.radiusM!,
                color: '#0EA5E9',
                weight: 1,
                opacity: isDimmed ? 0.1 : 0.65,
                fillColor: '#38BDF8',
                fillOpacity: isDimmed ? 0.03 : 0.18,
              }).addTo(group);
            });
          } else {
            const step = z.emitters.length > 500 ? Math.ceil(z.emitters.length / 500) : 1;
            z.emitters.forEach((em, idx) => {
              if (idx % step !== 0) return;
              const ll = localMetersToLatLng({ x: em.x, y: em.y }, origin);
              L.circleMarker([ll.lat, ll.lng], {
                radius: 2.2,
                color: '#A7F3D0',
                weight: 0.5,
                fillColor: '#10B981',
                fillOpacity: isDimmed ? 0.1 : 0.9,
              }).addTo(group);
            });
          }
        });
      }

      if (showSubmain) {
        plan.zones.forEach((z) => {
          const isDimmed = selectedZone !== null && selectedZone !== z.index;
          z.submainSegments.forEach((seg) => {
            L.polyline(
              [toLatLngTuple(seg.start, origin), toLatLngTuple(seg.end, origin)],
              {
                color: '#22C55E',
                weight: 4,
                opacity: isDimmed ? 0.3 : 1,
              },
            ).addTo(group);
          });
        });
      }

      if (showMainline) {
        [...plan.mainlineBorewellToHead, ...plan.mainlineHeadToValves].forEach((seg) => {
          L.polyline(
            [toLatLngTuple(seg.start, origin), toLatLngTuple(seg.end, origin)],
            {
              color: '#3B82F6',
              weight: 5,
              opacity: 1,
            },
          ).addTo(group);
        });
      }

      if (showZones) {
        plan.zones.forEach((z) => {
          const ll = localMetersToLatLng(z.valvePoint, origin);
          L.marker([ll.lat, ll.lng], {
            icon: makeDivBadge(`V${z.index + 1}`, z.color, 'circle'),
          })
            .bindTooltip(`${z.nameEn} · ${Math.round(z.zoneFlowLph).toLocaleString()} LPH`)
            .addTo(group);
        });
      }
    }

    // Corner markers & edge lengths
    cornersLatLng.forEach((c, idx) => {
      L.marker([c.lat, c.lng], {
        icon: makeDivBadge(`C${idx + 1}`, '#0F172A', 'circle'),
      }).addTo(group);
    });

    if (showLengths && field && field.originLatLng) {
      field.edges.forEach((edge) => {
        const ll = localMetersToLatLng(edge.mid, field.originLatLng!);
        L.marker([ll.lat, ll.lng], {
          icon: L.divIcon({
            className: 'jalrekha-edge-tooltip',
            html: `${edge.lengthM.toFixed(1)} m`,
            iconSize: [0, 0],
            iconAnchor: [24, 10],
          }),
          interactive: false,
        }).addTo(group);
      });
    }

    // Obstacles
    if (showObstacles) {
      obstacles.forEach((obs) => {
        L.circle([obs.latLng.lat, obs.latLng.lng], {
          radius: obs.radiusM,
          color: '#EF4444',
          weight: 2,
          dashArray: '5,5',
          fillColor: '#FCA5A5',
          fillOpacity: 0.35,
        })
          .bindTooltip(obs.label)
          .addTo(group);
      });
    }

    if (borewellLatLng) {
      L.marker([borewellLatLng.lat, borewellLatLng.lng], {
        icon: makeDivBadge('B', '#1D4ED8', 'circle'),
      })
        .bindTooltip('Borewell / Pump')
        .addTo(group);
    }

    if (mainheadLatLng) {
      L.marker([mainheadLatLng.lat, mainheadLatLng.lng], {
        icon: makeDivBadge('F', '#0F766E', 'square'),
      })
        .bindTooltip('Main Filter & Pump Unit')
        .addTo(group);
    }

    if (cornersLatLng.length >= 3 && lastFittedCountRef.current < 3) {
      const bounds = L.latLngBounds(cornersLatLng.map((c) => [c.lat, c.lng] as [number, number]));
      map.fitBounds(bounds, { padding: [44, 44], maxZoom: 19 });
    }
    lastFittedCountRef.current = cornersLatLng.length;
  }, [
    cornersLatLng,
    borewellLatLng,
    mainheadLatLng,
    obstacles,
    field,
    plan,
    showMainline,
    showSubmain,
    showLaterals,
    showEmitters,
    showZones,
    showLengths,
    showObstacles,
    selectedZone,
  ]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || cornersLatLng.length === 0) return;
    const pts: [number, number][] = cornersLatLng.map((c) => [c.lat, c.lng]);
    if (borewellLatLng) pts.push([borewellLatLng.lat, borewellLatLng.lng]);
    if (mainheadLatLng) pts.push([mainheadLatLng.lat, mainheadLatLng.lng]);
    const bounds = L.latLngBounds(pts);
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 19 });
  }, [fitSignal]);

  return (
    <div
      ref={containerRef}
      className={`overflow-hidden border border-[#CBD5D0] bg-[#E8ECEA] ${className}`}
    />
  );
}
