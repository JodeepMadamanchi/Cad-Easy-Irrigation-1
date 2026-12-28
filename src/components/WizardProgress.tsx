import { Check } from 'lucide-react';
import { getText } from '../i18n/translations';
import type { Language } from '../types/irrigation';

interface WizardProgressProps {
  lang: Language;
  currentStep: number;
  maxUnlockedStep: number;
  onSelectStep: (step: number) => void;
}

export function WizardProgress({
  lang,
  currentStep,
  maxUnlockedStep,
  onSelectStep,
}: WizardProgressProps) {
  const t = getText(lang);
  const steps = [1, 2, 3, 4, 5] as const;

  return (
    <nav aria-label="Steps" className="no-print border-b border-[#D7E0DC] bg-[#FBFDFC]">
      <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6">
        <div className="grid grid-cols-5 gap-2">
          {steps.map((step) => {
            const isActive = step === currentStep;
            const isDone = step < currentStep || step < maxUnlockedStep;
            const canClick = step <= maxUnlockedStep;

            return (
              <button
                key={step}
                type="button"
                disabled={!canClick}
                onClick={() => canClick && onSelectStep(step)}
                className={`flex min-h-[54px] flex-col items-center justify-center rounded-lg border px-2 py-2 text-center transition-colors sm:flex-row sm:justify-start sm:gap-2.5 sm:px-3 ${
                  isActive
                    ? 'border-[#15803D] bg-[#EAF5EE] text-[#14532D]'
                    : isDone && canClick
                      ? 'border-[#CBD5D0] bg-white text-[#1E3A2F] hover:bg-[#F1F6F3] cursor-pointer'
                      : 'border-[#E2E8E5] bg-[#F5F7F6] text-[#6B7C74] cursor-not-allowed'
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold font-data ${
                    isActive
                      ? 'bg-[#15803D] text-white'
                      : isDone && canClick
                        ? 'bg-[#15803D]/15 text-[#15803D]'
                        : 'bg-[#DDE4E0] text-[#5B6B64]'
                  }`}
                >
                  {isDone && !isActive ? <Check className="h-4 w-4" aria-hidden="true" /> : step}
                </span>
                <span className="hidden text-left text-[15px] font-semibold leading-tight lg:inline">
                  {t.steps[step].short}
                </span>
                <span className="mt-1 text-xs font-semibold leading-tight lg:hidden">
                  {t.stepLabel} {step}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#E1E8E4]">
          <div
            className="h-full rounded-full bg-[#15803D] transition-[width] duration-200"
            style={{ width: `${(currentStep / 5) * 100}%` }}
          />
        </div>
      </div>
    </nav>
  );
}
