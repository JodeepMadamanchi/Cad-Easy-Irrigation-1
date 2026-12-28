import { useState } from 'react';
import {
  AlertTriangle,
  Crosshair,
  Droplets,
  Filter,
  Layers,
  MapPin,
  Maximize2,
  Plus,
  Trash2,
  TreeDeciduous,
  Undo2,
} from 'lucide-react';
import { getText } from '../i18n/translations';
import type { FieldGeometry, Language, LatLng } from '../types/irrigation';
import { parseLatLngList, parseLatLngPair } from '../utils/geometry';
import { CadBlueprintSvg } from './CadBlueprintSvg';
import { LeafletFieldMap, type MapClickMode } from './LeafletFieldMap';

interface GpsObstacleItem {
  id: string;
  label: string;
  latLng: LatLng;
  radiusM: number;
}

interface Step2GpsEditorProps {
  lang: Language;
  coordsText: string;
  onChangeCoordsText: (text: string) => void;
  cornersLatLng: LatLng[];
  onChangeCorners: (corners: LatLng[]) => void;
  borewellLatLng: LatLng | null;
  onChangeBorewell: (pt: LatLng | null) => void;
  mainheadLatLng: LatLng | null;
  onChangeMainhead: (pt: LatLng | null) => void;
  obstacles: GpsObstacleItem[];
  onChangeObstacles: (obs: GpsObstacleItem[]) => void;
  field: FieldGeometry | null;
}

