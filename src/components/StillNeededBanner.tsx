import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { getText } from '../i18n/translations';
import type { ChecklistItem, Language } from '../types/irrigation';

interface StillNeededBannerProps {
  lang: Language;
  missing: ChecklistItem[];
}

export function StillNeededBanner({ lang, missing }: StillNeededBannerProps) {
  const t = getText(lang);

  if (missing.length === 0) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-base font-medium text-[#14532D]">
        <CheckCircle2 className="h-5 w-5 shrink-0 text-[#15803D]" aria-hidden="true" />
        <span>{t.stillNeededAllGood}</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="rounded-lg border border-[#F5D08A] bg-[#FFFBEB] px-4 py-3.5 text-[#78350F]"
    >
      <div className="flex items-center gap-2.5 text-base font-bold">
        <AlertCircle className="h-5 w-5 shrink-0 text-[#B45309]" aria-hidden="true" />
        <span>
          {t.stillNeededTitle} ({missing.length})
        </span>
      </div>
      <ul className="mt-2 grid gap-1.5 pl-7 text-base list-disc sm:grid-cols-2">
        {missing.map((item) => (
          <li key={item.id} className="leading-snug">
            {lang === 'en' ? item.labelEn : item.labelTe}
          </li>
        ))}
      </ul>
    </div>
  );
}
