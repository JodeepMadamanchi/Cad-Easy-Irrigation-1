import {
  calculatedTracked,
  type FieldGeometry,
  type InterviewAnswers,
  type IrrigationSystem,
  type SystemSpecs,
} from '../types/irrigation';

interface CropDefaults {
  nameEn: string;
  nameTe: string;
  rowM: number;
  plantM: number;
  dripLph: number;
  microLph: number;
  miniLph: number;
  microRadiusM: number;
  miniRadiusM: number;
}

const CROP_RULES: Record<Exclude<InterviewAnswers['cropType'], ''>, CropDefaults> = {
  mango: {
    nameEn: 'Mango',
    nameTe: 'మామిడి',
    rowM: 8.0,
    plantM: 8.0,
    dripLph: 8,
    microLph: 70,
    miniLph: 220,
    microRadiusM: 2.0,
    miniRadiusM: 5.5,
  },
  coconut: {
    nameEn: 'Coconut',
    nameTe: 'కొబ్బరి',
    rowM: 7.5,
    plantM: 7.5,
    dripLph: 8,
    microLph: 90,
    miniLph: 250,
    microRadiusM: 2.5,
    miniRadiusM: 6.0,
  },
  banana: {
    nameEn: 'Banana',
    nameTe: 'అరటి',
    rowM: 1.8,
    plantM: 1.8,
    dripLph: 4,
    microLph: 40,
    miniLph: 180,
    microRadiusM: 1.5,
    miniRadiusM: 5.0,
  },
  cotton: {
    nameEn: 'Cotton',
    nameTe: 'పత్తి',
    rowM: 1.2,
    plantM: 0.6,
    dripLph: 2,
    microLph: 35,
    miniLph: 200,
    microRadiusM: 1.5,
    miniRadiusM: 5.0,
  },
  chilli: {
    nameEn: 'Chilli',
    nameTe: 'మిర్చి',
    rowM: 1.2,
    plantM: 0.45,
    dripLph: 2,
    microLph: 35,
    miniLph: 180,
    microRadiusM: 1.5,
    miniRadiusM: 4.5,
  },
  vegetables: {
    nameEn: 'Vegetables',
    nameTe: 'కూరగాయలు',
    rowM: 1.0,
    plantM: 0.35,
    dripLph: 2,
    microLph: 40,
    miniLph: 160,
    microRadiusM: 1.5,
    miniRadiusM: 4.5,
  },
  groundnut: {
    nameEn: 'Groundnut',
    nameTe: 'వేరుశనగ',
    rowM: 0.9,
    plantM: 0.3,
    dripLph: 2,
    microLph: 45,
    miniLph: 250,
    microRadiusM: 2.0,
    miniRadiusM: 6.0,
  },
  custom: {
    nameEn: 'Custom crop',
    nameTe: 'మీ పంట',
    rowM: 1.5,
    plantM: 0.6,
    dripLph: 4,
    microLph: 45,
    miniLph: 200,
    microRadiusM: 1.8,
    miniRadiusM: 5.0,
  },
};

function chooseStandardPvcMm(flowLph: number): number {
  if (flowLph <= 7000) return 50;
  if (flowLph <= 14000) return 63;
  if (flowLph <= 24000) return 75;
  if (flowLph <= 42000) return 90;
  return 110;
}

