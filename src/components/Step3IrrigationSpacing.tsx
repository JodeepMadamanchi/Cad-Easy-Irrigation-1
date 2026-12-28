import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Droplets,
  HelpCircle,
  Pencil,
  Sprout,
  Waves,
} from 'lucide-react';
import { getText } from '../i18n/translations';
import {
  calculatedTracked,
  userTracked,
  type FieldGeometry,
  type InterviewAnswers,
  type IrrigationSystem,
  type Language,
  type SystemSpecs,
  type TrackedNumber,
} from '../types/irrigation';
import { deriveRecommendationsFromInterview } from '../utils/spacingEngine';
import { DecisionInterviewModal } from './DecisionInterviewModal';
import { ProvenanceBadge } from './ProvenanceBadge';

interface Step3IrrigationSpacingProps {
  lang: Language;
  field: FieldGeometry;
  specs: SystemSpecs;
  onChangeSpecs: (next: SystemSpecs) => void;
  interview: InterviewAnswers;
  onChangeInterview: (next: InterviewAnswers) => void;
}

function SystemDiagram({ kind }: { kind: Exclude<IrrigationSystem, null> }) {
  if (kind === 'drip') {
    return (
      <svg viewBox="0 0 120 56" className="h-12 w-24" aria-hidden="true">
        <line x1="8" y1="18" x2="112" y2="18" stroke="#1E3A2F" strokeWidth="3.5" strokeLinecap="round" />
        {[26, 52, 78, 104].map((x) => (
          <g key={x}>
            <circle cx={x} cy={18} r="4" fill="#0369A1" />
            <path d={`M${x} 24 Q${x - 4} 34 ${x} 40 Q${x + 4} 34 ${x} 24`} fill="#38BDF8" />
            <ellipse cx={x} cy={46} rx="8" ry="3.5" fill="#15803D" fillOpacity="0.28" />
          </g>
        ))}
      </svg>
    );
  }
  if (kind === 'micro_sprinkler') {
    return (
      <svg viewBox="0 0 120 56" className="h-12 w-24" aria-hidden="true">
        <line x1="60" y1="48" x2="60" y2="26" stroke="#1E3A2F" strokeWidth="3.5" />
        <rect x="54" y="21" width="12" height="6" rx="2" fill="#0369A1" />
        <path d="M54 24 C36 22, 22 30, 14 44" stroke="#0284C7" strokeWidth="2" strokeDasharray="3 3" fill="none" />
        <path d="M66 24 C84 22, 98 30, 106 44" stroke="#0284C7" strokeWidth="2" strokeDasharray="3 3" fill="none" />
        <ellipse cx="60" cy="46" rx="44" ry="6" fill="#38BDF8" fillOpacity="0.24" stroke="#0284C7" strokeOpacity="0.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 56" className="h-12 w-24" aria-hidden="true">
      <line x1="60" y1="48" x2="60" y2="18" stroke="#1E3A2F" strokeWidth="4" />
      <circle cx="60" cy="15" r="5" fill="#1D4ED8" />
      <path d="M55 15 C32 8, 12 20, 4 42" stroke="#0284C7" strokeWidth="2.2" fill="none" />
      <path d="M65 15 C88 8, 108 20, 116 42" stroke="#0284C7" strokeWidth="2.2" fill="none" />
      <ellipse cx="60" cy="46" rx="54" ry="7" fill="#0284C7" fillOpacity="0.2" stroke="#1D4ED8" strokeOpacity="0.55" />
    </svg>
  );
}

interface TrackedInputRowProps {
  id: string;
  label: string;
  unit: string;
  helper?: string;
  field: TrackedNumber;
  lang: Language;
  step?: string;
  min?: string;
  onChange: (next: TrackedNumber) => void;
  actionButton?: React.ReactNode;
}

function TrackedInputRow({
  id,
  label,
  unit,
  helper,
  field,
  lang,
  step = '0.1',
  min = '0',
  onChange,
  actionButton,
}: TrackedInputRowProps) {
  const t = getText(lang);
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="rounded-xl border border-[#D7E0DC] bg-white p-4 space-y-2.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <label htmlFor={id} className="text-base font-bold text-[#14231C] leading-snug">
          {label}
        </label>
        <ProvenanceBadge kind={field.provenance} lang={lang} />
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <input
          ref={inputRef}
          id={id}
          type="number"
          step={step}
          min={min}
          value={field.raw}
          onChange={(e) => onChange(userTracked(e.target.value))}
          placeholder={t.step3.blankPlaceholder}
          className="font-data min-h-[50px] w-44 rounded-lg border border-[#B8C6BF] bg-[#FBFDFC] px-3.5 text-lg font-semibold text-[#14231C] placeholder:text-[#84958D]"
        />
        <span className="text-base font-medium text-[#43564D]">{unit}</span>
        {actionButton}
      </div>

      {helper && <p className="text-sm text-[#54675E]">{helper}</p>}

      {field.provenance === 'calculated' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#BAE6FD] bg-[#F0F9FF] px-3 py-2 text-[15px] text-[#0C4A6E]">
          <span>
            <strong>{t.step3.whyPrefix}</strong>{' '}
            {lang === 'en' ? field.reasonEn : field.reasonTe}
          </span>
          <button
            type="button"
            onClick={() => {
              inputRef.current?.focus();
              inputRef.current?.select();
            }}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[#7DD3FC] bg-white px-2.5 text-sm font-semibold text-[#0369A1] hover:bg-[#E0F2FE] cursor-pointer whitespace-nowrap"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            {t.step3.overrideBtn}
          </button>
        </div>
      )}
    </div>
  );
}

export function Step3IrrigationSpacing({
  lang,
  field,
  specs,
  onChangeSpecs,
  interview,
  onChangeInterview,
}: Step3IrrigationSpacingProps) {
  const t = getText(lang);
  const [interviewOpen, setInterviewOpen] = useState(false);
  const [justCalculated, setJustCalculated] = useState(false);

  const isSprinkler = specs.systemType === 'micro_sprinkler' || specs.systemType === 'mini_sprinkler';

  const handleSelectSystem = (kind: Exclude<IrrigationSystem, null>) => {
    onChangeSpecs({ ...specs, systemType: kind });
  };

  const handleInterviewSubmit = (answers: InterviewAnswers) => {
    onChangeInterview(answers);
    const activeSystem = specs.systemType ?? 'drip';
    const recs = deriveRecommendationsFromInterview(activeSystem, field, answers);
    onChangeSpecs({
      ...specs,
      systemType: activeSystem,
      ...recs,
    });
    setInterviewOpen(false);
    setJustCalculated(true);
  };

  const handleAlignLongestEdge = () => {
    const deg = Math.round(field.longestEdgeAngleDeg * 10) / 10;
    onChangeSpecs({
      ...specs,
      lateralAngleDeg: calculatedTracked(
        deg,
        1,
        `Aligned parallel to your longest farm edge (${deg}°).`,
        `మీ పొలం పొడవైన వైపుకు (${deg}°) సమాంతరంగా అమర్చబడింది.`,
      ),
    });
  };

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#14231C] sm:text-3xl">
          {t.step3.heading}
        </h1>
        <p className="mt-1.5 max-w-3xl text-lg text-[#43564D]">{t.step3.subHeading}</p>
      </div>

      {/* 1. System Type Selection */}
      <div className="space-y-3">
        <h2 className="text-xl font-bold text-[#14231C]">{t.step3.systemLabel}</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {(
            [
              { kind: 'drip' as const, icon: Droplets },
              { kind: 'micro_sprinkler' as const, icon: Sprout },
              { kind: 'mini_sprinkler' as const, icon: Waves },
            ]
          ).map(({ kind, icon: Icon }) => {
            const active = specs.systemType === kind;
            const info = t.step3.systems[kind];
            return (
              <button
                key={kind}
                type="button"
                onClick={() => handleSelectSystem(kind)}
                className={`flex h-full flex-col items-start justify-between rounded-xl border-2 p-5 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[#15803D] bg-[#F0FDF4]'
                    : 'border-[#CBD5D0] bg-white hover:border-[#15803D]/55'
                }`}
              >
                <div className="w-full">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-lg ${
                        active ? 'bg-[#15803D] text-white' : 'bg-[#EFF6FF] text-[#0369A1]'
                      }`}
                    >
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <SystemDiagram kind={kind} />
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="text-xl font-bold text-[#14231C]">{info.title}</span>
                    {active && <CheckCircle2 className="h-6 w-6 text-[#15803D] shrink-0" aria-hidden="true" />}
                  </div>
                  <p className="mt-1 text-base text-[#34493F]">{info.plain}</p>
                </div>
                <p className="mt-3 border-t border-[#E2E8E5] pt-2.5 text-sm font-medium text-[#54675E] w-full">
                  {info.bestFor}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Prominent Interview-to-Decide Helper */}
      <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5 max-w-2xl">
          <HelpCircle className="mt-0.5 h-7 w-7 shrink-0 text-[#0369A1]" aria-hidden="true" />
          <div>
            <div className="text-lg font-bold text-[#0C4A6E]">{t.step3.helpDecideBtn}</div>
            <p className="mt-0.5 text-base text-[#075985]">{t.step3.helpDecideDesc}</p>
          </div>
        </div>
        <button
          type="button"
          disabled={!specs.systemType}
          onClick={() => setInterviewOpen(true)}
          className="min-h-[52px] shrink-0 rounded-lg bg-[#0369A1] px-5 text-lg font-semibold text-white hover:bg-[#075985] disabled:bg-[#CBD5D0] disabled:text-[#5B6B64] cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
        >
          {t.step3.helpDecideBtn}
        </button>
      </div>

      {justCalculated && (
        <div className="flex items-center gap-2.5 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-base font-medium text-[#14532D]">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-[#15803D]" aria-hidden="true" />
          <span>{t.step3.interviewAppliedNote}</span>
        </div>
      )}

      {/* 2. Direct Input Form (Strictly Blank Initially) */}
      {specs.systemType && (
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-[#14231C]">{t.step3.directFormHeading}</h2>

          <div className="grid gap-4 md:grid-cols-2">
            <TrackedInputRow
              id="row-spacing"
              label={isSprinkler ? t.step3.rowSpacingSprinkler : t.step3.rowSpacingDrip}
              unit={t.step3.unitMeters}
              field={specs.rowSpacingM}
              lang={lang}
              min="0.2"
              onChange={(v) => onChangeSpecs({ ...specs, rowSpacingM: v })}
            />

            <TrackedInputRow
              id="plant-spacing"
              label={isSprinkler ? t.step3.plantSpacingSprinkler : t.step3.plantSpacingDrip}
              unit={t.step3.unitMeters}
              field={specs.plantSpacingM}
              lang={lang}
              min="0.15"
              onChange={(v) => onChangeSpecs({ ...specs, plantSpacingM: v })}
            />

            <TrackedInputRow
              id="emitter-flow"
              label={isSprinkler ? t.step3.emitterFlowSprinkler : t.step3.emitterFlowDrip}
              unit={t.step3.unitLph}
              field={specs.emitterFlowLph}
              lang={lang}
              min="0.5"
              onChange={(v) => onChangeSpecs({ ...specs, emitterFlowLph: v })}
            />

            {isSprinkler && (
              <TrackedInputRow
                id="sprinkler-radius"
                label={t.step3.sprinklerRadius}
                unit={t.step3.unitMeters}
                field={specs.sprinklerRadiusM}
                lang={lang}
                min="0.5"
                onChange={(v) => onChangeSpecs({ ...specs, sprinklerRadiusM: v })}
              />
            )}

            <TrackedInputRow
              id="mainline-dia"
              label={t.step3.mainlineDia}
              unit={t.step3.unitMm}
              field={specs.mainlineDiameterMm}
              lang={lang}
              step="1"
              min="25"
              onChange={(v) => onChangeSpecs({ ...specs, mainlineDiameterMm: v })}
            />

            <TrackedInputRow
              id="submain-dia"
              label={t.step3.submainDia}
              unit={t.step3.unitMm}
              field={specs.submainDiameterMm}
              lang={lang}
              step="1"
              min="25"
              onChange={(v) => onChangeSpecs({ ...specs, submainDiameterMm: v })}
            />

            <TrackedInputRow
              id="lateral-dia"
              label={t.step3.lateralDia}
              unit={t.step3.unitMm}
              field={specs.lateralDiameterMm}
              lang={lang}
              step="1"
              min="12"
              onChange={(v) => onChangeSpecs({ ...specs, lateralDiameterMm: v })}
            />

            <TrackedInputRow
              id="target-zones"
              label={t.step3.targetZones}
              unit={t.step3.unitZones}
              field={specs.targetZones}
              lang={lang}
              step="1"
              min="1"
              onChange={(v) => onChangeSpecs({ ...specs, targetZones: v })}
            />

            <TrackedInputRow
              id="wastage-pct"
              label={t.step3.wastagePct}
              unit={t.step3.unitPct}
              helper={t.step3.wastageHelp}
              field={specs.wastagePct}
              lang={lang}
              step="1"
              min="0"
              onChange={(v) => onChangeSpecs({ ...specs, wastagePct: v })}
            />

            <TrackedInputRow
              id="lateral-angle"
              label={t.step3.lateralAngle}
              unit={t.step3.unitDeg}
              field={specs.lateralAngleDeg}
              lang={lang}
              step="1"
              min="0"
              onChange={(v) => onChangeSpecs({ ...specs, lateralAngleDeg: v })}
              actionButton={
                <button
                  type="button"
                  onClick={handleAlignLongestEdge}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#CBD5D0] bg-[#F4F8F6] px-3 text-sm font-semibold text-[#14231C] hover:bg-[#E7EFEA] cursor-pointer whitespace-nowrap"
                >
                  <Compass className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
                  {t.step3.alignLongestEdge} ({field.longestEdgeAngleDeg.toFixed(0)}°)
                </button>
              }
            />
          </div>
        </div>
      )}

      {interviewOpen && (
        <DecisionInterviewModal
          lang={lang}
          initialAnswers={interview}
          onClose={() => setInterviewOpen(false)}
          onSubmit={handleInterviewSubmit}
        />
      )}
    </section>
  );
}
