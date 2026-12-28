import { Calculator, CircleAlert, UserCheck } from 'lucide-react';
import { getText } from '../i18n/translations';
import type { Language, ProvenanceKind } from '../types/irrigation';

interface ProvenanceBadgeProps {
  kind: ProvenanceKind;
  lang: Language;
}

export function ProvenanceBadge({ kind, lang }: ProvenanceBadgeProps) {
  const t = getText(lang);

  if (kind === 'user') {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#15803D] whitespace-nowrap">
        <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
        {t.step3.provUser}
      </span>
    );
  }

  if (kind === 'calculated') {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0369A1] whitespace-nowrap">
        <Calculator className="h-4 w-4 shrink-0" aria-hidden="true" />
        {t.step3.provCalc}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#B45309] whitespace-nowrap">
      <CircleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
      {t.step3.provMissing}
    </span>
  );
}