export function deriveRecommendationsFromInterview(
  systemType: Exclude<IrrigationSystem, null>,
  field: FieldGeometry,
  answers: InterviewAnswers,
): Partial<SystemSpecs> {
  if (!answers.cropType || !answers.soilType) return {};

  const rule = CROP_RULES[answers.cropType];
  const cropNameEn = answers.cropType === 'custom' && answers.customCrop.trim() ? answers.customCrop.trim() : rule.nameEn;
  const cropNameTe = answers.cropType === 'custom' && answers.customCrop.trim() ? answers.customCrop.trim() : rule.nameTe;

  let rowM = rule.rowM;
  let plantM = rule.plantM;
  let flowLph = rule.dripLph;
  let sprinklerRadius = rule.microRadiusM;

  if (systemType === 'micro_sprinkler') {
    rowM = answers.cropType === 'mango' || answers.cropType === 'coconut' ? rule.rowM : Math.max(rowM, 3.0);
    plantM = answers.cropType === 'mango' || answers.cropType === 'coconut' ? rule.plantM : Math.max(plantM, 3.0);
    flowLph = rule.microLph;
    sprinklerRadius = rule.microRadiusM;
  } else if (systemType === 'mini_sprinkler') {
    rowM = answers.windExposure === 'high' ? 8.0 : 10.0;
    plantM = answers.windExposure === 'high' ? 8.0 : 10.0;
    flowLph = rule.miniLph;
    sprinklerRadius = answers.windExposure === 'high' ? Math.max(4.5, rule.miniRadiusM - 0.8) : rule.miniRadiusM;
  }

  // Soil adjustment: sandy drains fast -> closer emitter spacing, clay/black cotton holds water -> wider/gentler
  let soilReasonEn = 'balanced loamy soil';
  let soilReasonTe = 'సమతుల్య లోమీ నేల';
  if (answers.soilType === 'sandy') {
    if (systemType === 'drip') plantM = Math.max(0.25, plantM * 0.85);
    if (systemType === 'drip') flowLph = Math.min(8, flowLph * 1.25);
    soilReasonEn = 'sandy soil drains fast (closer emitters)';
    soilReasonTe = 'ఇసుక నేలలో నీరు త్వరగా ఇంకుతుంది (దగ్గరగా అమర్చాము)';
  } else if (answers.soilType === 'clay' || answers.soilType === 'black_cotton') {
    if (systemType === 'drip' && flowLph >= 4) flowLph = Math.max(2, flowLph * 0.75);
    soilReasonEn =
      answers.soilType === 'clay'
        ? 'clay soil absorbs slowly (gentler flow)'
        : 'black cotton soil holds moisture longer';
    soilReasonTe =
      answers.soilType === 'clay'
        ? 'బంకమట్టిలో నీరు మెల్లగా ఇంకుతుంది (తక్కువ వేగం)'
        : 'నల్లరేగడి నేల తేమను ఎక్కువసేపు నిల్వ చేస్తుంది';
  }

  // Salinity adjustment: higher discharge resists salt clogging
  let salinityNoteEn = '';
  let salinityNoteTe = '';
  if (answers.salinity === 'high') {
    if (systemType === 'drip' && flowLph < 4) flowLph = 4;
    salinityNoteEn = ' · slightly larger emitter for salty water';
    salinityNoteTe = ' · ఉప్పు నీరు గట్టిపడకుండా కొంచెం పెద్ద డ్రిప్పర్';
  }

  // Estimate pump capacity (LPH)
  const typedYield = Number(answers.borewellYieldLph.trim());
  const typedHp = Number(answers.pumpHp.trim());
  const estimatedPumpLph =
    Number.isFinite(typedYield) && typedYield > 0
      ? typedYield
      : Number.isFinite(typedHp) && typedHp > 0
        ? typedHp * 3200
        : 10000;

  // Safe working capacity = 80% of available borewell output
  const safeZoneFlowLph = Math.max(3000, estimatedPumpLph * 0.8);
  const estEmittersTotal = Math.max(1, field.areaSqM / (rowM * plantM));
  const totalDemandLph = estEmittersTotal * flowLph;
  const computedZones = Math.max(1, Math.min(10, Math.ceil(totalDemandLph / safeZoneFlowLph)));

  const peakZoneFlowEst = totalDemandLph / computedZones;
  const mainDia = chooseStandardPvcMm(peakZoneFlowEst);
  const subDia = peakZoneFlowEst > 9000 ? mainDia : Math.max(50, mainDia === 110 ? 90 : mainDia === 90 ? 75 : mainDia === 75 ? 63 : 50);
  const latDia = systemType === 'drip' ? (Math.max(field.bounds.width, field.bounds.height) > 120 ? 20 : 16) : 20;

  const wastage = answers.slope === 'moderate' ? 7 : 5;
  const angleDeg = Math.round(field.longestEdgeAngleDeg * 10) / 10;

  const result: Partial<SystemSpecs> = {
    rowSpacingM: calculatedTracked(
      rowM,
      2,
      `${cropNameEn} rows with ${systemType.replace('_', ' ')}${answers.windExposure === 'high' && systemType !== 'drip' ? ' adjusted for strong wind' : ''}.`,
      `${cropNameTe} పంటకు మరియు ${systemType.replace('_', ' ')} పద్ధతికి సరిపోయే వరుస దూరం.`,
    ),
    plantSpacingM: calculatedTracked(
      plantM,
      2,
      `${cropNameEn} on ${soilReasonEn}.`,
      `${cropNameTe} పంట, ${soilReasonTe}.`,
    ),
    emitterFlowLph: calculatedTracked(
      flowLph,
      1,
      `Matched to ${soilReasonEn}${salinityNoteEn}.`,
      `${soilReasonTe}${salinityNoteTe}.`,
    ),
    mainlineDiameterMm: calculatedTracked(
      mainDia,
      0,
      `Sized for ~${Math.round(peakZoneFlowEst).toLocaleString()} LPH per zone (safe speed < 1.8 m/s).`,
      `ప్రతి జోన్ ~${Math.round(peakZoneFlowEst).toLocaleString()} LPH ప్రవాహానికి సురక్షిత పైపు సైజు.`,
    ),
    submainDiameterMm: calculatedTracked(
      subDia,
      0,
      `Balances pressure evenly across zone branch rows.`,
      `జోన్ వరుసలలో ప్రెషర్ సమానంగా ఉండేందుకు సూచించిన సైజు.`,
    ),
    lateralDiameterMm: calculatedTracked(
      latDia,
      0,
      latDia === 20
        ? '20 mm chosen for longer row runs or sprinkler flow.'
        : 'Standard 16 mm drip lateral fits your field length.',
      latDia === 20
        ? 'పొడవైన వరుసలు లేదా స్ప్రింక్లర్ ప్రవాహానికి 20 mm పైపు.'
        : 'మీ పొలం పొడవుకు సాధారణ 16 mm లేటరల్ సరిపోతుంది.',
    ),
    targetZones: calculatedTracked(
      computedZones,
      0,
      `Splits ~${Math.round(totalDemandLph).toLocaleString()} LPH total demand into ${computedZones} turns for your ~${Math.round(estimatedPumpLph).toLocaleString()} LPH supply.`,
      `మొత్తం ~${Math.round(totalDemandLph).toLocaleString()} LPH అవసరాన్ని మీ ~${Math.round(estimatedPumpLph).toLocaleString()} LPH నీటితో ${computedZones} విడతలుగా నడపవచ్చు.`,
    ),
    wastagePct: calculatedTracked(
      wastage,
      0,
      answers.slope === 'moderate'
        ? '7% cutting allowance suggested for sloped/uneven bunds.'
        : '5% standard cutting and joint allowance.',
      answers.slope === 'moderate'
        ? 'వాలు/ఎగుడుదిగుడు పొలం కటింగ్ కోసం 7% అదనపు శాతం.'
        : 'సాధారణ కటింగ్ & జాయింట్ల కోసం 5% అదనపు శాతం.',
    ),
    lateralAngleDeg: calculatedTracked(
      angleDeg,
      1,
      `Aligned with your longest farm side (${angleDeg}°) to keep rows long and reduce fittings.`,
      `తక్కువ జాయింట్ల కోసం పొలం పొడవైన వైపుకు (${angleDeg}°) సమాంతరంగా అమర్చాము.`,
    ),
  };

  if (systemType !== 'drip') {
    result.sprinklerRadiusM = calculatedTracked(
      sprinklerRadius,
      1,
      answers.windExposure === 'high'
        ? 'Reduced slightly so strong wind does not blow spray outside.'
        : `Covers grid overlap evenly for ${cropNameEn}.`,
      answers.windExposure === 'high'
        ? 'బలమైన గాలిలో నీరు బయటకు వెళ్లకుండా కొంచెం తగ్గించాము.'
        : `${cropNameTe} పొలంలో సమానంగా తడిసే వ్యాసార్థం.`,
    );
  }

  return result;
}
