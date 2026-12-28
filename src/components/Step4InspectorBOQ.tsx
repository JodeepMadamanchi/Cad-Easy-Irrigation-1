import { useState } from 'react';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  ClipboardList,
  Layers,
  Map as MapIcon,
} from 'lucide-react';
import { getText } from '../i18n/translations';
import type {
  FieldGeometry,
  InterviewAnswers,
  IrrigationPlan,
  Language,
  LatLng,
  SystemSpecs,
} from '../types/irrigation';
import { CadBlueprintSvg } from './CadBlueprintSvg';
import { LeafletFieldMap } from './LeafletFieldMap';
import { ProvenanceBadge } from './ProvenanceBadge';
import { ThreeFieldInspector } from './ThreeFieldInspector';

interface Step4InspectorBOQProps {
  lang: Language;
  field: FieldGeometry;
  specs: SystemSpecs;
  plan: IrrigationPlan;
  interview: InterviewAnswers;
  gpsCorners: LatLng[];
  gpsBorewell: LatLng | null;
  gpsMainhead: LatLng | null;
  gpsObstacles: Array<{ id: string; label: string; latLng: LatLng; radiusM: number }>;
}

export function Step4InspectorBOQ({
  lang,
  field,
  specs,
  plan,
  interview,
  gpsCorners,
  gpsBorewell,
  gpsMainhead,
  gpsObstacles,
}: Step4InspectorBOQProps) {
  const t = getText(lang);
  const [activeTab, setActiveTab] = useState<'2d' | '3d' | 'boq'>('2d');
  const [viewMode2d, setViewMode2d] = useState<'satellite' | 'blueprint'>(
    field.source === 'gps' ? 'satellite' : 'blueprint',
  );
  const [selectedZone, setSelectedZone] = useState<number | null>(null);

  const [layers, setLayers] = useState({
    mainline: true,
    submain: true,
    laterals: true,
    emitters: true,
    zones: true,
    lengths: true,
    obstacles: true,
  });

  const toggleLayer = (key: keyof typeof layers) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#14231C] sm:text-3xl">
          {t.steps[4].title}
        </h1>
      </div>

      {/* Top Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-[#D7E0DC] bg-white p-3.5">
          <div className="text-sm text-[#4A5D54]">{t.step4.summaryArea}</div>
          <div className="font-data text-lg font-bold text-[#14532D]">
            {field.areaAcres.toFixed(2)} ac
          </div>
          <div className="font-data text-xs text-[#54675E]">
            {field.areaGuntas.toFixed(1)} guntas
          </div>
        </div>
        <div className="rounded-xl border border-[#D7E0DC] bg-white p-3.5">
          <div className="text-sm text-[#4A5D54]">{t.step4.summaryZones}</div>
          <div className="font-data text-lg font-bold text-[#14231C]">{plan.zones.length}</div>
          <div className="text-xs font-medium text-[#15803D]">
            {plan.pressureBalanced ? t.step4.balanced : t.step4.checkPressure}
          </div>
        </div>
        <div className="rounded-xl border border-[#D7E0DC] bg-white p-3.5">
          <div className="text-sm text-[#4A5D54]">{t.step4.summaryFlow}</div>
          <div className="font-data text-lg font-bold text-[#1D4ED8]">
            {Math.round(plan.maxZoneFlowLph).toLocaleString()}
          </div>
          <div className="text-xs text-[#54675E]">LPH</div>
        </div>
        <div className="rounded-xl border border-[#D7E0DC] bg-white p-3.5">
          <div className="text-sm text-[#4A5D54]">{t.step4.summaryMainline}</div>
          <div className="font-data text-lg font-bold text-[#14231C]">
            {plan.mainlineLengthM.toFixed(1)} m
          </div>
          <div className="font-data text-xs text-[#54675E]">{specs.mainlineDiameterMm.value} mm</div>
        </div>
        <div className="rounded-xl border border-[#D7E0DC] bg-white p-3.5">
          <div className="text-sm text-[#4A5D54]">{t.step4.summaryLateral}</div>
          <div className="font-data text-lg font-bold text-[#14231C]">
            {Math.round(plan.totalLateralLengthM).toLocaleString()} m
          </div>
          <div className="font-data text-xs text-[#54675E]">{plan.totalLateralCount} rows</div>
        </div>
        <div className="rounded-xl border border-[#D7E0DC] bg-white p-3.5">
          <div className="text-sm text-[#4A5D54]">{t.step4.summaryEmitters}</div>
          <div className="font-data text-lg font-bold text-[#14231C]">
            {plan.totalEmitters.toLocaleString()}
          </div>
          <div className="font-data text-xs text-[#54675E]">{specs.emitterFlowLph.value} LPH</div>
        </div>
      </div>

      {/* Hydraulic Alerts */}
      <div className="space-y-2">
        {plan.alerts.map((al, i) => (
          <div
            key={i}
            className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-base ${
              al.severity === 'warn'
                ? 'border-[#F5D08A] bg-[#FFFBEB] text-[#78350F]'
                : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D]'
            }`}
          >
            {al.severity === 'warn' ? (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]" aria-hidden="true" />
            )}
            <span className="font-medium">{lang === 'en' ? al.messageEn : al.messageTe}</span>
          </div>
        ))}
      </div>

      {/* View Switcher Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#CBD5D0] bg-[#EFF4F1] p-1">
          <button
            type="button"
            onClick={() => setActiveTab('2d')}
            className={`inline-flex min-h-[48px] items-center gap-2 rounded-lg px-4 text-base font-semibold cursor-pointer whitespace-nowrap ${
              activeTab === '2d'
                ? 'bg-[#15803D] text-white'
                : 'text-[#1E3A2F] hover:bg-white'
            }`}
          >
            <MapIcon className="h-5 w-5" aria-hidden="true" />
            {t.step4.tab2d}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('3d')}
            className={`inline-flex min-h-[48px] items-center gap-2 rounded-lg px-4 text-base font-semibold cursor-pointer whitespace-nowrap ${
              activeTab === '3d'
                ? 'bg-[#15803D] text-white'
                : 'text-[#1E3A2F] hover:bg-white'
            }`}
          >
            <Box className="h-5 w-5" aria-hidden="true" />
            {t.step4.tab3d}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('boq')}
            className={`inline-flex min-h-[48px] items-center gap-2 rounded-lg px-4 text-base font-semibold cursor-pointer whitespace-nowrap ${
              activeTab === 'boq'
                ? 'bg-[#15803D] text-white'
                : 'text-[#1E3A2F] hover:bg-white'
            }`}
          >
            <ClipboardList className="h-5 w-5" aria-hidden="true" />
            {t.step4.tabBoq}
          </button>
        </div>

        {/* Zone Filter Buttons */}
        {activeTab !== 'boq' && plan.zones.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedZone(null)}
              className={`min-h-[40px] rounded-lg border px-3 text-sm font-semibold cursor-pointer ${
                selectedZone === null
                  ? 'border-[#14231C] bg-[#14231C] text-white'
                  : 'border-[#CBD5D0] bg-white text-[#14231C] hover:bg-[#F2F6F4]'
              }`}
            >
              {t.step4.zonesAll}
            </button>
            {plan.zones.map((z) => (
              <button
                key={z.index}
                type="button"
                onClick={() => setSelectedZone(selectedZone === z.index ? null : z.index)}
                className={`min-h-[40px] rounded-lg border px-3 text-sm font-semibold cursor-pointer ${
                  selectedZone === z.index
                    ? 'border-[#14231C] text-white'
                    : 'border-[#CBD5D0] bg-white text-[#14231C] hover:bg-[#F2F6F4]'
                }`}
                style={selectedZone === z.index ? { backgroundColor: z.color } : undefined}
              >
                {lang === 'en' ? z.nameEn : z.nameTe}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* TAB 1: 2D CAD / Satellite Map */}
      {activeTab === '2d' && (
        <div className="space-y-4">
          <div className="relative h-[560px] w-full overflow-hidden rounded-xl border border-[#CBD5D0] bg-white">
            {viewMode2d === 'satellite' && field.source === 'gps' ? (
              <LeafletFieldMap
                cornersLatLng={gpsCorners}
                borewellLatLng={gpsBorewell}
                mainheadLatLng={gpsMainhead}
                obstacles={gpsObstacles}
                field={field}
                plan={plan}
                clickMode="none"
                showMainline={layers.mainline}
                showSubmain={layers.submain}
                showLaterals={layers.laterals}
                showEmitters={layers.emitters}
                showZones={layers.zones}
                showLengths={layers.lengths}
                showObstacles={layers.obstacles}
                selectedZone={selectedZone}
                fitSignal={1}
                className="h-full w-full"
              />
            ) : (
              <CadBlueprintSvg
                field={field}
                plan={plan}
                lang={lang}
                showMainline={layers.mainline}
                showSubmain={layers.submain}
                showLaterals={layers.laterals}
                showEmitters={layers.emitters}
                showZones={layers.zones}
                showLengths={layers.lengths}
                showObstacles={layers.obstacles}
                selectedZone={selectedZone}
                onSelectZone={setSelectedZone}
                className="h-full w-full"
              />
            )}

            {/* Floating Toggle: Satellite Photo | Clean CAD Blueprint */}
            {field.source === 'gps' && (
              <div className="pointer-events-auto absolute top-3 right-3 z-[450] flex items-center gap-1 rounded-lg border border-[#CBD5D0] bg-white/95 p-1 shadow-md">
                <Layers className="ml-1.5 h-4 w-4 text-[#43564D]" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => setViewMode2d('satellite')}
                  className={`min-h-[38px] rounded-md px-3 text-sm font-semibold cursor-pointer whitespace-nowrap ${
                    viewMode2d === 'satellite' ? 'bg-[#15803D] text-white' : 'text-[#1E3A2F] hover:bg-[#F2F6F4]'
                  }`}
                >
                  {t.step4.toggleSatellite}
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode2d('blueprint')}
                  className={`min-h-[38px] rounded-md px-3 text-sm font-semibold cursor-pointer whitespace-nowrap ${
                    viewMode2d === 'blueprint' ? 'bg-[#15803D] text-white' : 'text-[#1E3A2F] hover:bg-[#F2F6F4]'
                  }`}
                >
                  {t.step4.toggleBlueprint}
                </button>
              </div>
            )}
          </div>

          {/* Layer Visibility Controls & Legend */}
          <div className="rounded-xl border border-[#D7E0DC] bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-sm font-bold text-[#43564D]">{t.step4.layersLabel}</span>
              {(
                [
                  { key: 'mainline' as const, label: t.step4.layerMainline, color: '#1D4ED8' },
                  { key: 'submain' as const, label: t.step4.layerSubmain, color: '#15803D' },
                  { key: 'laterals' as const, label: t.step4.layerLaterals, color: '#0284C7' },
                  { key: 'emitters' as const, label: t.step4.layerEmitters, color: '#0F766E' },
                  { key: 'zones' as const, label: t.step4.layerZones, color: '#6D28D9' },
                  { key: 'lengths' as const, label: t.step4.layerLengths, color: '#334155' },
                  { key: 'obstacles' as const, label: t.step4.layerObstacles, color: '#B91C1C' },
                ]
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => toggleLayer(item.key)}
                  className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg border px-3 text-sm font-semibold cursor-pointer transition-colors ${
                    layers[item.key]
                      ? 'border-[#14231C]/30 bg-[#F4F8F6] text-[#14231C]'
                      : 'border-[#E2E8E5] bg-white text-[#7D8F87] line-through'
                  }`}
                >
                  <span
                    className="h-3 w-3 rounded-sm shrink-0"
                    style={{ backgroundColor: item.color, opacity: layers[item.key] ? 1 : 0.3 }}
                  />
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 3D Field Inspector */}
      {activeTab === '3d' && (
        <ThreeFieldInspector
          field={field}
          specs={specs}
          plan={plan}
          interview={interview}
          lang={lang}
          selectedZone={selectedZone}
        />
      )}

      {/* TAB 3: Full BOQ Table + Hydraulics */}
      {activeTab === 'boq' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-[#CBD5D0] bg-white overflow-hidden">
            <div className="border-b border-[#E2E8E5] px-5 py-4">
              <h2 className="text-xl font-bold text-[#14231C]">{t.step4.boqHeading}</h2>
              <p className="mt-0.5 text-base text-[#4A5D54]">{t.step4.boqSub}</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8E5] bg-[#F4F8F6] text-sm font-bold text-[#2C3E35]">
                    <th className="px-4 py-3">{t.step4.boqColItem}</th>
                    <th className="px-4 py-3">{t.step4.boqColSpec}</th>
                    <th className="px-4 py-3 text-right">{t.step4.boqColBase}</th>
                    <th className="px-4 py-3 text-right">{t.step4.boqColWastage}</th>
                    <th className="px-4 py-3 text-right">{t.step4.boqColFinal}</th>
                    <th className="px-4 py-3">{t.step4.boqColSource}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F0] text-base">
                  {plan.boq.map((item) => (
                    <tr key={item.id} className="hover:bg-[#FAFDFB]">
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-[#14231C]">
                          {lang === 'en' ? item.nameEn : item.nameTe}
                        </div>
                        <div className="text-sm text-[#54675E]">
                          {lang === 'en' ? item.noteEn : item.noteTe}
                        </div>
                      </td>
                      <td className="font-data px-4 py-3.5 text-[15px] text-[#33493F] whitespace-nowrap">
                        {item.specText}
                      </td>
                      <td className="font-data px-4 py-3.5 text-right text-[#33493F] whitespace-nowrap">
                        {item.baseQty.toLocaleString()} {lang === 'en' ? item.unitEn : item.unitTe}
                      </td>
                      <td className="font-data px-4 py-3.5 text-right text-[#54675E] whitespace-nowrap">
                        {item.wastagePct}%
                      </td>
                      <td className="font-data px-4 py-3.5 text-right font-bold text-[#14532D] whitespace-nowrap">
                        <div>
                          {item.finalQty.toLocaleString()} {lang === 'en' ? item.unitEn : item.unitTe}
                        </div>
                        {item.packLabelEn && (
                          <div className="text-xs font-semibold text-[#0369A1]">
                            {lang === 'en' ? item.packLabelEn : item.packLabelTe}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <ProvenanceBadge kind={item.provenance} lang={lang} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Always-accessible Zone-by-Zone Hydraulic Balance Table */}
      <div className="rounded-xl border border-[#CBD5D0] bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8E5] px-5 py-4">
          <div>
            <h2 className="text-xl font-bold text-[#14231C]">{t.step4.hydraulicsHeading}</h2>
            <p className="mt-0.5 text-sm text-[#4A5D54]">{t.step4.hydraulicsSub}</p>
          </div>
          <div className="text-base font-semibold text-[#14231C]">
            {t.step4.varianceLabel}:{' '}
            <span className="font-data font-bold text-[#15803D]">
              {plan.pressureVariancePct.toFixed(1)}%
            </span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8E5] bg-[#F4F8F6] text-sm font-bold text-[#2C3E35]">
                <th className="px-4 py-3">{t.step4.zoneCol}</th>
                <th className="px-4 py-3 text-right">{t.step4.areaCol}</th>
                <th className="px-4 py-3 text-right">{t.step4.lateralsCol}</th>
                <th className="px-4 py-3 text-right">{t.step4.emittersCol}</th>
                <th className="px-4 py-3 text-right">{t.step4.flowCol}</th>
                <th className="px-4 py-3 text-right">{t.step4.velocityCol}</th>
                <th className="px-4 py-3 text-right">{t.step4.lossCol}</th>
                <th className="px-4 py-3">{t.step4.statusCol}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F0] text-base">
              {plan.zones.map((z) => (
                <tr key={z.index} className="hover:bg-[#FAFDFB]">
                  <td className="px-4 py-3 font-semibold text-[#14231C] whitespace-nowrap">
                    <span
                      className="mr-2 inline-block h-3 w-3 rounded-sm align-middle"
                      style={{ backgroundColor: z.color }}
                    />
                    {lang === 'en' ? z.nameEn : z.nameTe}
                  </td>
                  <td className="font-data px-4 py-3 text-right whitespace-nowrap">
                    {z.areaAcres.toFixed(2)} ac
                  </td>
                  <td className="font-data px-4 py-3 text-right whitespace-nowrap">
                    {z.lateralCount}
                  </td>
                  <td className="font-data px-4 py-3 text-right whitespace-nowrap">
                    {z.emitterCount.toLocaleString()}
                  </td>
                  <td className="font-data px-4 py-3 text-right font-semibold text-[#1D4ED8] whitespace-nowrap">
                    {Math.round(z.zoneFlowLph).toLocaleString()}
                  </td>
                  <td className="font-data px-4 py-3 text-right whitespace-nowrap">
                    {z.submainVelocityMs.toFixed(2)}
                  </td>
                  <td className="font-data px-4 py-3 text-right whitespace-nowrap">
                    {z.totalHeadLossBar.toFixed(3)}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {z.pressureOk ? (
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#15803D]">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        {t.step4.balanced}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#B45309]">
                        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                        {t.step4.checkPressure}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
