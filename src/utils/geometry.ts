import type {
  BOQItem,
  EdgeInfo,
  EmitterNode,
  FeatureDot,
  FieldGeometry,
  FieldObstacle,
  HydraulicAlert,
  InterviewAnswers,
  IrrigationPlan,
  LatLng,
  Point2D,
  ProvenanceKind,
  Segment2D,
  SystemSpecs,
  ZoneResult,
} from '../types/irrigation';

// WGS84 ellipsoid constants
const WGS84_A = 6378137.0;
const WGS84_F = 1 / 298.257223563;
const WGS84_E2 = 2 * WGS84_F - WGS84_F * WGS84_F;

const SQM_PER_ACRE = 4046.8564224;
const SQM_PER_GUNTA = SQM_PER_ACRE / 40; // 101.17141056 m² (1 Acre = 40 Guntas)
const SQM_PER_HECTARE = 10000;
const METERS_PER_FOOT = 0.3048;

const ZONE_COLORS = [
  '#15803D',
  '#0369A1',
  '#B45309',
  '#6D28D9',
  '#0F766E',
  '#BE123C',
  '#4D7C0F',
  '#1D4ED8',
];

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

/**
 * Exact local tangent plane projection on WGS84 ellipsoid using meridional (M)
 * and prime vertical (N) radii of curvature at the anchor latitude.
 */
export function latLngToLocalMeters(point: LatLng, origin: LatLng): Point2D {
  const phi0 = degToRad(origin.lat);
  const sinPhi = Math.sin(phi0);
  const denom = Math.sqrt(1 - WGS84_E2 * sinPhi * sinPhi);
  const N = WGS84_A / denom;
  const M = (WGS84_A * (1 - WGS84_E2)) / Math.pow(1 - WGS84_E2 * sinPhi * sinPhi, 1.5);

  const dLat = degToRad(point.lat - origin.lat);
  const dLng = degToRad(point.lng - origin.lng);

  return {
    x: dLng * N * Math.cos(phi0),
    y: dLat * M,
  };
}

export function localMetersToLatLng(point: Point2D, origin: LatLng): LatLng {
  const phi0 = degToRad(origin.lat);
  const sinPhi = Math.sin(phi0);
  const denom = Math.sqrt(1 - WGS84_E2 * sinPhi * sinPhi);
  const N = WGS84_A / denom;
  const M = (WGS84_A * (1 - WGS84_E2)) / Math.pow(1 - WGS84_E2 * sinPhi * sinPhi, 1.5);

  return {
    lat: origin.lat + radToDeg(point.y / M),
    lng: origin.lng + radToDeg(point.x / (N * Math.cos(phi0))),
  };
}

