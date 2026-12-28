import type { FieldGeometry, IrrigationPlan, SystemSpecs } from '../types/irrigation';

function fmt(n: number): string {
  return n.toFixed(3);
}

function addLine(lines: string[], layer: string, x1: number, y1: number, x2: number, y2: number) {
  lines.push(
    '0',
    'LINE',
    '8',
    layer,
    '10',
    fmt(x1),
    '20',
    fmt(y1),
    '30',
    '0.0',
    '11',
    fmt(x2),
    '21',
    fmt(y2),
    '31',
    '0.0',
  );
}

function addCircle(lines: string[], layer: string, cx: number, cy: number, r: number) {
  lines.push(
    '0',
    'CIRCLE',
    '8',
    layer,
    '10',
    fmt(cx),
    '20',
    fmt(cy),
    '30',
    '0.0',
    '40',
    fmt(r),
  );
}

function addText(lines: string[], layer: string, x: number, y: number, height: number, text: string) {
  // Sanitize ASCII for broad DXF R12 compatibility
  const safe = text.replace(/[^\x20-\x7E]/g, ' ');
  lines.push(
    '0',
    'TEXT',
    '8',
    layer,
    '10',
    fmt(x),
    '20',
    fmt(y),
    '30',
    '0.0',
    '40',
    fmt(height),
    '1',
    safe,
  );
}

function addPolylineClosed(lines: string[], layer: string, pts: Array<{ x: number; y: number }>) {
  if (pts.length < 3) return;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    addLine(lines, layer, a.x, a.y, b.x, b.y);
  }
}

function addLayerDef(lines: string[], name: string, aciColor: number) {
  lines.push(
    '0',
    'LAYER',
    '2',
    name,
    '70',
    '0',
    '62',
    String(aciColor),
    '6',
    'CONTINUOUS',
  );
}

/**
 * Generates an AutoCAD R12 (AC1009) ASCII DXF with metric coordinates and clean CAD layers.
 */
