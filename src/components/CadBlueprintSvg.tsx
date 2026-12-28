import type { FieldGeometry, IrrigationPlan, Language } from '../types/irrigation';
import { getText } from '../i18n/translations';

interface CadBlueprintSvgProps {
  field: FieldGeometry;
  plan?: IrrigationPlan | null;
  lang: Language;
  className?: string;
  showMainline?: boolean;
  showSubmain?: boolean;
  showLaterals?: boolean;
  showEmitters?: boolean;
  showZones?: boolean;
  showLengths?: boolean;
  showObstacles?: boolean;
  selectedZone?: number | null;
  onSelectZone?: (zoneIndex: number | null) => void;
  printMode?: boolean;
}

export function CadBlueprintSvg({
  field,
  plan = null,
  lang,
  className = 'w-full h-full',
  showMainline = true,
  showSubmain = true,
  showLaterals = true,
  showEmitters = true,
  showZones = true,
  showLengths = true,
  showObstacles = true,
  selectedZone = null,
  onSelectZone,
  printMode = false,
}: CadBlueprintSvgProps) {
  const t = getText(lang);
  const w = Math.max(10, field.bounds.width);
  const h = Math.max(10, field.bounds.height);
  const maxDim = Math.max(w, h);
  const pad = maxDim * 0.14;

  const minX = field.bounds.minX - pad;
  const maxX = field.bounds.maxX + pad;
  const minY = field.bounds.minY - pad;
  const maxY = field.bounds.maxY + pad;
  const vbW = maxX - minX;
  const vbH = maxY - minY;

  // Flip Y so CAD North (+Y) points up on screen
  const toSvgY = (cadY: number) => maxY + minY - cadY;

  // Choose clean metric grid spacing
  const rawGrid = maxDim / 8;
  const gridStep =
    rawGrid <= 2 ? 2 : rawGrid <= 5 ? 5 : rawGrid <= 10 ? 10 : rawGrid <= 20 ? 20 : rawGrid <= 50 ? 50 : 100;

  const gridLinesX: number[] = [];
  for (let gx = Math.floor(minX / gridStep) * gridStep; gx <= maxX; gx += gridStep) {
    gridLinesX.push(gx);
  }
  const gridLinesY: number[] = [];
  for (let gy = Math.floor(minY / gridStep) * gridStep; gy <= maxY; gy += gridStep) {
    gridLinesY.push(gy);
  }

  const fontSize = maxDim * 0.024;
  const strokeThin = maxDim * 0.0022;
  const strokeMed = maxDim * 0.0042;
  const strokeThick = maxDim * 0.0068;

  const polyPoints = (pts: Array<{ x: number; y: number }>) =>
    pts.map((p) => `${p.x.toFixed(2)},${toSvgY(p.y).toFixed(2)}`).join(' ');

  const scaleBarMeters =
    maxDim <= 25 ? 5 : maxDim <= 60 ? 10 : maxDim <= 140 ? 20 : maxDim <= 350 ? 50 : 100;

  const bgColor = printMode ? '#FFFFFF' : '#F4F8FA';
  const gridColor = printMode ? '#E5ECE9' : '#DCE6EC';

  return (
    <svg
      viewBox={`${minX} ${minY} ${vbW} ${vbH}`}
      className={className}
      role="img"
      aria-label="2D Irrigation CAD Blueprint"
      style={{ background: bgColor }}
    >
      {/* CAD Grid */}
      <g>
        {gridLinesX.map((gx) => (
          <line
            key={`gx-${gx}`}
            x1={gx}
            y1={minY}
            x2={gx}
            y2={maxY}
            stroke={gridColor}
            strokeWidth={strokeThin * 0.55}
          />
        ))}
        {gridLinesY.map((gy) => (
          <line
            key={`gy-${gy}`}
            x1={minX}
            y1={toSvgY(gy)}
            x2={maxX}
            y2={toSvgY(gy)}
            stroke={gridColor}
            strokeWidth={strokeThin * 0.55}
          />
        ))}
      </g>

      {/* Farm Base Polygon */}
      <polygon
        points={polyPoints(field.corners)}
        fill="#FFFFFF"
        fillOpacity={plan && showZones ? 0.45 : 0.92}
        stroke="#1E293B"
        strokeWidth={strokeMed}
      />

      {/* Zone Fill Polygons */}
      {plan &&
        showZones &&
        plan.zones.map((z) => {
          const isSelected = selectedZone === z.index;
          const isDimmed = selectedZone !== null && !isSelected;
          return (
            <polygon
              key={`zone-poly-${z.index}`}
              points={polyPoints(z.polygon)}
              fill={z.color}
              fillOpacity={isSelected ? 0.24 : isDimmed ? 0.04 : 0.11}
              stroke={z.color}
              strokeOpacity={isDimmed ? 0.35 : 0.8}
              strokeWidth={isSelected ? strokeThick * 0.9 : strokeThin * 1.1}
              strokeDasharray={`${maxDim * 0.015} ${maxDim * 0.008}`}
              className={onSelectZone ? 'cursor-pointer' : undefined}
              onClick={() => onSelectZone && onSelectZone(isSelected ? null : z.index)}
            />
          );
        })}

      {/* Obstacles */}
      {showObstacles &&
        field.obstacles.map((obs) => (
          <g key={obs.id}>
            <circle
              cx={obs.position.x}
              cy={toSvgY(obs.position.y)}
              r={obs.radiusM}
              fill="#FEE2E2"
              fillOpacity={0.75}
              stroke="#B91C1C"
              strokeWidth={strokeThin}
              strokeDasharray={`${maxDim * 0.01} ${maxDim * 0.006}`}
            />
            <text
              x={obs.position.x}
              y={toSvgY(obs.position.y) + fontSize * 0.3}
              textAnchor="middle"
              fontSize={fontSize * 0.72}
              fontWeight="600"
              fill="#991B1B"
            >
              {obs.label}
            </text>
          </g>
        ))}

      {/* Clipped Laterals */}
      {plan &&
        showLaterals &&
        plan.zones.map((z) => {
          const isDimmed = selectedZone !== null && selectedZone !== z.index;
          return (
            <g key={`lat-z-${z.index}`} opacity={isDimmed ? 0.2 : 0.95}>
              {z.lateralSegments.map((seg, i) => (
                <line
                  key={`l-${z.index}-${i}`}
                  x1={seg.start.x}
                  y1={toSvgY(seg.start.y)}
                  x2={seg.end.x}
                  y2={toSvgY(seg.end.y)}
                  stroke={printMode ? '#0F766E' : '#0284C7'}
                  strokeWidth={strokeThin * 0.95}
                  strokeLinecap="round"
                />
              ))}
            </g>
          );
        })}

      {/* Emitters or Sprinkler Coverage Circles */}
      {plan &&
        showEmitters &&
        plan.zones.map((z) => {
          const isDimmed = selectedZone !== null && selectedZone !== z.index;
          // Limit huge drip emitter counts smoothly for SVG clarity while showing exact spacing pattern
          const step = z.emitters.length > 900 ? Math.ceil(z.emitters.length / 900) : 1;
          return (
            <g key={`em-z-${z.index}`} opacity={isDimmed ? 0.12 : 0.85}>
              {z.emitters.map((em, i) => {
                if (i % step !== 0) return null;
                if (em.radiusM) {
                  return (
                    <g key={`e-${z.index}-${i}`}>
                      <circle
                        cx={em.x}
                        cy={toSvgY(em.y)}
                        r={em.radiusM}
                        fill="#38BDF8"
                        fillOpacity={0.14}
                        stroke="#0284C7"
                        strokeOpacity={0.55}
                        strokeWidth={strokeThin * 0.55}
                      />
                      <circle cx={em.x} cy={toSvgY(em.y)} r={maxDim * 0.0045} fill="#0369A1" />
                    </g>
                  );
                }
                return (
                  <circle
                    key={`e-${z.index}-${i}`}
                    cx={em.x}
                    cy={toSvgY(em.y)}
                    r={maxDim * 0.004}
                    fill="#0F766E"
                  />
                );
              })}
            </g>
          );
        })}

      {/* Submains (Green) */}
      {plan &&
        showSubmain &&
        plan.zones.map((z) => {
          const isDimmed = selectedZone !== null && selectedZone !== z.index;
          return (
            <g key={`sub-z-${z.index}`} opacity={isDimmed ? 0.25 : 1}>
              {z.submainSegments.map((seg, i) => (
                <line
                  key={`s-${z.index}-${i}`}
                  x1={seg.start.x}
                  y1={toSvgY(seg.start.y)}
                  x2={seg.end.x}
                  y2={toSvgY(seg.end.y)}
                  stroke="#15803D"
                  strokeWidth={strokeMed * 1.15}
                  strokeLinecap="round"
                />
              ))}
              {/* Flush Valve at submain end */}
              <circle
                cx={z.flushPoint.x}
                cy={toSvgY(z.flushPoint.y)}
                r={maxDim * 0.009}
                fill="#FFFFFF"
                stroke="#15803D"
                strokeWidth={strokeThin * 1.2}
              />
            </g>
          );
        })}

      {/* Mainline (Blue) */}
      {plan && showMainline && (
        <g>
          {plan.mainlineBorewellToHead.map((seg, i) => (
            <line
              key={`mb-${i}`}
              x1={seg.start.x}
              y1={toSvgY(seg.start.y)}
              x2={seg.end.x}
              y2={toSvgY(seg.end.y)}
              stroke="#1D4ED8"
              strokeWidth={strokeThick}
              strokeLinecap="round"
            />
          ))}
          {plan.mainlineHeadToValves.map((seg, i) => (
            <line
              key={`mv-${i}`}
              x1={seg.start.x}
              y1={toSvgY(seg.start.y)}
              x2={seg.end.x}
              y2={toSvgY(seg.end.y)}
              stroke="#1D4ED8"
              strokeWidth={strokeThick * 0.9}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </g>
      )}

      {/* Zone Valve Markers & Labels */}
      {plan &&
        showZones &&
        plan.zones.map((z) => {
          const isSelected = selectedZone === z.index;
          return (
            <g
              key={`valve-${z.index}`}
              className={onSelectZone ? 'cursor-pointer' : undefined}
              onClick={() => onSelectZone && onSelectZone(isSelected ? null : z.index)}
            >
              <circle
                cx={z.valvePoint.x}
                cy={toSvgY(z.valvePoint.y)}
                r={maxDim * 0.016}
                fill={z.color}
                stroke="#FFFFFF"
                strokeWidth={strokeThin * 1.4}
              />
              <text
                x={z.valvePoint.x}
                y={toSvgY(z.valvePoint.y) + fontSize * 0.28}
                textAnchor="middle"
                fontSize={fontSize * 0.72}
                fontWeight="700"
                fill="#FFFFFF"
              >
                V{z.index + 1}
              </text>
            </g>
          );
        })}

      {/* Outer Field Boundary (crisp outline on top) */}
      <polygon
        points={polyPoints(field.corners)}
        fill="none"
        stroke="#0F172A"
        strokeWidth={strokeMed * 0.9}
      />

      {/* Corner dots + numbers */}
      {field.corners.map((c, i) => (
        <g key={`corner-${i}`}>
          <circle
            cx={c.x}
            cy={toSvgY(c.y)}
            r={maxDim * 0.012}
            fill="#0F172A"
            stroke="#FFFFFF"
            strokeWidth={strokeThin}
          />
          <text
            x={c.x}
            y={toSvgY(c.y) - maxDim * 0.018}
            textAnchor="middle"
            fontSize={fontSize * 0.72}
            fontWeight="700"
            fill="#0F172A"
          >
            C{i + 1}
          </text>
        </g>
      ))}

      {/* Edge Lengths */}
      {showLengths &&
        field.edges.map((edge) => (
          <g key={`edge-lbl-${edge.index}`}>
            <rect
              x={edge.mid.x - fontSize * 2.1}
              y={toSvgY(edge.mid.y) - fontSize * 0.7}
              width={fontSize * 4.2}
              height={fontSize * 1.3}
              rx={fontSize * 0.25}
              fill="#FFFFFF"
              fillOpacity={0.94}
              stroke="#94A3B8"
              strokeWidth={strokeThin * 0.6}
            />
            <text
              x={edge.mid.x}
              y={toSvgY(edge.mid.y) + fontSize * 0.28}
              textAnchor="middle"
              fontSize={fontSize * 0.78}
              fontWeight="600"
              fill="#0F172A"
            >
              {edge.lengthM.toFixed(1)} m
            </text>
          </g>
        ))}

      {/* Borewell Marker */}
      {field.borewell && (
        <g>
          <circle
            cx={field.borewell.x}
            cy={toSvgY(field.borewell.y)}
            r={maxDim * 0.022}
            fill="#1D4ED8"
            stroke="#FFFFFF"
            strokeWidth={strokeThin * 1.6}
          />
          <text
            x={field.borewell.x}
            y={toSvgY(field.borewell.y) + fontSize * 0.34}
            textAnchor="middle"
            fontSize={fontSize * 0.9}
            fontWeight="700"
            fill="#FFFFFF"
          >
            B
          </text>
          <text
            x={field.borewell.x}
            y={toSvgY(field.borewell.y) + maxDim * 0.044}
            textAnchor="middle"
            fontSize={fontSize * 0.72}
            fontWeight="700"
            fill="#1E3A8A"
          >
            {lang === 'en' ? 'Borewell' : 'బోర్‌వెల్'}
          </text>
        </g>
      )}

      {/* Mainhead Marker */}
      {field.mainhead && (
        <g>
          <rect
            x={field.mainhead.x - maxDim * 0.02}
            y={toSvgY(field.mainhead.y) - maxDim * 0.02}
            width={maxDim * 0.04}
            height={maxDim * 0.04}
            rx={maxDim * 0.006}
            fill="#0F766E"
            stroke="#FFFFFF"
            strokeWidth={strokeThin * 1.6}
          />
          <text
            x={field.mainhead.x}
            y={toSvgY(field.mainhead.y) + fontSize * 0.34}
            textAnchor="middle"
            fontSize={fontSize * 0.85}
            fontWeight="700"
            fill="#FFFFFF"
          >
            F
          </text>
          <text
            x={field.mainhead.x}
            y={toSvgY(field.mainhead.y) + maxDim * 0.044}
            textAnchor="middle"
            fontSize={fontSize * 0.72}
            fontWeight="700"
            fill="#115E59"
          >
            {lang === 'en' ? 'Filter Unit' : 'ఫిల్టర్ యూనిట్'}
          </text>
        </g>
      )}

      {/* North Arrow (Top Right) */}
      <g transform={`translate(${maxX - pad * 0.42}, ${minY + pad * 0.45})`}>
        <circle r={fontSize * 1.1} fill="#FFFFFF" stroke="#475569" strokeWidth={strokeThin * 0.8} />
        <polygon
          points={`0,${-fontSize * 0.78} ${-fontSize * 0.36},${fontSize * 0.3} 0,${fontSize * 0.05} ${fontSize * 0.36},${fontSize * 0.3}`}
          fill="#0F172A"
        />
        <text
          y={fontSize * 0.82}
          textAnchor="middle"
          fontSize={fontSize * 0.65}
          fontWeight="700"
          fill="#0F172A"
        >
          {t.step5.northArrow}
        </text>
      </g>

      {/* Metric Scale Bar (Bottom Left) */}
      <g transform={`translate(${minX + pad * 0.25}, ${maxY - pad * 0.26})`}>
        <line x1={0} y1={0} x2={scaleBarMeters} y2={0} stroke="#0F172A" strokeWidth={strokeThick * 0.75} />
        <line x1={0} y1={-fontSize * 0.32} x2={0} y2={fontSize * 0.32} stroke="#0F172A" strokeWidth={strokeThin * 1.2} />
        <line
          x1={scaleBarMeters}
          y1={-fontSize * 0.32}
          x2={scaleBarMeters}
          y2={fontSize * 0.32}
          stroke="#0F172A"
          strokeWidth={strokeThin * 1.2}
        />
        <text x={scaleBarMeters * 0.5} y={-fontSize * 0.48} textAnchor="middle" fontSize={fontSize * 0.72} fontWeight="600" fill="#0F172A">
          {scaleBarMeters} m
        </text>
      </g>
    </svg>
  );
}