export function parseLatLngPair(line: string): LatLng | null {
  const cleaned = line.trim().replace(/[°]/g, '');
  if (!cleaned) return null;
  const parts = cleaned.split(/[\s,;\t]+/).filter(Boolean);
  if (parts.length < 2) return null;
  const lat = Number(parts[0]);
  const lng = Number(parts[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

export function parseLatLngList(text: string): { points: LatLng[]; invalidLines: { lineNo: number; text: string }[] } {
  const lines = text.split(/\r?\n/);
  const points: LatLng[] = [];
  const invalidLines: { lineNo: number; text: string }[] = [];

  lines.forEach((raw, idx) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const parsed = parseLatLngPair(trimmed);
    if (!parsed) {
      invalidLines.push({ lineNo: idx + 1, text: trimmed });
    } else {
      points.push(parsed);
    }
  });

  return { points, invalidLines };
}

export function dist2D(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function signedPolygonArea(pts: Point2D[]): number {
  if (pts.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    sum += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
  }
  return sum * 0.5;
}

export function polygonArea(pts: Point2D[]): number {
  return Math.abs(signedPolygonArea(pts));
}

export function polygonCentroid(pts: Point2D[]): Point2D {
  if (pts.length === 0) return { x: 0, y: 0 };
  const area = signedPolygonArea(pts);
  if (Math.abs(area) < 1e-9) {
    const avgX = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    const avgY = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    return { x: avgX, y: avgY };
  }
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    const cross = pts[i].x * pts[j].y - pts[j].x * pts[i].y;
    cx += (pts[i].x + pts[j].x) * cross;
    cy += (pts[i].y + pts[j].y) * cross;
  }
  return {
    x: cx / (6 * area),
    y: cy / (6 * area),
  };
}

export function polygonBounds(pts: Point2D[]) {
  if (pts.length === 0) {
    return { minX: 0, maxX: 0, minY: 0, maxY: 0, width: 0, height: 0 };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY };
}

export function computeEdges(corners: Point2D[]): { edges: EdgeInfo[]; perimeterM: number; longestEdgeAngleDeg: number } {
  const edges: EdgeInfo[] = [];
  let perimeterM = 0;
  let longest = -1;
  let longestEdgeAngleDeg = 0;

  for (let i = 0; i < corners.length; i++) {
    const start = corners[i];
    const end = corners[(i + 1) % corners.length];
    const lengthM = dist2D(start, end);
    const angleDeg = (radToDeg(Math.atan2(end.y - start.y, end.x - start.x)) + 180) % 180;
    edges.push({
      index: i,
      start,
      end,
      lengthM,
      mid: { x: (start.x + end.x) * 0.5, y: (start.y + end.y) * 0.5 },
      angleDeg,
    });
    perimeterM += lengthM;
    if (lengthM > longest) {
      longest = lengthM;
      longestEdgeAngleDeg = angleDeg;
    }
  }

  return { edges, perimeterM, longestEdgeAngleDeg };
}

export function buildGpsFieldGeometry(
  cornersLatLng: LatLng[],
  borewellLatLng: LatLng | null,
  mainheadLatLng: LatLng | null,
  rawObstacles: { id: string; label: string; latLng: LatLng; radiusM: number }[],
): FieldGeometry | null {
  if (cornersLatLng.length < 3) return null;

  const avgLat = cornersLatLng.reduce((s, p) => s + p.lat, 0) / cornersLatLng.length;
  const avgLng = cornersLatLng.reduce((s, p) => s + p.lng, 0) / cornersLatLng.length;
  const origin: LatLng = { lat: avgLat, lng: avgLng };

  // Project and shift so minX=0, minY=0 for clean CAD coordinates
  const projected = cornersLatLng.map((c) => latLngToLocalMeters(c, origin));
  const rawBounds = polygonBounds(projected);
  const shiftOriginPoint: Point2D = { x: rawBounds.minX, y: rawBounds.minY };
  const shiftOriginLatLng = localMetersToLatLng(shiftOriginPoint, origin);

  const corners = projected.map((p) => ({
    x: p.x - shiftOriginPoint.x,
    y: p.y - shiftOriginPoint.y,
  }));

  const { edges, perimeterM, longestEdgeAngleDeg } = computeEdges(corners);
  const areaSqM = polygonArea(corners);
  const bounds = polygonBounds(corners);
  const centroid = polygonCentroid(corners);

  const toLocal = (ll: LatLng | null): Point2D | null => {
    if (!ll) return null;
    const p = latLngToLocalMeters(ll, origin);
    return { x: p.x - shiftOriginPoint.x, y: p.y - shiftOriginPoint.y };
  };

  const obstacles: FieldObstacle[] = rawObstacles.map((o) => {
    const p = latLngToLocalMeters(o.latLng, origin);
    return {
      id: o.id,
      label: o.label,
      position: { x: p.x - shiftOriginPoint.x, y: p.y - shiftOriginPoint.y },
      radiusM: o.radiusM,
    };
  });

  return {
    source: 'gps',
    originLatLng: shiftOriginLatLng,
    corners,
    cornersLatLng,
    edges,
    areaSqM,
    areaAcres: areaSqM / SQM_PER_ACRE,
    areaGuntas: areaSqM / SQM_PER_GUNTA,
    areaHectares: areaSqM / SQM_PER_HECTARE,
    perimeterM,
    longestEdgeAngleDeg,
    bounds,
    centroid,
    borewell: toLocal(borewellLatLng),
    borewellLatLng,
    mainhead: toLocal(mainheadLatLng),
    mainheadLatLng,
    obstacles,
  };
}

export function buildSketchFieldGeometry(dots: FeatureDot[]): FieldGeometry | null {
  const cornerDots = dots.filter((d) => d.kind === 'corner').sort((a, b) => a.order - b.order);
  if (cornerDots.length < 3) return null;

  // Derive scale strictly from user-entered real-world distances between consecutive corners.
  const scaleSamples: number[] = [];
  for (let i = 1; i < cornerDots.length; i++) {
    const prev = cornerDots[i - 1];
    const curr = cornerDots[i];
    const distVal = Number(curr.distanceFromPrevRaw.trim());
    const pxDist = Math.hypot(curr.canvasX - prev.canvasX, curr.canvasY - prev.canvasY);
    if (Number.isFinite(distVal) && distVal > 0 && pxDist > 1e-3) {
      const meters = curr.distanceUnit === 'ft' ? distVal * METERS_PER_FOOT : distVal;
      scaleSamples.push(meters / pxDist);
    }
  }

  // Zero-assumption rule: if user has NOT entered any real-world distance, do not guess scale.
  if (scaleSamples.length === 0) return null;

  const avgScale = scaleSamples.reduce((s, v) => s + v, 0) / scaleSamples.length;
  const maxDeviationPct =
    scaleSamples.length > 1
      ? Math.max(...scaleSamples.map((s) => (Math.abs(s - avgScale) / avgScale) * 100))
      : 0;

  // Flip Y so canvas top-down becomes CAD bottom-up (North = +Y)
  const rawCorners: Point2D[] = cornerDots.map((d) => ({
    x: d.canvasX * avgScale,
    y: -d.canvasY * avgScale,
  }));
  const rawBounds = polygonBounds(rawCorners);
  const shiftX = rawBounds.minX;
  const shiftY = rawBounds.minY;

  const toLocal = (d: FeatureDot): Point2D => ({
    x: d.canvasX * avgScale - shiftX,
    y: -d.canvasY * avgScale - shiftY,
  });

  const corners = rawCorners.map((p) => ({ x: p.x - shiftX, y: p.y - shiftY }));
  const { edges, perimeterM, longestEdgeAngleDeg } = computeEdges(corners);
  const areaSqM = polygonArea(corners);
  const bounds = polygonBounds(corners);
  const centroid = polygonCentroid(corners);

  const borewellDot = dots.find((d) => d.kind === 'borewell') ?? null;
  const mainheadDot = dots.find((d) => d.kind === 'mainhead') ?? null;
  const obstacleDots = dots.filter((d) => d.kind === 'obstacle');

  const obstacles: FieldObstacle[] = obstacleDots.map((d) => {
    const rVal = Number(d.radiusRaw.trim());
    const radiusM = Number.isFinite(rVal) && rVal > 0 ? (d.distanceUnit === 'ft' ? rVal * METERS_PER_FOOT : rVal) : 1.5;
    return {
      id: d.id,
      label: d.label.trim() || `Obstacle ${d.order}`,
      position: toLocal(d),
      radiusM,
    };
  });

  return {
    source: 'sketch',
    originLatLng: null,
    corners,
    cornersLatLng: [],
    edges,
    areaSqM,
    areaAcres: areaSqM / SQM_PER_ACRE,
    areaGuntas: areaSqM / SQM_PER_GUNTA,
    areaHectares: areaSqM / SQM_PER_HECTARE,
    perimeterM,
    longestEdgeAngleDeg,
    bounds,
    centroid,
    borewell: borewellDot ? toLocal(borewellDot) : null,
    borewellLatLng: null,
    mainhead: mainheadDot ? toLocal(mainheadDot) : null,
    mainheadLatLng: null,
    obstacles,
    scaleMetersPerPx: avgScale,
    scaleConsistencyNote: {
      maxDeviationPct,
      hasMismatch: maxDeviationPct > 20,
    },
  };
}

/**
 * Ray-casting point-in-polygon check (works for arbitrary concave polygons).
 */
export function pointInPolygon(pt: Point2D, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;

    const intersect = yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function rotatePoint(p: Point2D, angleRad: number): Point2D {
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  return {
    x: p.x * c - p.y * s,
    y: p.x * s + p.y * c,
  };
}

/**
 * Exact horizontal scanline clip against an arbitrary polygon in rotated local coordinates.
 * Returns disjoint [xStart, xEnd] spans strictly inside the polygon.
 */
function clipHorizontalLineToPolygon(y: number, poly: Point2D[]): Array<[number, number]> {
  const xs: number[] = [];
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j];
    const b = poly[i];
    if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) {
      const t = (y - a.y) / (b.y - a.y);
      xs.push(a.x + t * (b.x - a.x));
    }
  }
  xs.sort((u, v) => u - v);

  const spans: Array<[number, number]> = [];
  for (let i = 0; i + 1 < xs.length; i += 2) {
    const x1 = xs[i];
    const x2 = xs[i + 1];
    if (x2 - x1 > 0.25) {
      spans.push([x1, x2]);
    }
  }
  return spans;
}