export function Step2GpsEditor({
  lang,
  coordsText,
  onChangeCoordsText,
  cornersLatLng,
  onChangeCorners,
  borewellLatLng,
  onChangeBorewell,
  mainheadLatLng,
  onChangeMainhead,
  obstacles,
  onChangeObstacles,
  field,
}: Step2GpsEditorProps) {
  const t = getText(lang);
  const [clickMode, setClickMode] = useState<MapClickMode>('corner');
  const [viewMode, setViewMode] = useState<'satellite' | 'blueprint'>('satellite');
  const [fitSignal, setFitSignal] = useState(0);
  const [jumpInput, setJumpInput] = useState('');
  const [jumpTarget, setJumpTarget] = useState<LatLng | null>(null);
  const [jumpError, setJumpError] = useState('');
  const [parseErrors, setParseErrors] = useState<string[]>([]);

  // Modal state when user pins an obstacle on the map
  const [pendingObstacle, setPendingObstacle] = useState<LatLng | null>(null);
  const [obsLabel, setObsLabel] = useState('');
  const [obsRadius, setObsRadius] = useState('');
  const [obsError, setObsError] = useState('');

  const handleApplyCoords = () => {
    const { points, invalidLines } = parseLatLngList(coordsText);
    if (invalidLines.length > 0) {
      setParseErrors(
        invalidLines.map((il) => `${t.step2.invalidLinePrefix} ${il.lineNo}: "${il.text}"`),
      );
      return;
    }
    setParseErrors([]);
    onChangeCorners(points);
    if (points.length >= 3) {
      setFitSignal((s) => s + 1);
    }
  };

  const handleJump = () => {
    const parsed = parseLatLngPair(jumpInput);
    if (!parsed) {
      setJumpError(t.step2.coordErrorRange);
      return;
    }
    setJumpError('');
    setJumpTarget({ ...parsed });
  };

  const syncTextFromCorners = (nextCorners: LatLng[]) => {
    onChangeCorners(nextCorners);
    onChangeCoordsText(
      nextCorners.map((c) => `${c.lat.toFixed(6)}, ${c.lng.toFixed(6)}`).join('\n'),
    );
  };

  const handleMapClick = (latLng: LatLng) => {
    if (clickMode === 'corner') {
      const next = [...cornersLatLng, latLng];
      syncTextFromCorners(next);
    } else if (clickMode === 'borewell') {
      onChangeBorewell(latLng);
    } else if (clickMode === 'mainhead') {
      onChangeMainhead(latLng);
    } else if (clickMode === 'obstacle') {
      setPendingObstacle(latLng);
      setObsLabel('');
      setObsRadius('');
      setObsError('');
    }
  };

  const handleUndoCorner = () => {
    if (cornersLatLng.length === 0) return;
    syncTextFromCorners(cornersLatLng.slice(0, -1));
  };

  const handleClearAll = () => {
    onChangeCorners([]);
    onChangeCoordsText('');
    onChangeBorewell(null);
    onChangeMainhead(null);
    onChangeObstacles([]);
    setParseErrors([]);
  };

  const handleSaveObstacle = () => {
    if (!pendingObstacle) return;
    const rad = Number(obsRadius.trim());
    if (!obsLabel.trim()) {
      setObsError(lang === 'en' ? 'Enter a short name for this obstacle.' : 'ఈ అడ్డంకికి ఒక చిన్న పేరు ఇవ్వండి.');
      return;
    }
    if (!Number.isFinite(rad) || rad <= 0) {
      setObsError(lang === 'en' ? 'Enter a clear space radius greater than 0 meters.' : '0 కంటే ఎక్కువ వ్యాసార్థం (మీటర్లలో) ఇవ్వండి.');
      return;
    }
    onChangeObstacles([
      ...obstacles,
      {
        id: `obs-${Date.now()}`,
        label: obsLabel.trim(),
        latLng: pendingObstacle,
        radiusM: rad,
      },
    ]);
    setPendingObstacle(null);
    setObsError('');
  };

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#14231C] sm:text-3xl">
          {t.step2.gpsHeading}
        </h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left column: Coordinate input + water pins + exact metrics */}
        <div className="space-y-5 lg:col-span-5">
          {/* Paste Lat/Lng Box */}
          <div className="rounded-xl border border-[#CBD5D0] bg-white p-5 space-y-3">
            <label
              htmlFor="gps-coords-textarea"
              className="flex items-center gap-2 text-base font-bold text-[#14231C]"
            >
              <MapPin className="h-5 w-5 text-[#15803D] shrink-0" aria-hidden="true" />
              <span>{t.step2.gpsPasteLabel}</span>
            </label>
            <p className="text-[15px] text-[#4A5D54]">{t.step2.gpsPasteHelp}</p>
            <textarea
              id="gps-coords-textarea"
              rows={5}
              value={coordsText}
              onChange={(e) => onChangeCoordsText(e.target.value)}
              placeholder={lang === 'en' ? 'Paste Lat, Lng lines here (empty by default)' : 'Lat, Lng కోఆర్డినేట్లను ఇక్కడ పేస్ట్ చేయండి'}
              className="font-data w-full rounded-lg border border-[#B8C6BF] bg-[#FBFDFC] p-3 text-base text-[#14231C] placeholder:text-[#788A82]"
            />

            {parseErrors.length > 0 && (
              <div className="rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-[15px] text-[#991B1B] space-y-1">
                {parseErrors.map((err, i) => (
                  <p key={i} className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{err}</span>
                  </p>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleApplyCoords}
                className="min-h-[48px] flex-1 rounded-lg bg-[#15803D] px-4 text-base font-semibold text-white hover:bg-[#166534] cursor-pointer whitespace-nowrap"
              >
                {t.step2.applyCoords}
              </button>
              <button
                type="button"
                onClick={handleUndoCorner}
                disabled={cornersLatLng.length === 0}
                className="min-h-[48px] inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5D0] bg-white px-3.5 text-base font-semibold text-[#1E3A2F] hover:bg-[#F2F6F4] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
              >
                <Undo2 className="h-4 w-4" aria-hidden="true" />
                {t.step2.undoCorner}
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                disabled={cornersLatLng.length === 0 && !borewellLatLng && !mainheadLatLng && obstacles.length === 0}
                className="min-h-[48px] inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8E5] bg-[#F8FAF9] px-3.5 text-base font-medium text-[#991B1B] hover:bg-[#FEF2F2] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {t.step2.clearCoords}
              </button>
            </div>
          </div>

          {/* Pinned Water Sources Status */}
          <div className="rounded-xl border border-[#CBD5D0] bg-white p-5 space-y-3">
            <h2 className="text-base font-bold text-[#14231C]">
              {lang === 'en' ? 'Water Points & Obstacles' : 'నీటి వనరులు & అడ్డంకులు'}
            </h2>

            <div className="divide-y divide-[#E6ECE9] text-base">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Droplets className="h-5 w-5 text-[#1D4ED8] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="font-semibold text-[#14231C]">{t.step2.borewellShort}</div>
                    <div className="font-data text-sm text-[#4A5D54] truncate">
                      {borewellLatLng
                        ? `${borewellLatLng.lat.toFixed(6)}, ${borewellLatLng.lng.toFixed(6)}`
                        : t.step2.notPinned}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setClickMode('borewell')}
                  className={`min-h-[40px] rounded-lg border px-3 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    clickMode === 'borewell'
                      ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                      : 'border-[#CBD5D0] bg-white text-[#14231C] hover:bg-[#F4F7F6]'
                  }`}
                >
                  {borewellLatLng ? (lang === 'en' ? 'Move Pin' : 'మార్చు') : (lang === 'en' ? 'Tap Map to Pin' : 'మ్యాప్‌పై పెట్టు')}
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 py-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Filter className="h-5 w-5 text-[#0F766E] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="font-semibold text-[#14231C]">{t.step2.mainheadShort}</div>
                    <div className="font-data text-sm text-[#4A5D54] truncate">
                      {mainheadLatLng
                        ? `${mainheadLatLng.lat.toFixed(6)}, ${mainheadLatLng.lng.toFixed(6)}`
                        : t.step2.notPinned}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setClickMode('mainhead')}
                  className={`min-h-[40px] rounded-lg border px-3 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    clickMode === 'mainhead'
                      ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                      : 'border-[#CBD5D0] bg-white text-[#14231C] hover:bg-[#F4F7F6]'
                  }`}
                >
                  {mainheadLatLng ? (lang === 'en' ? 'Move Pin' : 'మార్చు') : (lang === 'en' ? 'Tap Map to Pin' : 'మ్యాప్‌పై పెట్టు')}
                </button>
              </div>
            </div>

            {obstacles.length > 0 && (
              <div className="border-t border-[#E6ECE9] pt-3">
                <div className="mb-2 text-sm font-bold text-[#4A5D54]">{t.step2.obstaclesTitle}</div>
                <ul className="space-y-2">
                  {obstacles.map((obs) => (
                    <li
                      key={obs.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[#FEF2F2] px-3 py-2 text-[15px] text-[#7F1D1D]"
                    >
                      <span className="truncate">
                        {obs.label} · <span className="font-data">{obs.radiusM} m</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => onChangeObstacles(obstacles.filter((o) => o.id !== obs.id))}
                        className="text-sm font-semibold underline hover:text-[#991B1B] cursor-pointer shrink-0"
                      >
                        {t.step2.remove}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Exact Geodesic Area & Edge Lengths */}
          {field && (
            <div className="rounded-xl border border-[#CBD5D0] bg-white p-5 space-y-4">
              <h2 className="text-base font-bold text-[#14231C]">{t.step2.areaSummary}</h2>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-[#F4F8F6] p-3">
                  <div className="text-sm text-[#4A5D54]">{t.step2.acres}</div>
                  <div className="font-data text-xl font-bold text-[#14532D]">
                    {field.areaAcres.toFixed(3)}
                  </div>
                </div>
                <div className="rounded-lg bg-[#F4F8F6] p-3">
                  <div className="text-sm text-[#4A5D54]">{t.step2.guntas}</div>
                  <div className="font-data text-xl font-bold text-[#14532D]">
                    {field.areaGuntas.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-lg bg-[#F4F8F6] p-3">
                  <div className="text-sm text-[#4A5D54]">{t.step2.hectares}</div>
                  <div className="font-data text-lg font-semibold text-[#14231C]">
                    {field.areaHectares.toFixed(3)}
                  </div>
                </div>
                <div className="rounded-lg bg-[#F4F8F6] p-3">
                  <div className="text-sm text-[#4A5D54]">{t.step2.sqMeters}</div>
                  <div className="font-data text-lg font-semibold text-[#14231C]">
                    {Math.round(field.areaSqM).toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[#E6ECE9] pt-3 text-base">
                <span className="font-medium text-[#4A5D54]">{t.step2.perimeter}</span>
                <span className="font-data font-bold text-[#14231C]">
                  {field.perimeterM.toFixed(2)} m
                </span>
              </div>

              <div className="border-t border-[#E6ECE9] pt-3">
                <div className="mb-2 text-sm font-bold text-[#4A5D54]">{t.step2.sideLengths}</div>
                <div className="max-h-[160px] overflow-y-auto divide-y divide-[#EEF2F0]">
                  {field.edges.map((edge) => (
                    <div key={edge.index} className="flex items-center justify-between py-1.5 text-[15px]">
                      <span className="text-[#2C3E35]">
                        {t.step2.side} C{edge.index + 1} → C{((edge.index + 1) % field.corners.length) + 1}
                      </span>
                      <span className="font-data font-semibold text-[#14231C]">
                        {edge.lengthM.toFixed(2)} m ({(edge.lengthM / 0.3048).toFixed(1)} ft)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right column: Map toolbar + Satellite/Blueprint viewport */}
        <div className="space-y-3 lg:col-span-7">
          {/* Optional Jump to Lat/Lng */}
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#CBD5D0] bg-white p-3">
            <label htmlFor="jump-map-input" className="text-sm font-semibold text-[#43564D] whitespace-nowrap">
              {t.step2.gpsSearchLabel}
            </label>
            <input
              id="jump-map-input"
              type="text"
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              placeholder={t.step2.gpsSearchPlaceholder}
              className="font-data min-h-[42px] flex-1 min-w-[200px] rounded-lg border border-[#CBD5D0] px-3 text-base text-[#14231C]"
            />
            <button
              type="button"
              onClick={handleJump}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg bg-[#0369A1] px-4 text-base font-semibold text-white hover:bg-[#075985] cursor-pointer whitespace-nowrap"
            >
              <Crosshair className="h-4 w-4" aria-hidden="true" />
              {t.step2.jumpToLocation}
            </button>
            {jumpError && <p className="w-full text-sm text-[#991B1B]">{jumpError}</p>}
          </div>

          {/* Click Mode Selector */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-sm font-bold text-[#43564D]">{t.step2.mapClickModeLabel}</span>
            {(
              [
                { mode: 'corner' as const, label: t.step2.modeAddCorner, icon: Plus, activeClass: 'border-[#14231C] bg-[#14231C] text-white' },
                { mode: 'borewell' as const, label: t.step2.modePlaceBorewell, icon: Droplets, activeClass: 'border-[#1D4ED8] bg-[#1D4ED8] text-white' },
                { mode: 'mainhead' as const, label: t.step2.modePlaceMainhead, icon: Filter, activeClass: 'border-[#0F766E] bg-[#0F766E] text-white' },
                { mode: 'obstacle' as const, label: t.step2.modeAddObstacle, icon: TreeDeciduous, activeClass: 'border-[#B91C1C] bg-[#B91C1C] text-white' },
              ]
            ).map((btn) => {
              const Icon = btn.icon;
              const active = clickMode === btn.mode;
              return (
                <button
                  key={btn.mode}
                  type="button"
                  onClick={() => setClickMode(btn.mode)}
                  className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border px-3 text-[15px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? btn.activeClass
                      : 'border-[#CBD5D0] bg-white text-[#1E3A2F] hover:bg-[#F2F6F4]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {btn.label}
                </button>
              );
            })}
          </div>

          {/* Map / CAD Viewport with Floating Toggle */}
          <div className="relative h-[540px] w-full overflow-hidden rounded-xl border border-[#CBD5D0] bg-[#E8ECEA]">
            {viewMode === 'satellite' ? (
              <LeafletFieldMap
                cornersLatLng={cornersLatLng}
                borewellLatLng={borewellLatLng}
                mainheadLatLng={mainheadLatLng}
                obstacles={obstacles}
                field={field}
                clickMode={clickMode}
                onMapClick={handleMapClick}
                fitSignal={fitSignal}
                jumpTarget={jumpTarget}
                className="h-full w-full"
              />
            ) : field ? (
              <CadBlueprintSvg field={field} lang={lang} className="h-full w-full" />
            ) : (
              <div className="flex h-full items-center justify-center p-8 text-center text-lg text-[#4A5D54]">
                {t.step2.needThreeCorners}
              </div>
            )}

            {/* Floating Toggle: Satellite Photo | Clean CAD Blueprint */}
            <div className="pointer-events-auto absolute top-3 right-3 z-[450] flex items-center gap-1 rounded-lg border border-[#CBD5D0] bg-white/95 p-1 shadow-md">
              <Layers className="ml-1.5 h-4 w-4 text-[#43564D]" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setViewMode('satellite')}
                className={`min-h-[38px] rounded-md px-3 text-sm font-semibold cursor-pointer whitespace-nowrap ${
                  viewMode === 'satellite' ? 'bg-[#15803D] text-white' : 'text-[#1E3A2F] hover:bg-[#F2F6F4]'
                }`}
              >
                {t.step2.viewToggleSatellite}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('blueprint')}
                disabled={!field}
                className={`min-h-[38px] rounded-md px-3 text-sm font-semibold cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed ${
                  viewMode === 'blueprint' ? 'bg-[#15803D] text-white' : 'text-[#1E3A2F] hover:bg-[#F2F6F4]'
                }`}
              >
                {t.step2.viewToggleBlueprint}
              </button>
            </div>

            {viewMode === 'satellite' && cornersLatLng.length > 0 && (
              <button
                type="button"
                onClick={() => setFitSignal((s) => s + 1)}
                className="pointer-events-auto absolute bottom-3 left-3 z-[450] inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#CBD5D0] bg-white/95 px-3 text-sm font-semibold text-[#14231C] shadow-md hover:bg-white cursor-pointer"
              >
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
                {t.step2.fitField}
              </button>
            )}

            {viewMode === 'satellite' && cornersLatLng.length === 0 && (
              <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-[440] rounded-lg border border-[#CBD5D0] bg-white/95 px-4 py-2.5 text-[15px] font-medium text-[#14231C] shadow-sm">
                {t.step2.mapEmptyHint}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Obstacle Modal */}
      {pendingObstacle && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-[#CBD5D0] bg-white p-6 space-y-4 shadow-xl">
            <h3 className="text-xl font-bold text-[#14231C]">{t.step2.modeAddObstacle}</h3>
            <div className="space-y-1.5">
              <label className="block text-base font-semibold text-[#1E3A2F]">
                {t.step2.obstacleLabelPrompt}
              </label>
              <input
                type="text"
                value={obsLabel}
                onChange={(e) => setObsLabel(e.target.value)}
                className="min-h-[48px] w-full rounded-lg border border-[#B8C6BF] px-3 text-base text-[#14231C]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-base font-semibold text-[#1E3A2F]">
                {t.step2.obstacleRadiusPrompt}
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={obsRadius}
                onChange={(e) => setObsRadius(e.target.value)}
                className="font-data min-h-[48px] w-full rounded-lg border border-[#B8C6BF] px-3 text-base text-[#14231C]"
              />
            </div>
            {obsError && <p className="text-sm font-medium text-[#B91C1C]">{obsError}</p>}
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPendingObstacle(null)}
                className="min-h-[48px] rounded-lg border border-[#CBD5D0] bg-white px-5 text-base font-semibold text-[#1E3A2F] hover:bg-[#F2F6F4] cursor-pointer"
              >
                {t.step2.cancel}
              </button>
              <button
                type="button"
                onClick={handleSaveObstacle}
                className="min-h-[48px] rounded-lg bg-[#B91C1C] px-5 text-base font-semibold text-white hover:bg-[#991B1B] cursor-pointer"
              >
                {t.step2.saveObstacle}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
