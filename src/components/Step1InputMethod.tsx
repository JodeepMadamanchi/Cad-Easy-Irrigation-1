import { Camera, CheckCircle2, MapPin } from 'lucide-react';
import { getText } from '../i18n/translations';
import type { InputMode, Language } from '../types/irrigation';

interface Step1InputMethodProps {
  lang: Language;
  inputMode: InputMode;
  onSelectMode: (mode: Exclude<InputMode, null>) => void;
}

export function Step1InputMethod({ lang, inputMode, onSelectMode }: Step1InputMethodProps) {
  const t = getText(lang);

  return (
    <section className="space-y-6">
      <div className="max-w-3xl">
        <h1 className="text-2xl font-bold tracking-tight text-[#14231C] sm:text-3xl">
          {t.steps[1].title}
        </h1>
        <p className="mt-2 text-lg text-[#43564D] leading-relaxed">
          {t.step1.intro}
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <button
          type="button"
          onClick={() => onSelectMode('gps')}
          className={`flex h-full flex-col justify-between rounded-xl border-2 p-6 text-left transition-colors cursor-pointer sm:p-8 ${
            inputMode === 'gps'
              ? 'border-[#15803D] bg-[#F0FDF4]'
              : 'border-[#CBD5D0] bg-white hover:border-[#15803D]/60 hover:bg-[#FAFDFB]'
          }`}
        >
          <div>
            <div className="flex items-start justify-between gap-4">
              <div
                className={`flex h-14 w-14 items-center justify-center rounded-xl shrink-0 ${
                  inputMode === 'gps' ? 'bg-[#15803D] text-white' : 'bg-[#EFF6FF] text-[#1D4ED8]'
                }`}
              >
                <MapPin className="h-8 w-8" aria-hidden="true" />
              </div>
              {inputMode === 'gps' && (
                <span className="inline-flex items-center gap-1.5 text-base font-bold text-[#15803D]">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  {t.step1.selected}
                </span>
              )}
            </div>

            <h2 className="mt-5 text-2xl font-bold text-[#14231C]">
              {t.step1.gpsTitle}
            </h2>
            <p className="mt-2 text-base text-[#43564D] leading-relaxed">
              {t.step1.gpsDesc}
            </p>

            <ul className="mt-5 space-y-2.5 border-t border-[#E2E8E5] pt-4 text-base text-[#23382F]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]" aria-hidden="true" />
                <span>{t.step1.gpsPoint1}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]" aria-hidden="true" />
                <span>{t.step1.gpsPoint2}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]" aria-hidden="true" />
                <span>{t.step1.gpsPoint3}</span>
              </li>
            </ul>
          </div>

          <div
            className={`mt-6 flex min-h-[52px] w-full items-center justify-center rounded-lg text-lg font-semibold ${
              inputMode === 'gps'
                ? 'bg-[#15803D] text-white'
                : 'border border-[#CBD5D0] bg-[#F5F8F6] text-[#14231C]'
            }`}
          >
            {inputMode === 'gps' ? t.step1.selected : t.step1.chooseOption}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectMode('sketch')}
          className={`flex h-full flex-col justify-between rounded-xl border-2 p-6 text-left transition-colors cursor-pointer sm:p-8 ${
            inputMode === 'sketch'
              ? 'border-[#15803D] bg-[#F0FDF4]'
              : 'border-[#CBD5D0] bg-white hover:border-[#15803D]/60 hover:bg-[#FAFDFB]'
          }`}
        >
          <div>
            <div className="flex items-start justify-between gap-4">
              <div
                className={`flex h-14 w-14 items-center justify-center rounded-xl shrink-0 ${
                  inputMode === 'sketch' ? 'bg-[#15803D] text-white' : 'bg-[#EFF6FF] text-[#0369A1]'
                }`}
              >
                <Camera className="h-8 w-8" aria-hidden="true" />
              </div>
              {inputMode === 'sketch' && (
                <span className="inline-flex items-center gap-1.5 text-base font-bold text-[#15803D]">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  {t.step1.selected}
                </span>
              )}
            </div>

            <h2 className="mt-5 text-2xl font-bold text-[#14231C]">
              {t.step1.sketchTitle}
            </h2>
            <p className="mt-2 text-base text-[#43564D] leading-relaxed">
              {t.step1.sketchDesc}
            </p>

            <ul className="mt-5 space-y-2.5 border-t border-[#E2E8E5] pt-4 text-base text-[#23382F]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]" aria-hidden="true" />
                <span>{t.step1.sketchPoint1}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]" aria-hidden="true" />
                <span>{t.step1.sketchPoint2}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]" aria-hidden="true" />
                <span>{t.step1.sketchPoint3}</span>
              </li>
            </ul>
          </div>

          <div
            className={`mt-6 flex min-h-[52px] w-full items-center justify-center rounded-lg text-lg font-semibold ${
              inputMode === 'sketch'
                ? 'bg-[#15803D] text-white'
                : 'border border-[#CBD5D0] bg-[#F5F8F6] text-[#14231C]'
            }`}
          >
            {inputMode === 'sketch' ? t.step1.selected : t.step1.chooseOption}
          </div>
        </button>
      </div>
    </section>
  );
}