export function buildDxfString(field: FieldGeometry, specs: SystemSpecs, plan: IrrigationPlan): string {
  const out: string[] = [];

  out.push(
    '0',
    'SECTION',
    '2',
    'HEADER',
    '9',
    '$ACADVER',
    '1',
    'AC1009',
    '9',
    '$INSUNITS',
    '70',
    '6', // meters
    '0',
    'ENDSEC',
    '0',
    'SECTION',
    '2',
    'TABLES',
    '0',
    'TABLE',
    '2',
    'LAYER',
    '70',
    '9',
  );

  addLayerDef(out, 'BOUNDARY', 7);
  addLayerDef(out, 'ZONES', 3);
  addLayerDef(out, 'MAINLINE', 5);
  addLayerDef(out, 'SUBMAIN', 3);
  addLayerDef(out, 'LATERALS', 4);
  addLayerDef(out, 'EMITTERS', 6);
  addLayerDef(out, 'OBSTACLES', 1);
  addLayerDef(out, 'STRUCTURES', 2);
  addLayerDef(out, 'LABELS', 7);

  out.push('0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES');

  const textH = Math.max(0.8, Math.min(3.5, Math.max(field.bounds.width, field.bounds.height) * 0.022));

  // Boundary
  addPolylineClosed(out, 'BOUNDARY', field.corners);
  field.edges.forEach((edge) => {
    addText(out, 'LABELS', edge.mid.x, edge.mid.y, textH * 0.75, `${edge.lengthM.toFixed(2)} m`);
  });

  // Obstacles
  field.obstacles.forEach((obs) => {
    addCircle(out, 'OBSTACLES', obs.position.x, obs.position.y, obs.radiusM);
    addText(out, 'LABELS', obs.position.x, obs.position.y, textH * 0.6, obs.label);
  });

  // Zones, Submains, Laterals, Emitters
  plan.zones.forEach((z) => {
    addPolylineClosed(out, 'ZONES', z.polygon);
    z.submainSegments.forEach((seg) => {
      addLine(out, 'SUBMAIN', seg.start.x, seg.start.y, seg.end.x, seg.end.y);
    });
    z.lateralSegments.forEach((seg) => {
      addLine(out, 'LATERALS', seg.start.x, seg.start.y, seg.end.x, seg.end.y);
    });
    z.emitters.forEach((em) => {
      addCircle(out, 'EMITTERS', em.x, em.y, em.radiusM ?? 0.12);
    });
    // Valve & flush symbols
    addCircle(out, 'STRUCTURES', z.valvePoint.x, z.valvePoint.y, Math.max(0.45, textH * 0.4));
    addText(
      out,
      'LABELS',
      z.valvePoint.x + textH * 0.5,
      z.valvePoint.y + textH * 0.4,
      textH * 0.75,
      `V${z.index + 1} (${Math.round(z.zoneFlowLph)} LPH)`,
    );
    addCircle(out, 'STRUCTURES', z.flushPoint.x, z.flushPoint.y, Math.max(0.3, textH * 0.25));
  });

  // Mainline
  plan.mainlineBorewellToHead.forEach((seg) => {
    addLine(out, 'MAINLINE', seg.start.x, seg.start.y, seg.end.x, seg.end.y);
  });
  plan.mainlineHeadToValves.forEach((seg) => {
    addLine(out, 'MAINLINE', seg.start.x, seg.start.y, seg.end.x, seg.end.y);
  });

  // Borewell & Mainhead
  if (field.borewell) {
    addCircle(out, 'STRUCTURES', field.borewell.x, field.borewell.y, Math.max(0.8, textH * 0.65));
    addText(out, 'LABELS', field.borewell.x + textH * 0.8, field.borewell.y, textH * 0.85, 'BOREWELL');
  }
  if (field.mainhead) {
    const r = Math.max(0.8, textH * 0.65);
    addLine(out, 'STRUCTURES', field.mainhead.x - r, field.mainhead.y - r, field.mainhead.x + r, field.mainhead.y - r);
    addLine(out, 'STRUCTURES', field.mainhead.x + r, field.mainhead.y - r, field.mainhead.x + r, field.mainhead.y + r);
    addLine(out, 'STRUCTURES', field.mainhead.x + r, field.mainhead.y + r, field.mainhead.x - r, field.mainhead.y + r);
    addLine(out, 'STRUCTURES', field.mainhead.x - r, field.mainhead.y + r, field.mainhead.x - r, field.mainhead.y - r);
    addText(out, 'LABELS', field.mainhead.x + r * 1.2, field.mainhead.y, textH * 0.85, 'MAIN FILTER / HEAD UNIT');
  }

  // Title summary note below field
  const titleY = field.bounds.minY - textH * 3;
  addText(
    out,
    'LABELS',
    field.bounds.minX,
    titleY,
    textH,
    `JALREKHA IRRIGATION CAD | ${field.areaAcres.toFixed(2)} Acres (${field.areaSqM.toFixed(0)} m2) | ${specs.systemType?.toUpperCase() || ''}`,
  );
  addText(
    out,
    'LABELS',
    field.bounds.minX,
    titleY - textH * 1.6,
    textH * 0.75,
    `Main: ${plan.mainlineLengthM.toFixed(1)}m (${specs.mainlineDiameterMm.value}mm) | Submain: ${plan.totalSubmainLengthM.toFixed(1)}m (${specs.submainDiameterMm.value}mm) | Lateral: ${plan.totalLateralLengthM.toFixed(1)}m (${specs.lateralDiameterMm.value}mm) | Zones: ${plan.zones.length}`,
  );

  out.push('0', 'ENDSEC', '0', 'EOF');
  return out.join('\r\n');
}

export function triggerDxfDownload(content: string, filename = 'jalrekha-irrigation-plan.dxf') {
  const blob = new Blob([content], { type: 'application/dxf;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