/**
 * Subtract circular obstacle keep-clear zones from a horizontal segment at height y.
 */
function subtractObstacleCircles(
  span: [number, number],
  y: number,
  obstacles: Array<{ x: number; y: number; r: number }>,
): Array<[number, number]> {
  let result: Array<[number, number]> = [span];
  for (const obs of obstacles) {
    const dy = y - obs.y;
    if (Math.abs(dy) >= obs.r) continue;
    const dx = Math.sqrt(obs.r * obs.r - dy * dy);
    const ox1 = obs.x - dx;
    const ox2 = obs.x + dx;

    const next: Array<[number, number]> = [];
    for (const [s1, s2] of result) {
      if (ox2 <= s1 || ox1 >= s2) {
        next.push([s1, s2]);
      } else {
        if (ox1 - s1 > 0.25) next.push([s1, ox1]);
        if (s2 - ox2 > 0.25) next.push([ox2, s2]);
      }
    }
    result = next;
  }
  return result;
}

/**
 * Sutherland-Hodgman clip of a polygon against a horizontal band [yMin, yMax].
 */
function clipPolygonToHorizontalBand(poly: Point2D[], yMin: number, yMax: number): Point2D[] {
  const clipHalfPlane = (input: Point2D[], inside: (p: Point2D) => boolean, intersectY: number): Point2D[] => {
    if (input.length === 0) return [];
    const output: Point2D[] = [];
    for (let i = 0; i < input.length; i++) {
      const curr = input[i];
      const prev = input[(i + input.length - 1) % input.length];
      const currIn = inside(curr);
      const prevIn = inside(prev);

      if (currIn !== prevIn) {
        const dy = curr.y - prev.y;
        if (Math.abs(dy) > 1e-12) {
          const t = (intersectY - prev.y) / dy;
          output.push({
            x: prev.x + t * (curr.x - prev.x),
            y: intersectY,
          });
        }
      }
      if (currIn) {
        output.push(curr);
      }
    }
    return output;
  };

  const bottomClipped = clipHalfPlane(poly, (p) => p.y >= yMin, yMin);
  return clipHalfPlane(bottomClipped, (p) => p.y <= yMax, yMax);
}

/**
 * Find y split positions that divide an arbitrary polygon into N nearly equal-area horizontal bands.
 */
function computeEqualAreaBandSplits(poly: Point2D[], nBands: number): number[] {
  const bounds = polygonBounds(poly);
  if (nBands <= 1) return [bounds.minY, bounds.maxY];

  const totalArea = polygonArea(poly);
  const steps = 160;
  const dy = (bounds.maxY - bounds.minY) / steps;
  const cumulative: number[] = [0];
  let acc = 0;

  for (let i = 1; i <= steps; i++) {
    const yMid = bounds.minY + (i - 0.5) * dy;
    const spans = clipHorizontalLineToPolygon(yMid, poly);
    const widthSum = spans.reduce((s, [a, b]) => s + (b - a), 0);
    acc += widthSum * dy;
    cumulative.push(acc);
  }

  const splits: number[] = [bounds.minY];
  const targetArea = acc > 0 ? acc : totalArea;
  for (let k = 1; k < nBands; k++) {
    const goal = (targetArea * k) / nBands;
    let foundY = bounds.minY + ((bounds.maxY - bounds.minY) * k) / nBands;
    for (let i = 1; i <= steps; i++) {
      if (cumulative[i] >= goal) {
        const prev = cumulative[i - 1];
        const frac = (goal - prev) / (cumulative[i] - prev + 1e-12);
        foundY = bounds.minY + (i - 1 + frac) * dy;
        break;
      }
    }
    splits.push(foundY);
  }
  splits.push(bounds.maxY);
  return splits;
}

