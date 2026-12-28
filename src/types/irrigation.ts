export type Language = 'en' | 'te';

export type InputMode = 'gps' | 'sketch' | null;

export type IrrigationSystem = 'drip' | 'micro_sprinkler' | 'mini_sprinkler' | null;

export type UnitLength = 'm' | 'ft';

export type ProvenanceKind = 'user' | 'calculated' | 'missing';

export interface TrackedNumber {
  value: number | null;
  raw: string;
  provenance: ProvenanceKind;
  reasonEn?: string;
  reasonTe?: string;
}

export function emptyTracked(): TrackedNumber {
  return {
    value: null,
    raw: '',
    provenance: 'missing',
  };
}

export function userTracked(raw: string): TrackedNumber {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return emptyTracked();
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return {
      value: null,
      raw,
      provenance: 'missing',
    };
  }
  return {
    value: num,
    raw,
    provenance: 'user',
  };
}

export function calculatedTracked(
  value: number,
  decimals: number,
  reasonEn: string,
  reasonTe: string,
): TrackedNumber {
  const rounded = Number(value.toFixed(decimals));
  return {
    value: rounded,
    raw: String(rounded),
    provenance: 'calculated',
    reasonEn,
    reasonTe,
  };
}

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export type FeatureKind = 'corner' | 'borewell' | 'mainhead' | 'obstacle';

export interface FeatureDot {
  id: string;
  order: number;
  canvasX: number;
  canvasY: number;
  kind: FeatureKind;
  /** Distance from previous corner dot (entered strictly by user) */
  distanceFromPrevRaw: string;
  distanceUnit: UnitLength;
  /** Optional obstacle radius in meters or feet */
  radiusRaw: string;
  label: string;
}

export interface FieldObstacle {
  id: string;
  label: string;
  position: Point2D;
  radiusM: number;
}

export interface EdgeInfo {
  index: number;
  start: Point2D;
  end: Point2D;
  lengthM: number;
  mid: Point2D;
  angleDeg: number;
}

export interface FieldGeometry {
  source: 'gps' | 'sketch';
  originLatLng: LatLng | null;
  corners: Point2D[];
  cornersLatLng: LatLng[];
  edges: EdgeInfo[];
  areaSqM: number;
  areaAcres: number;
  areaGuntas: number;
  areaHectares: number;
  perimeterM: number;
  longestEdgeAngleDeg: number;
  bounds: { minX: number; maxX: number; minY: number; maxY: number; width: number; height: number };
  centroid: Point2D;
  borewell: Point2D | null;
  borewellLatLng: LatLng | null;
  mainhead: Point2D | null;
  mainheadLatLng: LatLng | null;
  obstacles: FieldObstacle[];
  scaleMetersPerPx?: number;
  scaleConsistencyNote?: {
    maxDeviationPct: number;
    hasMismatch: boolean;
  };
}

export type CropOption =
  | 'mango'
  | 'coconut'
  | 'banana'
  | 'cotton'
  | 'chilli'
  | 'vegetables'
  | 'groundnut'
  | 'custom'
  | '';

export type SoilOption = 'sandy' | 'loamy' | 'clay' | 'black_cotton' | '';

export type SlopeOption = 'flat' | 'gentle' | 'moderate' | '';

export type WindOption = 'low' | 'medium' | 'high' | '';

export type SalinityOption = 'normal' | 'moderate' | 'high' | '';

export interface InterviewAnswers {
  cropType: CropOption;
  customCrop: string;
  soilType: SoilOption;
  locationText: string;
  slope: SlopeOption;
  windExposure: WindOption;
  salinity: SalinityOption;
  borewellYieldLph: string;
  pumpHp: string;
  availablePressureBar: string;
}

export function emptyInterview(): InterviewAnswers {
  return {
    cropType: '',
    customCrop: '',
    soilType: '',
    locationText: '',
    slope: '',
    windExposure: '',
    salinity: '',
    borewellYieldLph: '',
    pumpHp: '',
    availablePressureBar: '',
  };
}

export interface SystemSpecs {
  systemType: IrrigationSystem;
  rowSpacingM: TrackedNumber;
  plantSpacingM: TrackedNumber;
  emitterFlowLph: TrackedNumber;
  sprinklerRadiusM: TrackedNumber;
  mainlineDiameterMm: TrackedNumber;
  submainDiameterMm: TrackedNumber;
  lateralDiameterMm: TrackedNumber;
  targetZones: TrackedNumber;
  wastagePct: TrackedNumber;
  lateralAngleDeg: TrackedNumber;
}

export function emptySystemSpecs(): SystemSpecs {
  return {
    systemType: null,
    rowSpacingM: emptyTracked(),
    plantSpacingM: emptyTracked(),
    emitterFlowLph: emptyTracked(),
    sprinklerRadiusM: emptyTracked(),
    mainlineDiameterMm: emptyTracked(),
    submainDiameterMm: emptyTracked(),
    lateralDiameterMm: emptyTracked(),
    targetZones: emptyTracked(),
    wastagePct: emptyTracked(),
    lateralAngleDeg: emptyTracked(),
  };
}

export interface Segment2D {
  start: Point2D;
  end: Point2D;
  lengthM: number;
  zoneIndex?: number;
}

export interface EmitterNode {
  x: number;
  y: number;
  zoneIndex: number;
  radiusM?: number;
}

export interface ZoneResult {
  index: number;
  nameEn: string;
  nameTe: string;
  color: string;
  polygon: Point2D[];
  areaSqM: number;
  areaAcres: number;
  valvePoint: Point2D;
  flushPoint: Point2D;
  submainSegments: Segment2D[];
  submainLengthM: number;
  lateralSegments: Segment2D[];
  lateralLengthM: number;
  lateralCount: number;
  emitterCount: number;
  emitters: EmitterNode[];
  longestLateralM: number;
  zoneFlowLph: number;
  submainVelocityMs: number;
  submainFrictionBar: number;
  lateralFrictionBar: number;
  totalHeadLossBar: number;
  pressureOk: boolean;
}

export interface BOQItem {
  id: string;
  category: 'pipes' | 'emitters' | 'valves' | 'headunit' | 'fittings';
  nameEn: string;
  nameTe: string;
  specText: string;
  baseQty: number;
  wastagePct: number;
  finalQty: number;
  unitEn: string;
  unitTe: string;
  /** Optional standard commercial pack count (e.g. 6m PVC sticks or lateral coils) */
  packCount?: number;
  packLabelEn?: string;
  packLabelTe?: string;
  provenance: ProvenanceKind;
  noteEn: string;
  noteTe: string;
}

export interface HydraulicAlert {
  severity: 'warn' | 'info';
  messageEn: string;
  messageTe: string;
}

export interface IrrigationPlan {
  mainlineBorewellToHead: Segment2D[];
  mainlineHeadToValves: Segment2D[];
  mainlineLengthM: number;
  mainlineVelocityMs: number;
  mainlineFrictionBar: number;
  zones: ZoneResult[];
  totalSubmainLengthM: number;
  totalLateralLengthM: number;
  totalLateralCount: number;
  totalEmitters: number;
  maxZoneFlowLph: number;
  totalSystemFlowLph: number;
  pressureVariancePct: number;
  pressureBalanced: boolean;
  alerts: HydraulicAlert[];
  boq: BOQItem[];
}

export interface ChecklistItem {
  id: string;
  labelEn: string;
  labelTe: string;
  step: number;
}
