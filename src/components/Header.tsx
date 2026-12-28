import { Droplets, Globe } from 'lucide-react';
import { getText } from '../i18n/translations';
import type { Language } from '../types/irrigation';

interface HeaderProps {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  currentStep: number;
}

export function Header({ lang, onChangeLang, currentStep }: HeaderProps) {
  const t = getText(lang);
  const stepInfo = t.steps[currentStep as 1 | 2 | 3 | 4 | 5];

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[#D7E0DC] bg-white">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3 shrink-0">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#15803D] text-white shrink-0">
            <Droplets className="h-6 w-6" aria-hidden="true" />
          </div>
          <span className="text-xl font-bold tracking-tight text-[#14231C] whitespace-nowrap">
            {t.brand}
          </span>
        </div>

        <div className="hidden md:flex items-center gap-2 text-base font-medium text-[#43564D] whitespace-nowrap">
          <span>
            {t.stepLabel} {currentStep} {t.ofLabel} 5
          </span>
          <span aria-hidden="true">·</span>
          <span className="text-[#14231C]">{stepInfo.short}</span>
        </div>

        <div
          role="group"
          aria-label="Language"
          className="flex items-center gap-1 rounded-lg border border-[#CBD5D0] bg-[#F2F6F4] p-1 shrink-0"
        >
          <Globe className="ml-1.5 mr-1 hidden h-4 w-4 text-[#43564D] sm:block" aria-hidden="true" />
          <button
            type="button"
            onClick={() => onChangeLang('en')}
            className={`min-h-[40px] rounded-md px-3.5 text-base font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              lang === 'en'
                ? 'bg-[#15803D] text-white'
                : 'text-[#2C3E35] hover:bg-white'
            }`}
          >
            {t.langEn}
          </button>
          <button
            type="button"
            onClick={() => onChangeLang('te')}
            className={`min-h-[40px] rounded-md px-3.5 text-base font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              lang === 'te'
                ? 'bg-[#15803D] text-white'
                : 'text-[#2C3E35] hover:bg-white'
            }`}
          >
            {t.langTe}
          </button>
        </div>
      </div>
    </header>
  );
}