/**
 * Hazen-Williams head loss in bar.
 * flowLph: L/h, lengthM: m, innerDiaMm: mm, cFactor: 150 (PVC), 140 (LDPE/HDPE).
 */
export function hazenWilliamsLossBar(
  flowLph: number,
  lengthM: number,
  innerDiaMm: number,
  cFactor: number,
): { lossBar: number; velocityMs: number } {
  if (flowLph <= 0 || lengthM <= 0 || innerDiaMm <= 0) {
    return { lossBar: 0, velocityMs: 0 };
  }
  const qM3s = flowLph / 3600000;
  const dM = innerDiaMm / 1000;
  const area = Math.PI * (dM * 0.5) * (dM * 0.5);
  const velocityMs = qM3s / area;

  const headLossMeters =
    10.67 * lengthM * Math.pow(qM3s, 1.852) / (Math.pow(cFactor, 1.852) * Math.pow(dM, 4.8704));
  // 1 bar ≈ 10.197 m head
  return { lossBar: headLossMeters / 10.197, velocityMs };
}

function approxInnerDiameterMm(outerDiaMm: number, kind: 'pvc' | 'ldpe'): number {
  if (kind === 'pvc') {
    return Math.max(outerDiaMm * 0.9, outerDiaMm - 4);
  }
  // 16mm / 20mm LDPE lateral typical wall ~1.2mm
  return Math.max(outerDiaMm * 0.84, outerDiaMm - 2.4);
}

/**
 * Generate the full, clipped, pressure-balanced irrigation layout & exact Bill of Quantities.
 */
