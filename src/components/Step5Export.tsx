import { useState } from 'react';
import { CheckCircle2, Download, FileCode2, Printer } from 'lucide-react';
import { getText } from '../i18n/translations';
import type {
  FieldGeometry,
  InterviewAnswers,
  IrrigationPlan,
  Language,
  SystemSpecs,
} from '../types/irrigation';
import { buildDxfString, triggerDxfDownload } from '../utils/dxfExporter';
import { CadBlueprintSvg } from './CadBlueprintSvg';

interface Step5ExportProps {
  lang: Language;
  field: FieldGeometry;
  specs: SystemSpecs;
  plan: IrrigationPlan;
  interview: InterviewAnswers;
  canExport: boolean;
}

export function Step5Export({ lang, field, specs, plan, interview, canExport }: Step5ExportProps) {
  const t = getText(lang);
  const [dxfDownloaded, setDxfDownloaded] = useState(false);

  // Strictly blank optional title-block inputs (zero fake farmer names!)
  const [farmerName, setFarmerName] = useState('');
  const [villageName, setVillageName] = useState(interview.locationText || '');

  const handleDownloadDxf = () => {
    if (!canExport) return;
    const dxfContent = buildDxfString(field, specs, plan);
    triggerDxfDownload(dxfContent, `jalrekha-${specs.systemType || 'irrigation'}-plan.dxf`);
    setDxfDownloaded(true);
  };

  const handlePrintPdf = () => {
    if (!canExport) return;
    window.print();
  };

  const systemLabel = specs.systemType ? t.step3.systems[specs.systemType].title : '';
  const todayStr = new Date().toLocaleDateString();
  const maxZoneM3Hr = plan.maxZoneFlowLph / 1000;
  const totalSysM3Hr = plan.totalSystemFlowLph / 1000;

  return (
    <section className="space-y-6">
      {/* Screen controls (hidden in print) */}
      <div className="no-print space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#14231C] sm:text-3xl">
            {t.step5.heading}
          </h1>
          <p className="mt-1.5 max-w-3xl text-lg text-[#43564D]">{t.step5.sub}</p>
        </div>

        {/* Optional Print Title Block Fields */}
        <div className="rounded-xl border border-[#CBD5D0] bg-white p-5">
          <h2 className="text-base font-bold text-[#14231C]">
            {lang === 'en'
              ? 'Title Block Details for Printed A4 Sheet (Optional)'
              : 'A4 ప్రింట్ షీట్ కోసం వివరాలు (ఐచ్ఛికం)'}
          </h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="farmer-name" className="block text-sm font-semibold text-[#2C3E35]">
                {lang === 'en' ? 'Farmer Name' : 'రైతు పేరు'}
              </label>
              <input
                id="farmer-name"
                type="text"
                value={farmerName}
                onChange={(e) => setFarmerName(e.target.value)}
                placeholder={lang === 'en' ? 'Leave blank or type farmer name' : 'రైతు పేరు రాయండి'}
                className="min-h-[46px] w-full rounded-lg border border-[#B8C6BF] px-3 text-base text-[#14231C]"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="village-name" className="block text-sm font-semibold text-[#2C3E35]">
                {lang === 'en' ? 'Village / Mandal / District' : 'గ్రామం / మండలం / జిల్లా'}
              </label>
              <input
                id="village-name"
                type="text"
                value={villageName}
                onChange={(e) => setVillageName(e.target.value)}
                placeholder={lang === 'en' ? 'Leave blank or type village' : 'గ్రామం పేరు రాయండి'}
                className="min-h-[46px] w-full rounded-lg border border-[#B8C6BF] px-3 text-base text-[#14231C]"
              />
            </div>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="flex flex-col justify-between rounded-xl border border-[#CBD5D0] bg-white p-6 space-y-4">
            <div className="space-y-2">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F0FDF4] text-[#15803D]">
                <Printer className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-xl font-bold text-[#14231C]">{t.step5.printBtn}</h2>
              <p className="text-base text-[#4A5D54]">{t.step5.printDesc}</p>
            </div>
            <button
              type="button"
              disabled={!canExport}
              onClick={handlePrintPdf}
              className="min-h-[54px] inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#15803D] px-6 text-lg font-semibold text-white hover:bg-[#166534] disabled:bg-[#CBD5D0] disabled:text-[#5B6B64] cursor-pointer disabled:cursor-not-allowed"
            >
              <Printer className="h-5 w-5" aria-hidden="true" />
              {t.step5.printBtn}
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-[#CBD5D0] bg-white p-6 space-y-4">
            <div className="space-y-2">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
                <FileCode2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-xl font-bold text-[#14231C]">{t.step5.dxfBtn}</h2>
              <p className="text-base text-[#4A5D54]">{t.step5.dxfDesc}</p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                disabled={!canExport}
                onClick={handleDownloadDxf}
                className="min-h-[54px] inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-6 text-lg font-semibold text-white hover:bg-[#1E40AF] disabled:bg-[#CBD5D0] disabled:text-[#5B6B64] cursor-pointer disabled:cursor-not-allowed"
              >
                <Download className="h-5 w-5" aria-hidden="true" />
                {t.step5.dxfBtn}
              </button>
              {dxfDownloaded && (
                <p className="flex items-center gap-1.5 text-sm font-semibold text-[#15803D]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {t.step5.dxfDone}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="text-base font-bold text-[#43564D]">{t.step5.previewLabel}</div>
      </div>

      {/* Landscape A4 Print Sheet — Page 1: Blueprint + Title Block + Legend */}
      <div className="print-only-sheet rounded-xl border border-[#CBD5D0] bg-white p-6 shadow-sm space-y-4">
        {/* Title Block */}
        <div className="grid gap-3 border-2 border-[#14231C] p-3 sm:grid-cols-12 items-center">
          <div className="sm:col-span-5 space-y-0.5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#15803D]">
              {t.step5.preparedBy}
            </div>
            <h2 className="text-xl font-bold text-[#14231C] leading-tight">{t.step5.sheetTitle}</h2>
            <div className="text-xs text-[#4A5D54]">
              {field.source === 'gps' ? t.step5.inputSourceGps : t.step5.inputSourceSketch}
            </div>
          </div>

          <div className="sm:col-span-4 border-t sm:border-t-0 sm:border-x border-[#CBD5D0] pt-2 sm:pt-0 sm:px-3 text-sm space-y-0.5">
            <div>
              <span className="text-[#4A5D54]">{lang === 'en' ? 'Farmer:' : 'రైతు:'}</span>{' '}
              <span className="font-bold text-[#14231C]">{farmerName.trim() || '—'}</span>
            </div>
            <div>
              <span className="text-[#4A5D54]">{lang === 'en' ? 'Village:' : 'గ్రామం:'}</span>{' '}
              <span className="font-bold text-[#14231C]">{villageName.trim() || '—'}</span>
            </div>
            <div>
              <span className="text-[#4A5D54]">{lang === 'en' ? 'Date:' : 'తేదీ:'}</span>{' '}
              <span className="font-data font-semibold text-[#14231C]">{todayStr}</span>
            </div>
          </div>

          <div className="sm:col-span-3 text-left sm:text-right text-sm font-data space-y-0.5">
            <div className="font-bold text-[#15803D]">{systemLabel}</div>
            <div className="font-bold text-[#14231C]">
              {field.areaAcres.toFixed(3)} ac ({field.areaGuntas.toFixed(1)} gt)
            </div>
            <div className="text-xs text-[#4A5D54]">
              {field.areaHectares.toFixed(3)} ha · {Math.round(field.areaSqM).toLocaleString()} m²
            </div>
          </div>
        </div>

        {/* Drawing + Legend & Key Specs */}
        <div className="grid gap-4 lg:grid-cols-12 items-start">
          <div className="lg:col-span-8 border border-[#94A3B8] rounded-md overflow-hidden bg-white h-[390px]">
            <CadBlueprintSvg field={field} plan={plan} lang={lang} printMode className="h-full w-full" />
          </div>

          <div className="lg:col-span-4 space-y-4">
            {/* Field & Hydraulic Summary */}
            <div>
              <h3 className="text-sm font-bold text-[#14231C] border-b border-[#94A3B8] pb-1">
                {t.step5.fieldSpecs}
              </h3>
              <dl className="divide-y divide-[#E6ECE9] text-xs">
                <div className="flex justify-between py-1">
                  <dt className="text-[#4A5D54]">{t.step2.perimeter}</dt>
                  <dd className="font-data font-semibold">{field.perimeterM.toFixed(1)} m</dd>
                </div>
                <div className="flex justify-between py-1">
                  <dt className="text-[#4A5D54]">
                    {specs.systemType === 'drip'
                      ? lang === 'en' ? 'Row × Plant' : 'వరుస × మొక్క'
                      : lang === 'en' ? 'Grid X × Y' : 'గ్రిడ్ X × Y'}
                  </dt>
                  <dd className="font-data font-semibold">
                    {specs.rowSpacingM.value} m × {specs.plantSpacingM.value} m
                  </dd>
                </div>
                <div className="flex justify-between py-1">
                  <dt className="text-[#4A5D54]">
                    {lang === 'en' ? 'Discharge (LPH)' : 'నీటి ప్రవాహం (LPH)'}
                  </dt>
                  <dd className="font-data font-semibold">{specs.emitterFlowLph.value} LPH</dd>
                </div>
                <div className="flex justify-between py-1">
                  <dt className="text-[#4A5D54]">
                    {lang === 'en' ? 'Pipes (Main / Sub / Lat)' : 'పైపులు (మెయిన్ / సబ్ / లేట్)'}
                  </dt>
                  <dd className="font-data font-semibold">
                    {specs.mainlineDiameterMm.value} / {specs.submainDiameterMm.value} /{' '}
                    {specs.lateralDiameterMm.value} mm
                  </dd>
                </div>
                <div className="flex justify-between py-1">
                  <dt className="text-[#4A5D54]">{t.step4.summaryZones}</dt>
                  <dd className="font-data font-semibold">{plan.zones.length}</dd>
                </div>
                <div className="flex justify-between py-1">
                  <dt className="text-[#4A5D54]">
                    {lang === 'en' ? 'Peak Zone Flow' : 'గరిష్ట జోన్ ప్రవాహం'}
                  </dt>
                  <dd className="font-data font-semibold text-[#1D4ED8]">
                    {Math.round(plan.maxZoneFlowLph).toLocaleString()} LPH ({maxZoneM3Hr.toFixed(2)} m³/hr)
                  </dd>
                </div>
                <div className="flex justify-between py-1">
                  <dt className="text-[#4A5D54]">
                    {lang === 'en' ? 'Total System Flow' : 'మొత్తం సిస్టమ్ ప్రవాహం'}
                  </dt>
                  <dd className="font-data font-semibold">
                    {Math.round(plan.totalSystemFlowLph).toLocaleString()} LPH ({totalSysM3Hr.toFixed(2)} m³/hr)
                  </dd>
                </div>
                <div className="flex justify-between py-1">
                  <dt className="text-[#4A5D54]">{t.step4.varianceLabel}</dt>
                  <dd className="font-data font-semibold">{plan.pressureVariancePct.toFixed(1)}%</dd>
                </div>
              </dl>
            </div>

            {/* Color Legend */}
            <div>
              <h3 className="text-sm font-bold text-[#14231C] border-b border-[#94A3B8] pb-1">
                {lang === 'en' ? 'Color Legend' : 'రంగుల వివరణ'}
              </h3>
              <ul className="mt-1.5 space-y-1 text-xs text-[#1E3A2F]">
                <li className="flex items-center gap-2">
                  <span className="h-2.5 w-6 rounded-sm bg-[#1D4ED8]" />
                  {t.step4.legendMainline}
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-2.5 w-6 rounded-sm bg-[#15803D]" />
                  {t.step4.legendSubmain}
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-6 rounded-sm bg-[#0F766E]" />
                  {t.step4.legendLateral}
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-[#6D28D9]" />
                  {t.step4.legendValve}
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full border-2 border-[#15803D] bg-white" />
                  {t.step4.legendFlush}
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-[#1D4ED8]" />
                  {t.step4.legendBorewell}
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-sm bg-[#0F766E]" />
                  {t.step4.legendMainhead}
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full border border-[#B91C1C] bg-[#FEE2E2]" />
                  {lang === 'en' ? 'Obstacle Keep-Clear Zone' : 'తప్పించుకోవాల్సిన అడ్డంకి'}
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Page 2 in print: Complete BOQ Table with 6m sticks, coils, and flow summary */}
        <div className="print-page-break pt-2 space-y-4">
          <div className="flex items-baseline justify-between border-b-2 border-[#14231C] pb-2">
            <h3 className="text-lg font-bold text-[#14231C]">{t.step4.boqHeading}</h3>
            <div className="font-data text-xs text-[#4A5D54]">
              {farmerName.trim() ? `${farmerName.trim()} · ` : ''}
              {villageName.trim() ? `${villageName.trim()} · ` : ''}
              {field.areaAcres.toFixed(3)} ac · {todayStr}
            </div>
          </div>

          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-y border-[#94A3B8] bg-[#F4F8F6] font-bold">
                <th className="px-2 py-2">{t.step4.boqColItem}</th>
                <th className="px-2 py-2">{t.step4.boqColSpec}</th>
                <th className="px-2 py-2 text-right">{t.step4.boqColBase}</th>
                <th className="px-2 py-2 text-right">{t.step4.boqColWastage}</th>
                <th className="px-2 py-2 text-right">{t.step4.boqColFinal}</th>
                <th className="px-2 py-2 text-right">
                  {lang === 'en' ? 'Pipes / Coils' : 'పైపులు / కాయిల్స్'}
                </th>
                <th className="px-2 py-2">{t.step4.boqColSource}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8E5]">
              {plan.boq.map((item) => (
                <tr key={item.id}>
                  <td className="px-2 py-1.5 font-medium text-[#14231C]">
                    {lang === 'en' ? item.nameEn : item.nameTe}
                  </td>
                  <td className="font-data px-2 py-1.5">{item.specText}</td>
                  <td className="font-data px-2 py-1.5 text-right">
                    {item.baseQty.toLocaleString()} {lang === 'en' ? item.unitEn : item.unitTe}
                  </td>
                  <td className="font-data px-2 py-1.5 text-right">{item.wastagePct}%</td>
                  <td className="font-data px-2 py-1.5 text-right font-bold">
                    {item.finalQty.toLocaleString()} {lang === 'en' ? item.unitEn : item.unitTe}
                  </td>
                  <td className="font-data px-2 py-1.5 text-right font-semibold text-[#0369A1]">
                    {item.packLabelEn
                      ? lang === 'en'
                        ? item.packLabelEn
                        : item.packLabelTe
                      : '—'}
                  </td>
                  <td className="px-2 py-1.5">
                    {item.provenance === 'user' ? t.step3.provUser : t.step3.provCalc}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Zone Flow Breakdown (LPH & m³/hr) */}
          <div className="pt-2">
            <h4 className="mb-1.5 text-sm font-bold text-[#14231C]">
              {lang === 'en'
                ? 'Zone-by-Zone Flow Summary (LPH & m³/hr)'
                : 'జోన్ల వారీగా నీటి ప్రవాహం (LPH & m³/hr)'}
            </h4>
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-y border-[#94A3B8] bg-[#F4F8F6] font-bold">
                  <th className="px-2 py-1.5">{t.step4.zoneCol}</th>
                  <th className="px-2 py-1.5 text-right">{t.step4.areaCol}</th>
                  <th className="px-2 py-1.5 text-right">{t.step4.lateralsCol}</th>
                  <th className="px-2 py-1.5 text-right">{t.step4.emittersCol}</th>
                  <th className="px-2 py-1.5 text-right">LPH</th>
                  <th className="px-2 py-1.5 text-right">m³/hr</th>
                  <th className="px-2 py-1.5 text-right">{t.step4.lossCol}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8E5]">
                {plan.zones.map((z) => (
                  <tr key={z.index}>
                    <td className="px-2 py-1 font-semibold">{lang === 'en' ? z.nameEn : z.nameTe}</td>
                    <td className="font-data px-2 py-1 text-right">{z.areaAcres.toFixed(2)} ac</td>
                    <td className="font-data px-2 py-1 text-right">{z.lateralCount}</td>
                    <td className="font-data px-2 py-1 text-right">{z.emitterCount.toLocaleString()}</td>
                    <td className="font-data px-2 py-1 text-right font-semibold">
                      {Math.round(z.zoneFlowLph).toLocaleString()}
                    </td>
                    <td className="font-data px-2 py-1 text-right font-semibold">
                      {(z.zoneFlowLph / 1000).toFixed(2)}
                    </td>
                    <td className="font-data px-2 py-1 text-right">{z.totalHeadLossBar.toFixed(3)} bar</td>
                  </tr>
                ))}
                <tr className="border-t-2 border-[#14231C] bg-[#F4F8F6] font-bold">
                  <td className="px-2 py-1.5">{lang === 'en' ? 'Total All Zones' : 'మొత్తం అన్ని జోన్లు'}</td>
                  <td className="font-data px-2 py-1.5 text-right">{field.areaAcres.toFixed(2)} ac</td>
                  <td className="font-data px-2 py-1.5 text-right">{plan.totalLateralCount}</td>
                  <td className="font-data px-2 py-1.5 text-right">{plan.totalEmitters.toLocaleString()}</td>
                  <td className="font-data px-2 py-1.5 text-right">
                    {Math.round(plan.totalSystemFlowLph).toLocaleString()}
                  </td>
                  <td className="font-data px-2 py-1.5 text-right">{totalSysM3Hr.toFixed(2)}</td>
                  <td className="font-data px-2 py-1.5 text-right">Δ {plan.pressureVariancePct.toFixed(1)}%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
