import { useState } from 'react';
import { AlertCircle, Calculator, Droplets, MapPin, Sprout, X } from 'lucide-react';
import { getText } from '../i18n/translations';
import type {
  CropOption,
  InterviewAnswers,
  Language,
  SalinityOption,
  SlopeOption,
  SoilOption,
  WindOption,
} from '../types/irrigation';

interface DecisionInterviewModalProps {
  lang: Language;
  initialAnswers: InterviewAnswers;
  onClose: () => void;
  onSubmit: (answers: InterviewAnswers) => void;
}

const CROP_KEYS: Exclude<CropOption, ''>[] = [
  'mango',
  'coconut',
  'banana',
  'cotton',
  'chilli',
  'vegetables',
  'groundnut',
  'custom',
];

const SOIL_KEYS: Exclude<SoilOption, ''>[] = ['sandy', 'loamy', 'clay', 'black_cotton'];

export function DecisionInterviewModal({
  lang,
  initialAnswers,
  onClose,
  onSubmit,
}: DecisionInterviewModalProps) {
  const t = getText(lang);
  const [answers, setAnswers] = useState<InterviewAnswers>({ ...initialAnswers });

  const missing: string[] = [];
  if (!answers.cropType) missing.push(t.interview.needCrop);
  if (answers.cropType === 'custom' && !answers.customCrop.trim()) {
    missing.push(lang === 'en' ? 'Type your custom crop name' : 'మీ పంట పేరు రాయండి');
  }
  if (!answers.soilType) missing.push(t.interview.needSoil);
  if (!answers.slope) missing.push(t.interview.needSlope);
  if (!answers.windExposure) missing.push(t.interview.needWind);
  if (!answers.salinity) missing.push(t.interview.needSalinity);
  const hasYield = Number(answers.borewellYieldLph.trim()) > 0;
  const hasHp = Number(answers.pumpHp.trim()) > 0;
  if (!hasYield && !hasHp) missing.push(t.interview.needPumpInfo);

  const canSubmit = missing.length === 0;

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[#CBD5D0] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E8E5] px-6 py-4">
          <div>
            <h2 className="text-2xl font-bold text-[#14231C]">{t.interview.title}</h2>
            <p className="mt-1 text-base text-[#4A5D54]">{t.interview.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.interview.cancelBtn}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#CBD5D0] bg-white text-[#14231C] hover:bg-[#F2F6F4] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-7">
          {/* 1. Crop Type */}
          <div className="space-y-3">
            <h3 className="flex items-center gap-2 text-lg font-bold text-[#14231C]">
              <Sprout className="h-5 w-5 text-[#15803D]" aria-hidden="true" />
              {t.interview.cropLabel}
            </h3>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {CROP_KEYS.map((crop) => {
                const active = answers.cropType === crop;
                return (
                  <button
                    key={crop}
                    type="button"
                    onClick={() => setAnswers({ ...answers, cropType: crop })}
                    className={`min-h-[50px] rounded-lg border-2 px-3 text-base font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'border-[#15803D] bg-[#F0FDF4] text-[#14532D]'
                        : 'border-[#CBD5D0] bg-white text-[#1E3A2F] hover:bg-[#F5F8F6]'
                    }`}
                  >
                    {t.interview.crops[crop]}
                  </button>
                );
              })}
            </div>
            {answers.cropType === 'custom' && (
              <input
                type="text"
                value={answers.customCrop}
                onChange={(e) => setAnswers({ ...answers, customCrop: e.target.value })}
                placeholder={t.interview.customCropPlaceholder}
                className="min-h-[48px] w-full rounded-lg border border-[#B8C6BF] px-3.5 text-base text-[#14231C]"
              />
            )}
          </div>

          {/* 2. Soil Type */}
          <div className="space-y-3 border-t border-[#E6ECE9] pt-5">
            <h3 className="text-lg font-bold text-[#14231C]">{t.interview.soilLabel}</h3>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {SOIL_KEYS.map((soil) => {
                const active = answers.soilType === soil;
                return (
                  <button
                    key={soil}
                    type="button"
                    onClick={() => setAnswers({ ...answers, soilType: soil })}
                    className={`min-h-[54px] rounded-lg border-2 px-4 text-left text-base font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'border-[#15803D] bg-[#F0FDF4] text-[#14532D]'
                        : 'border-[#CBD5D0] bg-white text-[#1E3A2F] hover:bg-[#F5F8F6]'
                    }`}
                  >
                    {t.interview.soils[soil]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Location & Field Background */}
          <div className="space-y-4 border-t border-[#E6ECE9] pt-5">
            <h3 className="flex items-center gap-2 text-lg font-bold text-[#14231C]">
              <MapPin className="h-5 w-5 text-[#0369A1]" aria-hidden="true" />
              {t.interview.locationLabel}
            </h3>

            <input
              type="text"
              value={answers.locationText}
              onChange={(e) => setAnswers({ ...answers, locationText: e.target.value })}
              placeholder={t.interview.villagePlaceholder}
              className="min-h-[48px] w-full rounded-lg border border-[#B8C6BF] px-3.5 text-base text-[#14231C]"
            />

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label className="block text-base font-semibold text-[#1E3A2F]">
                  {t.interview.slopeLabel}
                </label>
                <select
                  value={answers.slope}
                  onChange={(e) => setAnswers({ ...answers, slope: e.target.value as SlopeOption })}
                  className="min-h-[48px] w-full rounded-lg border border-[#B8C6BF] bg-white px-3 text-base text-[#14231C]"
                >
                  <option value="">{lang === 'en' ? 'Select...' : 'ఎంచుకోండి...'}</option>
                  <option value="flat">{t.interview.slopeOptions.flat}</option>
                  <option value="gentle">{t.interview.slopeOptions.gentle}</option>
                  <option value="moderate">{t.interview.slopeOptions.moderate}</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-base font-semibold text-[#1E3A2F]">
                  {t.interview.windLabel}
                </label>
                <select
                  value={answers.windExposure}
                  onChange={(e) =>
                    setAnswers({ ...answers, windExposure: e.target.value as WindOption })
                  }
                  className="min-h-[48px] w-full rounded-lg border border-[#B8C6BF] bg-white px-3 text-base text-[#14231C]"
                >
                  <option value="">{lang === 'en' ? 'Select...' : 'ఎంచుకోండి...'}</option>
                  <option value="low">{t.interview.windOptions.low}</option>
                  <option value="medium">{t.interview.windOptions.medium}</option>
                  <option value="high">{t.interview.windOptions.high}</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-base font-semibold text-[#1E3A2F]">
                  {t.interview.salinityLabel}
                </label>
                <select
                  value={answers.salinity}
                  onChange={(e) =>
                    setAnswers({ ...answers, salinity: e.target.value as SalinityOption })
                  }
                  className="min-h-[48px] w-full rounded-lg border border-[#B8C6BF] bg-white px-3 text-base text-[#14231C]"
                >
                  <option value="">{lang === 'en' ? 'Select...' : 'ఎంచుకోండి...'}</option>
                  <option value="normal">{t.interview.salinityOptions.normal}</option>
                  <option value="moderate">{t.interview.salinityOptions.moderate}</option>
                  <option value="high">{t.interview.salinityOptions.high}</option>
                </select>
              </div>
            </div>
          </div>

          {/* 4. Water Source & Pump Capacity */}
          <div className="space-y-4 border-t border-[#E6ECE9] pt-5">
            <h3 className="flex items-center gap-2 text-lg font-bold text-[#14231C]">
              <Droplets className="h-5 w-5 text-[#1D4ED8]" aria-hidden="true" />
              {t.interview.waterLabel}
            </h3>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-base font-semibold text-[#1E3A2F]">
                  {t.interview.yieldLabel}
                </label>
                <input
                  type="number"
                  min="100"
                  value={answers.borewellYieldLph}
                  onChange={(e) => setAnswers({ ...answers, borewellYieldLph: e.target.value })}
                  placeholder={t.step3.blankPlaceholder}
                  className="font-data min-h-[48px] w-full rounded-lg border border-[#B8C6BF] px-3.5 text-base text-[#14231C]"
                />
                <p className="text-sm text-[#54675E]">{t.interview.yieldHint}</p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-base font-semibold text-[#1E3A2F]">
                  {t.interview.hpLabel}
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  value={answers.pumpHp}
                  onChange={(e) => setAnswers({ ...answers, pumpHp: e.target.value })}
                  placeholder={t.step3.blankPlaceholder}
                  className="font-data min-h-[48px] w-full rounded-lg border border-[#B8C6BF] px-3.5 text-base text-[#14231C]"
                />
              </div>
            </div>

            <div className="max-w-xs space-y-1.5">
              <label className="block text-base font-semibold text-[#1E3A2F]">
                {t.interview.pressureLabel}
              </label>
              <input
                type="number"
                step="0.1"
                min="0.2"
                value={answers.availablePressureBar}
                onChange={(e) =>
                  setAnswers({ ...answers, availablePressureBar: e.target.value })
                }
                placeholder={t.step3.blankPlaceholder}
                className="font-data min-h-[48px] w-full rounded-lg border border-[#B8C6BF] px-3.5 text-base text-[#14231C]"
              />
              <p className="text-sm text-[#54675E]">{t.interview.pressureHint}</p>
            </div>
          </div>

          {!canSubmit && (
            <div className="rounded-lg border border-[#F5D08A] bg-[#FFFBEB] p-3.5 text-[15px] text-[#78350F]">
              <div className="flex items-center gap-2 font-bold">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                {t.interview.missingTitle}
              </div>
              <ul className="mt-1.5 list-disc pl-6 space-y-0.5">
                {missing.map((m, idx) => (
                  <li key={idx}>{m}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#E2E8E5] bg-[#FBFDFC] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[50px] rounded-lg border border-[#CBD5D0] bg-white px-5 text-base font-semibold text-[#14231C] hover:bg-[#F2F6F4] cursor-pointer"
          >
            {t.interview.cancelBtn}
          </button>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => canSubmit && onSubmit(answers)}
            className="min-h-[50px] inline-flex items-center gap-2 rounded-lg bg-[#15803D] px-6 text-lg font-semibold text-white hover:bg-[#166534] disabled:bg-[#CBD5D0] disabled:text-[#5B6B64] cursor-pointer disabled:cursor-not-allowed"
          >
            <Calculator className="h-5 w-5" aria-hidden="true" />
            {t.interview.applyBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