export function generateIrrigationPlan(
  field: FieldGeometry,
  specs: SystemSpecs,
  interview: InterviewAnswers,
): IrrigationPlan | null {
  if (
    !field.borewell ||
    !field.mainhead ||
    !specs.systemType ||
    specs.rowSpacingM.value === null ||
    specs.plantSpacingM.value === null ||
    specs.emitterFlowLph.value === null ||
    specs.mainlineDiameterMm.value === null ||
    specs.submainDiameterMm.value === null ||
    specs.lateralDiameterMm.value === null ||
    specs.targetZones.value === null ||
    specs.wastagePct.value === null ||
    specs.lateralAngleDeg.value === null
  ) {
    return null;
  }

  const rowSpacing = specs.rowSpacingM.value;
  const plantSpacing = specs.plantSpacingM.value;
  const emitterFlow = specs.emitterFlowLph.value;
  const sprinklerRadius =
    specs.systemType === 'drip' ? undefined : specs.sprinklerRadiusM.value ?? Math.max(rowSpacing * 0.6, 1.5);
  const mainDia = specs.mainlineDiameterMm.value;
  const subDia = specs.submainDiameterMm.value;
  const latDia = specs.lateralDiameterMm.value;
  const numZones = Math.max(1, Math.min(12, Math.round(specs.targetZones.value)));
  const wastagePct = Math.max(0, specs.wastagePct.value);
  const angleDeg = specs.lateralAngleDeg.value;

  const angleRad = degToRad(angleDeg);
  const invAngleRad = -angleRad;

  const rotPoly = field.corners.map((p) => rotatePoint(p, invAngleRad));
  const rotObstacles = field.obstacles.map((o) => {
    const rp = rotatePoint(o.position, invAngleRad);
    return { x: rp.x, y: rp.y, r: o.radiusM };
  });
  const rotMainhead = rotatePoint(field.mainhead, invAngleRad);

  const bandSplits = computeEqualAreaBandSplits(rotPoly, numZones);

  const zones: ZoneResult[] = [];
  const manifoldSpinesX: number[] = [];

  // Choose submain manifold X inside the polygon aligned nearest to mainhead side
  const fullBounds = polygonBounds(rotPoly);
  const preferredLeft = rotMainhead.x <= (fullBounds.minX + fullBounds.maxX) * 0.5;

  for (let z = 0; z < numZones; z++) {
    const yMin = bandSplits[z];
    const yMax = bandSplits[z + 1];
    const rotZonePoly = clipPolygonToHorizontalBand(rotPoly, yMin, yMax);
    if (rotZonePoly.length < 3) continue;

    const zoneAreaSqM = polygonArea(rotZonePoly);
    const zoneBounds = polygonBounds(rotZonePoly);

    // Place submain manifold cleanly near center of zone (or offset toward mainhead if zone is short)
    // Center manifold balances lateral pressure loss (cuts lateral run length in half!)
    const zoneMidY = (yMin + yMax) * 0.5;
    const midSpans = clipHorizontalLineToPolygon(zoneMidY, rotZonePoly);
    const wideSpan = midSpans.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0];
    let manifoldX = wideSpan ? (wideSpan[0] + wideSpan[1]) * 0.5 : (zoneBounds.minX + zoneBounds.maxX) * 0.5;
    if (!wideSpan) {
      manifoldX = preferredLeft ? zoneBounds.minX + 1.0 : zoneBounds.maxX - 1.0;
    }
    manifoldSpinesX.push(manifoldX);

    const lateralSegments: Segment2D[] = [];
    const emitters: EmitterNode[] = [];
    let lateralLengthM = 0;
    let lateralCount = 0;
    let longestLateralBranchM = 0;

    // Slight inward buffer from band edge so parallel rows never duplicate on split lines
    const firstY = yMin + rowSpacing * 0.5;
    const lastY = yMax - Math.min(0.15, rowSpacing * 0.1);

    for (let y = firstY; y <= lastY; y += rowSpacing) {
      const clipped = clipHorizontalLineToPolygon(y, rotZonePoly);
      for (const span of clipped) {
        const cleanSpans = subtractObstacleCircles(span, y, rotObstacles);
        for (const [x1, x2] of cleanSpans) {
          const len = x2 - x1;
          if (len < Math.max(0.5, plantSpacing * 0.3)) continue;

          // Trim 0.15m margin off outer boundary vertices so pipes never poke past bunds
          const startRot: Point2D = { x: x1 + Math.min(0.15, len * 0.05), y };
          const endRot: Point2D = { x: x2 - Math.min(0.15, len * 0.05), y };
          const startW = rotatePoint(startRot, angleRad);
          const endW = rotatePoint(endRot, angleRad);
          const segLen = dist2D(startW, endW);

          lateralSegments.push({ start: startW, end: endW, lengthM: segLen, zoneIndex: z });
          lateralLengthM += segLen;
          lateralCount += 1;

          // Distance from manifold determines max branch run for friction check
          const leftBranch = Math.abs(manifoldX - x1);
          const rightBranch = Math.abs(x2 - manifoldX);
          longestLateralBranchM = Math.max(longestLateralBranchM, Math.min(segLen, Math.max(leftBranch, rightBranch)));

          // Place emitters / sprinklers along this clipped segment
          const inset = Math.min(plantSpacing * 0.5, segLen * 0.5);
          for (let ex = startRot.x + inset; ex <= endRot.x - Math.min(0.05, inset * 0.1); ex += plantSpacing) {
            const ew = rotatePoint({ x: ex, y }, angleRad);
            emitters.push({
              x: ew.x,
              y: ew.y,
              zoneIndex: z,
              radiusM: sprinklerRadius,
            });
          }
        }
      }
    }

    // Determine exact submain vertical segment running from lowest lateral to highest lateral (clamped to zone)
    const subMinY = Math.max(yMin + 0.25, firstY);
    const subMaxY = Math.min(yMax - 0.25, Math.floor((lastY - firstY) / rowSpacing) * rowSpacing + firstY);
    const valveRot: Point2D = { x: manifoldX, y: Math.min(subMinY, subMaxY) };
    const flushRot: Point2D = { x: manifoldX, y: Math.max(subMinY, subMaxY) };
    const valvePoint = rotatePoint(valveRot, angleRad);
    const flushPoint = rotatePoint(flushRot, angleRad);
    const subLen = dist2D(valvePoint, flushPoint);

    const submainSegments: Segment2D[] =
      subLen > 0.2 ? [{ start: valvePoint, end: flushPoint, lengthM: subLen, zoneIndex: z }] : [];

    // Hydraulics for this zone (one zone operates at a time in standard rotation)
    const zoneFlowLph = emitters.length * emitterFlow;
    const subInnerMm = approxInnerDiameterMm(subDia, 'pvc');
    const latInnerMm = approxInnerDiameterMm(latDia, 'ldpe');

    // Christiansen F-factor ≈ 0.36 for multiple outlets along submain and lateral
    const subCalc = hazenWilliamsLossBar(zoneFlowLph, subLen, subInnerMm, 150);
    const submainFrictionBar = subCalc.lossBar * 0.38;

    const avgEmitterPerBranch = lateralCount > 0 ? emitters.length / (lateralCount * 1.8) : 0;
    const maxBranchFlowLph = Math.max(emitterFlow, avgEmitterPerBranch * emitterFlow);
    const latCalc = hazenWilliamsLossBar(maxBranchFlowLph, longestLateralBranchM, latInnerMm, 140);
    const lateralFrictionBar = latCalc.lossBar * 0.36;

    const totalHeadLossBar = submainFrictionBar + lateralFrictionBar;
    const worldZonePoly = rotZonePoly.map((p) => rotatePoint(p, angleRad));

    zones.push({
      index: z,
      nameEn: `Zone ${z + 1}`,
      nameTe: `జోన్ ${z + 1}`,
      color: ZONE_COLORS[z % ZONE_COLORS.length],
      polygon: worldZonePoly,
      areaSqM: zoneAreaSqM,
      areaAcres: zoneAreaSqM / SQM_PER_ACRE,
      valvePoint,
      flushPoint,
      submainSegments,
      submainLengthM: subLen,
      lateralSegments,
      lateralLengthM,
      lateralCount,
      emitterCount: emitters.length,
      emitters,
      longestLateralM: longestLateralBranchM,
      zoneFlowLph,
      submainVelocityMs: subCalc.velocityMs,
      submainFrictionBar,
      lateralFrictionBar,
      totalHeadLossBar,
      pressureOk: totalHeadLossBar <= 0.6 && subCalc.velocityMs <= 1.8,
    });
  }

  // Mainline routing: Borewell -> Mainhead -> orthogonal header connecting all Zone Valve nodes
  const borewellToHeadLen = dist2D(field.borewell, field.mainhead);
  const mainlineBorewellToHead: Segment2D[] =
    borewellToHeadLen > 0.1
      ? [{ start: field.borewell, end: field.mainhead, lengthM: borewellToHeadLen }]
      : [];

  const mainlineHeadToValves: Segment2D[] = [];
  if (zones.length > 0) {
    // Orthogonal Manhattan routing from mainhead to each zone valve in sequence (clean field trenching)
    let cursor = field.mainhead;
    const sortedZones = [...zones].sort((a, b) => dist2D(field.mainhead!, a.valvePoint) - dist2D(field.mainhead!, b.valvePoint));
    for (const z of sortedZones) {
      const target = z.valvePoint;
      const elbow: Point2D = { x: cursor.x, y: target.y };
      const leg1 = dist2D(cursor, elbow);
      const leg2 = dist2D(elbow, target);
      if (leg1 > 0.15) {
        mainlineHeadToValves.push({ start: cursor, end: elbow, lengthM: leg1, zoneIndex: z.index });
      }
      if (leg2 > 0.15) {
        mainlineHeadToValves.push({ start: elbow, end: target, lengthM: leg2, zoneIndex: z.index });
      }
      cursor = target;
    }
  }

  const mainlineLengthM =
    mainlineBorewellToHead.reduce((s, seg) => s + seg.lengthM, 0) +
    mainlineHeadToValves.reduce((s, seg) => s + seg.lengthM, 0);

  const totalSubmainLengthM = zones.reduce((s, z) => s + z.submainLengthM, 0);
  const totalLateralLengthM = zones.reduce((s, z) => s + z.lateralLengthM, 0);
  const totalLateralCount = zones.reduce((s, z) => s + z.lateralCount, 0);
  const totalEmitters = zones.reduce((s, z) => s + z.emitterCount, 0);
  const maxZoneFlowLph = zones.reduce((m, z) => Math.max(m, z.zoneFlowLph), 0);
  const totalSystemFlowLph = zones.reduce((s, z) => s + z.zoneFlowLph, 0);

  const mainInnerMm = approxInnerDiameterMm(mainDia, 'pvc');
  const mainCalc = hazenWilliamsLossBar(maxZoneFlowLph, mainlineLengthM, mainInnerMm, 150);

  const zoneLosses = zones.map((z) => z.totalHeadLossBar);
  const minLoss = zoneLosses.length ? Math.min(...zoneLosses) : 0;
  const maxLoss = zoneLosses.length ? Math.max(...zoneLosses) : 0;
  const avgLoss = zoneLosses.length ? zoneLosses.reduce((s, v) => s + v, 0) / zoneLosses.length : 0;
  const pressureVariancePct = avgLoss > 0.001 ? ((maxLoss - minLoss) / avgLoss) * 100 : 0;
  const pressureBalanced = pressureVariancePct <= 10 && mainCalc.velocityMs <= 1.8 && zones.every((z) => z.pressureOk);

  // Build plain-language hydraulic alerts
  const alerts: HydraulicAlert[] = [];
  if (mainCalc.velocityMs > 1.8) {
    alerts.push({
      severity: 'warn',
      messageEn: `Water speed in the Main Pipe is high (${mainCalc.velocityMs.toFixed(2)} m/s). Increasing Main Pipe size or adding 1 more zone will make it gentler.`,
      messageTe: `మెయిన్ పైపులో నీటి వేగం ఎక్కువగా ఉంది (${mainCalc.velocityMs.toFixed(2)} m/s). పైపు సైజు పెంచడం లేదా మరో జోన్ చేర్చడం మంచిది.`,
    });
  }
  if (pressureVariancePct > 10 && zones.length > 1) {
    alerts.push({
      severity: 'warn',
      messageEn: `Pressure difference between zones is ${pressureVariancePct.toFixed(1)}% (target ≤ 10%). Try adjusting row angle or zone count.`,
      messageTe: `జోన్ల మధ్య ప్రెషర్ తేడా ${pressureVariancePct.toFixed(1)}% ఉంది (10% లోపు ఉండాలి). వరుసల కోణం లేదా జోన్ల సంఖ్యను సర్దుబాటు చేయండి.`,
    });
  }
  const pumpYieldVal = Number(interview.borewellYieldLph.trim());
  if (Number.isFinite(pumpYieldVal) && pumpYieldVal > 0 && maxZoneFlowLph > pumpYieldVal * 0.95) {
    alerts.push({
      severity: 'warn',
      messageEn: `Largest zone needs ${Math.round(maxZoneFlowLph).toLocaleString()} LPH, which is close to or above your borewell yield (${Math.round(pumpYieldVal).toLocaleString()} LPH). Add more valve zones.`,
      messageTe: `పెద్ద జోన్‌కు గంటకు ${Math.round(maxZoneFlowLph).toLocaleString()} లీటర్లు అవసరం, ఇది బోర్‌వెల్ సామర్థ్యం (${Math.round(pumpYieldVal).toLocaleString()} LPH) కంటే ఎక్కువ. మరిన్ని జోన్లు చేయండి.`,
    });
  }
  if (alerts.length === 0) {
    alerts.push({
      severity: 'info',
      messageEn: 'All valve zones are pressure-balanced with safe pipe velocities.',
      messageTe: 'అన్ని వాల్వ్ జోన్లు సరైన ప్రెషర్ బ్యాలెన్స్‌తో మరియు సురక్షిత నీటి వేగంతో ఉన్నాయి.',
    });
  }

  // Determine provenance of key BOQ quantities based on underlying inputs
  const pipeProv: ProvenanceKind =
    specs.mainlineDiameterMm.provenance === 'calculated' ||
    specs.submainDiameterMm.provenance === 'calculated' ||
    specs.lateralDiameterMm.provenance === 'calculated'
      ? 'calculated'
      : 'user';

  const wasteFactor = 1 + wastagePct / 100;
  const ceilM = (val: number) => Math.ceil(val);

  const isDrip = specs.systemType === 'drip';
  const emitterNameEn = isDrip
    ? 'Drip Emitters / Drippers'
    : specs.systemType === 'micro_sprinkler'
      ? 'Micro-Sprinkler Heads + Stakes'
      : 'Mini-Sprinkler Heads + Risers';
  const emitterNameTe = isDrip
    ? 'డ్రిప్పర్లు (నీటి చుక్కల నాజిల్స్)'
    : specs.systemType === 'micro_sprinkler'
      ? 'మైక్రో-స్ప్రింక్లర్ హెడ్స్ + స్టాండ్లు'
      : 'మినీ-స్ప్రింక్లర్ హెడ్స్ + రైజర్లు';

  const filterSizeText =
    maxZoneFlowLph <= 15000 ? '2" (63 mm)' : maxZoneFlowLph <= 30000 ? '2.5" (75 mm)' : '3" (90 mm)';

  const mainFinalM = ceilM(mainlineLengthM * wasteFactor);
  const subFinalM = ceilM(totalSubmainLengthM * wasteFactor);
  const latFinalM = ceilM(totalLateralLengthM * wasteFactor);
  const lateralCoilLenM = isDrip ? 500 : 100;

  const boq: BOQItem[] = [
    {
      id: 'mainline',
      category: 'pipes',
      nameEn: 'Main Pipe (PVC Mainline)',
      nameTe: 'మెయిన్ పైపు (PVC)',
      specText: `${mainDia} mm OD`,
      baseQty: Math.round(mainlineLengthM * 10) / 10,
      wastagePct,
      finalQty: mainFinalM,
      unitEn: 'm',
      unitTe: 'మీ',
      packCount: Math.ceil(mainFinalM / 6),
      packLabelEn: `${Math.ceil(mainFinalM / 6)} × 6m pipes`,
      packLabelTe: `${Math.ceil(mainFinalM / 6)} × 6మీ పైపులు`,
      provenance: specs.mainlineDiameterMm.provenance,
      noteEn: 'Exact routed path: Borewell → Filter Unit → Zone Valves',
      noteTe: 'బోర్‌వెల్ → ఫిల్టర్ యూనిట్ → వాల్వ్‌ల మధ్య ఖచ్చితమైన దూరం',
    },
    {
      id: 'submain',
      category: 'pipes',
      nameEn: 'Branch Pipe (PVC Submain)',
      nameTe: 'బ్రాంచ్ పైపు (సబ్‌మెయిన్ PVC)',
      specText: `${subDia} mm OD`,
      baseQty: Math.round(totalSubmainLengthM * 10) / 10,
      wastagePct,
      finalQty: subFinalM,
      unitEn: 'm',
      unitTe: 'మీ',
      packCount: Math.ceil(subFinalM / 6),
      packLabelEn: `${Math.ceil(subFinalM / 6)} × 6m pipes`,
      packLabelTe: `${Math.ceil(subFinalM / 6)} × 6మీ పైపులు`,
      provenance: specs.submainDiameterMm.provenance,
      noteEn: `Combined center manifold length across ${zones.length} zone(s)`,
      noteTe: `${zones.length} జోన్ల మధ్య ఉన్న మొత్తం బ్రాంచ్ పైపు పొడవు`,
    },
    {
      id: 'lateral',
      category: 'pipes',
      nameEn: 'Thin Row Pipe (LDPE Laterals)',
      nameTe: 'సన్న పంట పైపులు (LDPE లేటరల్స్)',
      specText: `${latDia} mm OD`,
      baseQty: Math.round(totalLateralLengthM * 10) / 10,
      wastagePct,
      finalQty: latFinalM,
      unitEn: 'm',
      unitTe: 'మీ',
      packCount: Math.ceil(latFinalM / lateralCoilLenM),
      packLabelEn: `${Math.ceil(latFinalM / lateralCoilLenM)} coils (${lateralCoilLenM}m)`,
      packLabelTe: `${Math.ceil(latFinalM / lateralCoilLenM)} కాయిల్స్ (${lateralCoilLenM}మీ)`,
      provenance: pipeProv === 'calculated' || specs.rowSpacingM.provenance === 'calculated' ? 'calculated' : 'user',
      noteEn: `${totalLateralCount} parallel rows clipped cleanly inside farm boundary`,
      noteTe: `పొలం సరిహద్దు లోపల ఖచ్చితంగా కత్తిరించిన ${totalLateralCount} వరుసలు`,
    },
    {
      id: 'emitters',
      category: 'emitters',
      nameEn: emitterNameEn,
      nameTe: emitterNameTe,
      specText: `${emitterFlow} LPH${sprinklerRadius ? ` · R=${sprinklerRadius}m` : ''}`,
      baseQty: totalEmitters,
      wastagePct,
      finalQty: Math.ceil(totalEmitters * wasteFactor),
      unitEn: 'pcs',
      unitTe: 'నెం',
      provenance: specs.emitterFlowLph.provenance,
      noteEn: `Spaced every ${plantSpacing} m along rows`,
      noteTe: `వరుసలో ప్రతి ${plantSpacing} మీటర్లకు ఒకటి`,
    },
    {
      id: 'control_valves',
      category: 'valves',
      nameEn: 'Zone Control Valves (Ball / Butterfly)',
      nameTe: 'జోన్ కంట్రోల్ వాల్వ్‌లు',
      specText: `${subDia} mm`,
      baseQty: zones.length,
      wastagePct: 0,
      finalQty: zones.length,
      unitEn: 'pcs',
      unitTe: 'నెం',
      provenance: specs.targetZones.provenance,
      noteEn: 'One valve per irrigation zone',
      noteTe: 'ప్రతి జోన్‌కు ఒక వాల్వ్',
    },
    {
      id: 'flush_valves',
      category: 'valves',
      nameEn: 'Submain Flush Valves',
      nameTe: 'ఫ్లష్ వాల్వ్‌లు (మురికి బయటకు తీయడానికి)',
      specText: `${subDia} mm`,
      baseQty: zones.length,
      wastagePct: 0,
      finalQty: zones.length,
      unitEn: 'pcs',
      unitTe: 'నెం',
      provenance: 'calculated',
      noteEn: 'Placed at the tail end of each zone submain',
      noteTe: 'ప్రతి సబ్‌మెయిన్ చివరి భాగాన అమరుతుంది',
    },
    {
      id: 'air_valve',
      category: 'valves',
      nameEn: 'Air Release Valve (Vacuum Breaker)',
      nameTe: 'గాలి బయటకు పంపే వాల్వ్ (ఎయిర్ రిలీజ్)',
      specText: '1" (25 mm)',
      baseQty: 1,
      wastagePct: 0,
      finalQty: 1,
      unitEn: 'pc',
      unitTe: 'నెం',
      provenance: 'calculated',
      noteEn: 'Protects main pipe and head unit from air locks',
      noteTe: 'మెయిన్ పైపులో గాలి చిక్కుకోకుండా కాపాడుతుంది',
    },
    {
      id: 'headunit',
      category: 'headunit',
      nameEn: 'Main Filter & Gauge Assembly (Screen/Disc + Bypass)',
      nameTe: 'మెయిన్ ఫిల్టర్ & ప్రెషర్ గేజ్ యూనిట్',
      specText: filterSizeText,
      baseQty: 1,
      wastagePct: 0,
      finalQty: 1,
      unitEn: 'set',
      unitTe: 'సెట్',
      provenance: 'calculated',
      noteEn: `Sized for peak zone flow of ${Math.round(maxZoneFlowLph).toLocaleString()} LPH`,
      noteTe: `గరిష్ట జోన్ ప్రవాహం ${Math.round(maxZoneFlowLph).toLocaleString()} LPH కు సరిపోయే సైజు`,
    },
    {
      id: 'grommets',
      category: 'fittings',
      nameEn: 'Take-off / Start Connectors & Rubber Grommets',
      nameTe: 'స్టార్ట్ కనెక్టర్లు & రబ్బర్ గ్రోమెట్లు',
      specText: `${latDia} mm`,
      baseQty: totalLateralCount * 2,
      wastagePct,
      finalQty: Math.ceil(totalLateralCount * 2 * wasteFactor),
      unitEn: 'pcs',
      unitTe: 'నెం',
      provenance: 'calculated',
      noteEn: 'Center manifold feeds left and right row branches',
      noteTe: 'మధ్య సబ్‌మెయిన్ నుండి ఇరువైపులా లేటరల్స్ కలుపుటకు',
    },
    {
      id: 'end_caps',
      category: 'fittings',
      nameEn: 'Lateral End Caps (Figure-8 / Flush Clip)',
      nameTe: 'లేటరల్ ఎండ్ క్యాప్స్ (పైపు చివరి మూతలు)',
      specText: `${latDia} mm`,
      baseQty: totalLateralCount * 2,
      wastagePct,
      finalQty: Math.ceil(totalLateralCount * 2 * wasteFactor),
      unitEn: 'pcs',
      unitTe: 'నెం',
      provenance: 'calculated',
      noteEn: 'Closes outer ends of every clipped lateral branch',
      noteTe: 'ప్రతి లేటరల్ బయటి చివరను మూసివేయుటకు',
    },
    {
      id: 'pvc_fittings',
      category: 'fittings',
      nameEn: 'PVC Elbows, Tees & Couplers (Estimated)',
      nameTe: 'PVC ఎల్బోలు, టీలు & కప్లర్లు (అంచనా)',
      specText: `${mainDia}/${subDia} mm`,
      baseQty: Math.max(4, mainlineHeadToValves.length + zones.length * 2),
      wastagePct: 0,
      finalQty: Math.max(4, mainlineHeadToValves.length + zones.length * 2),
      unitEn: 'pcs',
      unitTe: 'నెం',
      provenance: 'calculated',
      noteEn: 'Counted from mainline bends and zone valve junctions',
      noteTe: 'మెయిన్ పైపు మలుపులు మరియు వాల్వ్ కనెక్షన్ల ఆధారంగా',
    },
  ];

  return {
    mainlineBorewellToHead,
    mainlineHeadToValves,
    mainlineLengthM,
    mainlineVelocityMs: mainCalc.velocityMs,
    mainlineFrictionBar: mainCalc.lossBar,
    zones,
    totalSubmainLengthM,
    totalLateralLengthM,
    totalLateralCount,
    totalEmitters,
    maxZoneFlowLph,
    totalSystemFlowLph,
    pressureVariancePct,
    pressureBalanced,
    alerts,
    boq,
  };
}

export function formatNumber(val: number | null | undefined, decimals = 1): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  return val.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
