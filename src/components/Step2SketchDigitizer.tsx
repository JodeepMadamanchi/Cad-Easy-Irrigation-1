import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, WheelEvent as ReactWheelEvent } from 'react';
import {
  AlertTriangle,
  Crosshair,
  Droplets,
  Filter,
  Hand,
  MapPin,
  Pencil,
  RotateCcw,
  Trash2,
  TreeDeciduous,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getText } from '../i18n/translations';
import type { FeatureDot, FeatureKind, FieldGeometry, Language, UnitLength } from '../types/irrigation';
import { CadBlueprintSvg } from './CadBlueprintSvg';

interface Step2SketchDigitizerProps {
  lang: Language;
  imageUrl: string | null;
  onChangeImage: (url: string | null) => void;
  dots: FeatureDot[];
  onChangeDots: (dots: FeatureDot[]) => void;
  field: FieldGeometry | null;
}

const DOT_COLORS: Record<FeatureKind, string> = {
  corner: '#0F172A',
  borewell: '#1D4ED8',
  mainhead: '#0F766E',
  obstacle: '#B91C1C',
};

const DOT_BADGE_LETTER: Record<FeatureKind, string> = {
  corner: 'C',
  borewell: 'B',
  mainhead: 'F',
  obstacle: 'T',
};

export function Step2SketchDigitizer({
  lang,
  imageUrl,
  onChangeImage,
  dots,
  onChangeDots,
  field,
}: Step2SketchDigitizerProps) {
  const t = getText(lang);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);

  const [tool, setTool] = useState<'dot' | 'pan'>('dot');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [viewMode, setViewMode] = useState<'photo' | 'blueprint'>('photo');

  // Drag state
  const dragStateRef = useRef<{
    type: 'pan' | 'dot' | null;
    dotId?: string;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
    origDotX: number;
    origDotY: number;
    moved: boolean;
  }>({ type: null, startX: 0, startY: 0, origPanX: 0, origPanY: 0, origDotX: 0, origDotY: 0, moved: false });

  // Natural image dimensions for stable dot coordinates
  const [imgSize, setImgSize] = useState<{ w: number; h: number }>({ w: 1000, h: 750 });
  const [vpSize, setVpSize] = useState<{ w: number; h: number }>({ w: 800, h: 520 });

  const updateVpSize = () => {
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      setVpSize({ w: rect.width, h: rect.height });
    }
  };

  // Modal state immediately after placing or editing a dot
  const [modalDot, setModalDot] = useState<{
    isNew: boolean;
    id: string;
    canvasX: number;
    canvasY: number;
    kind: FeatureKind;
    distanceFromPrevRaw: string;
    distanceUnit: UnitLength;
    radiusRaw: string;
    label: string;
  } | null>(null);
  const [modalError, setModalError] = useState('');

  const cornerDotsCount = dots.filter((d) => d.kind === 'corner').length;

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChangeImage(reader.result);
        onChangeDots([]);
        setZoom(1);
        setPan({ x: 0, y: 0 });
        setViewMode('photo');
        requestAnimationFrame(updateVpSize);
      }
    };
    reader.readAsDataURL(file);
  };

  const getFitScale = (vw: number, vh: number) =>
    Math.min(vw / Math.max(1, imgSize.w), vh / Math.max(1, imgSize.h));

  const screenToImageCoords = (clientX: number, clientY: number) => {
    const vp = viewportRef.current;
    if (!vp) return { x: 0, y: 0 };
    const rect = vp.getBoundingClientRect();
    const cx = clientX - rect.left - rect.width * 0.5 - pan.x;
    const cy = clientY - rect.top - rect.height * 0.5 - pan.y;
    const totalScale = getFitScale(rect.width, rect.height) * zoom;
    return {
      x: cx / totalScale + imgSize.w * 0.5,
      y: cy / totalScale + imgSize.h * 0.5,
    };
  };

  const handleViewportPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!imageUrl || viewMode !== 'photo') return;
    if ((e.target as HTMLElement).dataset.dotId) return;
    if (tool === 'pan' || e.button === 1 || e.button === 2) {
      dragStateRef.current = {
        type: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
        origDotX: 0,
        origDotY: 0,
        moved: false,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    } else {
      // Track click vs slight wobble
      dragStateRef.current = {
        type: null,
        startX: e.clientX,
        startY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
        origDotX: 0,
        origDotY: 0,
        moved: false,
      };
    }
  };

  const handleDotPointerDown = (e: ReactPointerEvent<HTMLButtonElement>, dot: FeatureDot) => {
    e.stopPropagation();
    dragStateRef.current = {
      type: 'dot',
      dotId: dot.id,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: pan.x,
      origPanY: pan.y,
      origDotX: dot.canvasX,
      origDotY: dot.canvasY,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (Math.hypot(dx, dy) > 4) st.moved = true;

    if (st.type === 'pan') {
      setPan({ x: st.origPanX + dx, y: st.origPanY + dy });
    } else if (st.type === 'dot' && st.dotId) {
      const vp = viewportRef.current;
      if (!vp) return;
      const rect = vp.getBoundingClientRect();
      const fitScale = Math.min(rect.width / imgSize.w, rect.height / imgSize.h);
      const totalScale = fitScale * zoom;
      const nx = Math.max(0, Math.min(imgSize.w, st.origDotX + dx / totalScale));
      const ny = Math.max(0, Math.min(imgSize.h, st.origDotY + dy / totalScale));
      onChangeDots(
        dots.map((d) => (d.id === st.dotId ? { ...d, canvasX: nx, canvasY: ny } : d)),
      );
    }
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    dragStateRef.current = { type: null, startX: 0, startY: 0, origPanX: 0, origPanY: 0, origDotX: 0, origDotY: 0, moved: false };

    if (!imageUrl || viewMode !== 'photo') return;

    if (st.type === 'dot' && !st.moved && st.dotId) {
      const existing = dots.find((d) => d.id === st.dotId);
      if (existing) {
        setModalDot({
          isNew: false,
          id: existing.id,
          canvasX: existing.canvasX,
          canvasY: existing.canvasY,
          kind: existing.kind,
          distanceFromPrevRaw: existing.distanceFromPrevRaw,
          distanceUnit: existing.distanceUnit,
          radiusRaw: existing.radiusRaw,
          label: existing.label,
        });
        setModalError('');
      }
      return;
    }

    if (st.type === null && tool === 'dot' && !st.moved) {
      const pt = screenToImageCoords(e.clientX, e.clientY);
      if (pt.x < 0 || pt.x > imgSize.w || pt.y < 0 || pt.y > imgSize.h) return;
      setModalDot({
        isNew: true,
        id: `dot-${Date.now()}`,
        canvasX: pt.x,
        canvasY: pt.y,
        kind: 'corner',
        distanceFromPrevRaw: '',
        distanceUnit: 'm',
        radiusRaw: '',
        label: '',
      });
      setModalError('');
    }
  };

  const handleWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    if (!imageUrl || viewMode !== 'photo') return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 0.87;
    setZoom((z) => Math.max(0.6, Math.min(5, z * factor)));
  };

  const isEditingFirstCorner = () => {
    if (!modalDot || modalDot.kind !== 'corner') return false;
    if (modalDot.isNew) return cornerDotsCount === 0;
    const sorted = dots.filter((d) => d.kind === 'corner').sort((a, b) => a.order - b.order);
    return sorted[0]?.id === modalDot.id;
  };

  const handleSaveModalDot = () => {
    if (!modalDot) return;
    const needsDist = modalDot.kind === 'corner' && !isEditingFirstCorner();
    if (needsDist) {
      const distVal = Number(modalDot.distanceFromPrevRaw.trim());
      if (!Number.isFinite(distVal) || distVal <= 0) {
        setModalError(
          lang === 'en'
            ? 'Please enter the exact real-world distance (> 0) from the previous corner.'
            : 'ముందు మూల నుండి నిజమైన దూరాన్ని (> 0) ఇవ్వండి.',
        );
        return;
      }
    }
    if (modalDot.kind === 'obstacle') {
      const rVal = Number(modalDot.radiusRaw.trim());
      if (!Number.isFinite(rVal) || rVal <= 0) {
        setModalError(
          lang === 'en'
            ? 'Please enter a keep-clear radius (> 0) around this obstacle.'
            : 'ఈ అడ్డంకి చుట్టూ ఖాళీ దూరాన్ని (> 0) ఇవ్వండి.',
        );
        return;
      }
    }

    if (modalDot.isNew) {
      const nextOrder = dots.length + 1;
      let nextDots = [...dots];
      // Only one borewell & one mainhead allowed; replacing moves it cleanly
      if (modalDot.kind === 'borewell' || modalDot.kind === 'mainhead') {
        nextDots = nextDots.filter((d) => d.kind !== modalDot.kind);
      }
      nextDots.push({
        id: modalDot.id,
        order: nextOrder,
        canvasX: modalDot.canvasX,
        canvasY: modalDot.canvasY,
        kind: modalDot.kind,
        distanceFromPrevRaw: needsDist ? modalDot.distanceFromPrevRaw.trim() : '',
        distanceUnit: modalDot.distanceUnit,
        radiusRaw: modalDot.kind === 'obstacle' ? modalDot.radiusRaw.trim() : '',
        label: modalDot.label.trim(),
      });
      onChangeDots(nextDots.map((d, idx) => ({ ...d, order: idx + 1 })));
    } else {
      let nextDots = dots.map((d) =>
        d.id === modalDot.id
          ? {
              ...d,
              kind: modalDot.kind,
              distanceFromPrevRaw: needsDist ? modalDot.distanceFromPrevRaw.trim() : '',
              distanceUnit: modalDot.distanceUnit,
              radiusRaw: modalDot.kind === 'obstacle' ? modalDot.radiusRaw.trim() : '',
              label: modalDot.label.trim(),
            }
          : d,
      );
      if (modalDot.kind === 'borewell' || modalDot.kind === 'mainhead') {
        nextDots = nextDots.filter((d) => d.id === modalDot.id || d.kind !== modalDot.kind);
      }
      onChangeDots(nextDots.map((d, idx) => ({ ...d, order: idx + 1 })));
    }
    setModalDot(null);
    setModalError('');
  };

  const handleDeleteDot = (id: string) => {
    const next = dots.filter((d) => d.id !== id).map((d, idx) => ({ ...d, order: idx + 1 }));
    onChangeDots(next);
    setModalDot(null);
  };

  const cornerDotsSorted = dots.filter((d) => d.kind === 'corner').sort((a, b) => a.order - b.order);

  // Corner numbering for display
  const cornerIndexMap = new Map<string, number>();
  cornerDotsSorted.forEach((d, idx) => cornerIndexMap.set(d.id, idx + 1));

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#14231C] sm:text-3xl">
            {t.step2.sketchHeading}
          </h1>
          <p className="mt-1 text-base text-[#43564D] max-w-3xl">{t.step2.sketchHint}</p>
        </div>
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleFileUpload(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[50px] inline-flex items-center gap-2 rounded-lg bg-[#15803D] px-5 text-lg font-semibold text-white hover:bg-[#166534] cursor-pointer whitespace-nowrap"
          >
            <Upload className="h-5 w-5" aria-hidden="true" />
            {imageUrl ? t.step2.replaceSketchBtn : t.step2.uploadSketchBtn}
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Main Zoomable/Pannable Photo Canvas */}
        <div className="space-y-3 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#CBD5D0] bg-white p-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setTool('dot')}
                disabled={!imageUrl}
                className={`min-h-[42px] inline-flex items-center gap-1.5 rounded-lg border px-3.5 text-[15px] font-semibold cursor-pointer disabled:opacity-40 ${
                  tool === 'dot'
                    ? 'border-[#15803D] bg-[#15803D] text-white'
                    : 'border-[#CBD5D0] bg-white text-[#14231C] hover:bg-[#F2F6F4]'
                }`}
              >
                <Crosshair className="h-4 w-4" aria-hidden="true" />
                {t.step2.toolPlaceDot}
              </button>
              <button
                type="button"
                onClick={() => setTool('pan')}
                disabled={!imageUrl}
                className={`min-h-[42px] inline-flex items-center gap-1.5 rounded-lg border px-3.5 text-[15px] font-semibold cursor-pointer disabled:opacity-40 ${
                  tool === 'pan'
                    ? 'border-[#14231C] bg-[#14231C] text-white'
                    : 'border-[#CBD5D0] bg-white text-[#14231C] hover:bg-[#F2F6F4]'
                }`}
              >
                <Hand className="h-4 w-4" aria-hidden="true" />
                {t.step2.toolDragMove}
              </button>
              <button
                type="button"
                onClick={() => onChangeDots(dots.slice(0, -1))}
                disabled={dots.length === 0}
                className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5D0] bg-white px-3 text-[15px] font-semibold text-[#14231C] hover:bg-[#F2F6F4] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <Undo2 className="h-4 w-4" aria-hidden="true" />
                {t.step2.undoDot}
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label={t.step2.zoomOut}
                onClick={() => setZoom((z) => Math.max(0.6, z / 1.25))}
                className="flex h-[42px] w-[42px] items-center justify-center rounded-lg border border-[#CBD5D0] bg-white text-[#14231C] hover:bg-[#F2F6F4] cursor-pointer"
              >
                <ZoomOut className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="font-data w-14 text-center text-sm font-semibold text-[#14231C]">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                aria-label={t.step2.zoomIn}
                onClick={() => setZoom((z) => Math.min(5, z * 1.25))}
                className="flex h-[42px] w-[42px] items-center justify-center rounded-lg border border-[#CBD5D0] bg-white text-[#14231C] hover:bg-[#F2F6F4] cursor-pointer"
              >
                <ZoomIn className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={t.step2.resetView}
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                className="flex h-[42px] w-[42px] items-center justify-center rounded-lg border border-[#CBD5D0] bg-white text-[#14231C] hover:bg-[#F2F6F4] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div
            ref={viewportRef}
            onPointerDown={handleViewportPointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onWheel={handleWheel}
            className={`relative h-[520px] w-full overflow-hidden rounded-xl border-2 border-dashed border-[#B8C6BF] bg-[#EDF2F0] select-none touch-none ${
              imageUrl && viewMode === 'photo'
                ? tool === 'dot'
                  ? 'cursor-crosshair border-solid border-[#CBD5D0]'
                  : 'cursor-grab border-solid border-[#CBD5D0]'
                : ''
            }`}
          >
            {!imageUrl ? (
              <div className="flex h-full flex-col items-center justify-center p-8 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-[#15803D] shadow-sm">
                  <Upload className="h-8 w-8" aria-hidden="true" />
                </div>
                <p className="mt-4 text-xl font-bold text-[#14231C]">{t.step2.uploadSketchBtn}</p>
                <p className="mt-1 max-w-md text-base text-[#4A5D54]">{t.step2.sketchHint}</p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-5 min-h-[50px] rounded-lg bg-[#15803D] px-6 text-lg font-semibold text-white hover:bg-[#166534] cursor-pointer"
                >
                  {t.step2.uploadSketchBtn}
                </button>
              </div>
            ) : viewMode === 'blueprint' && field ? (
              <CadBlueprintSvg field={field} lang={lang} className="h-full w-full" />
            ) : (
              <div
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px)`,
                }}
              >
                <div
                  className="relative shrink-0"
                  style={{
                    width: `${imgSize.w * getFitScale(vpSize.w, vpSize.h)}px`,
                    height: `${imgSize.h * getFitScale(vpSize.w, vpSize.h)}px`,
                    transform: `scale(${zoom})`,
                    transformOrigin: 'center center',
                  }}
                >
                  <img
                    src={imageUrl}
                    alt="Uploaded farm paper sketch"
                    onLoad={(e) => {
                      const img = e.currentTarget;
                      updateVpSize();
                      const maxBox = 900;
                      const ratio = Math.min(maxBox / img.naturalWidth, maxBox / img.naturalHeight, 1);
                      setImgSize({
                        w: Math.round(img.naturalWidth * ratio),
                        h: Math.round(img.naturalHeight * ratio),
                      });
                    }}
                    className="h-full w-full pointer-events-none"
                    draggable={false}
                  />

                  {/* Connecting Polygon SVG */}
                  {cornerDotsSorted.length >= 2 && (
                    <svg
                      viewBox={`0 0 ${imgSize.w} ${imgSize.h}`}
                      className="pointer-events-none absolute inset-0 h-full w-full"
                    >
                      <polygon
                        points={cornerDotsSorted.map((d) => `${d.canvasX},${d.canvasY}`).join(' ')}
                        fill="rgba(21, 128, 61, 0.16)"
                        stroke="#15803D"
                        strokeWidth={Math.max(2, 3 / zoom)}
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}

                  {/* Bold Numbered Draggable Dots */}
                  {dots.map((dot) => {
                    const cornerNum = cornerIndexMap.get(dot.id);
                    const badgeText =
                      dot.kind === 'corner'
                        ? `C${cornerNum}`
                        : `${DOT_BADGE_LETTER[dot.kind]}`;
                    return (
                      <button
                        key={dot.id}
                        type="button"
                        data-dot-id={dot.id}
                        onPointerDown={(e) => handleDotPointerDown(e, dot)}
                        style={{
                          left: `${(dot.canvasX / imgSize.w) * 100}%`,
                          top: `${(dot.canvasY / imgSize.h) * 100}%`,
                          backgroundColor: DOT_COLORS[dot.kind],
                          transform: `translate(-50%, -50%) scale(${1 / Math.max(0.7, Math.min(1.6, zoom))})`,
                        }}
                        className="pointer-events-auto absolute flex h-9 w-9 cursor-grab items-center justify-center rounded-full border-[3px] border-white text-sm font-bold text-white shadow-lg active:cursor-grabbing"
                        title={dot.label || t.step2.featureKinds[dot.kind]}
                      >
                        {badgeText}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Floating Toggle: Photo | Clean CAD Blueprint */}
            {imageUrl && (
              <div className="pointer-events-auto absolute top-3 right-3 z-10 flex items-center gap-1 rounded-lg border border-[#CBD5D0] bg-white/95 p-1 shadow-md">
                <button
                  type="button"
                  onClick={() => setViewMode('photo')}
                  className={`min-h-[38px] rounded-md px-3 text-sm font-semibold cursor-pointer ${
                    viewMode === 'photo' ? 'bg-[#15803D] text-white' : 'text-[#14231C] hover:bg-[#F2F6F4]'
                  }`}
                >
                  {lang === 'en' ? 'Sketch Photo' : 'స్కెచ్ ఫోటో'}
                </button>
                <button
                  type="button"
                  disabled={!field}
                  onClick={() => setViewMode('blueprint')}
                  className={`min-h-[38px] rounded-md px-3 text-sm font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    viewMode === 'blueprint' ? 'bg-[#15803D] text-white' : 'text-[#14231C] hover:bg-[#F2F6F4]'
                  }`}
                >
                  {t.step2.viewToggleBlueprint}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right column: Dots list & derived scale/area */}
        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-xl border border-[#CBD5D0] bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#14231C]">{t.step2.dotsTableTitle}</h2>
              {dots.length > 0 && (
                <button
                  type="button"
                  onClick={() => onChangeDots([])}
                  className="text-sm font-semibold text-[#991B1B] hover:underline cursor-pointer"
                >
                  {t.step2.clearDots}
                </button>
              )}
            </div>

            {dots.length === 0 ? (
              <p className="py-4 text-[15px] text-[#4A5D54]">{t.step2.noDotsYet}</p>
            ) : (
              <div className="max-h-[290px] overflow-y-auto divide-y divide-[#E6ECE9]">
                {dots.map((dot) => {
                  const cornerNum = cornerIndexMap.get(dot.id);
                  return (
                    <div key={dot.id} className="flex items-center justify-between gap-2 py-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          style={{ backgroundColor: DOT_COLORS[dot.kind] }}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                        >
                          {dot.kind === 'corner' ? `C${cornerNum}` : DOT_BADGE_LETTER[dot.kind]}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[15px] font-semibold text-[#14231C] truncate">
                            {dot.label || t.step2.featureKinds[dot.kind]}
                          </div>
                          <div className="font-data text-sm text-[#4A5D54]">
                            {dot.kind === 'corner' && cornerNum && cornerNum > 1
                              ? `${dot.distanceFromPrevRaw} ${dot.distanceUnit}`
                              : dot.kind === 'obstacle'
                                ? `R = ${dot.radiusRaw} ${dot.distanceUnit}`
                                : dot.kind === 'corner'
                                  ? (lang === 'en' ? 'Starting corner' : 'మొదటి మూల')
                                  : 'Pinned'}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setModalDot({
                            isNew: false,
                            id: dot.id,
                            canvasX: dot.canvasX,
                            canvasY: dot.canvasY,
                            kind: dot.kind,
                            distanceFromPrevRaw: dot.distanceFromPrevRaw,
                            distanceUnit: dot.distanceUnit,
                            radiusRaw: dot.radiusRaw,
                            label: dot.label,
                          });
                          setModalError('');
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[#CBD5D0] bg-white px-2.5 text-sm font-semibold text-[#1E3A2F] hover:bg-[#F2F6F4] cursor-pointer shrink-0"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        {t.step2.dotEdit}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[#CBD5D0] bg-white p-5 space-y-3">
            <h2 className="text-base font-bold text-[#14231C]">{t.step2.areaSummary}</h2>
            {!field ? (
              <p className="text-[15px] text-[#4A5D54]">{t.step2.scaleNotReady}</p>
            ) : (
              <>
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
                    <div className="text-sm text-[#4A5D54]">{t.step2.sqMeters}</div>
                    <div className="font-data text-lg font-semibold text-[#14231C]">
                      {Math.round(field.areaSqM).toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#F4F8F6] p-3">
                    <div className="text-sm text-[#4A5D54]">{t.step2.perimeter}</div>
                    <div className="font-data text-lg font-semibold text-[#14231C]">
                      {field.perimeterM.toFixed(1)} m
                    </div>
                  </div>
                </div>
                {field.scaleConsistencyNote?.hasMismatch && (
                  <div className="flex items-start gap-2 rounded-lg border border-[#F5D08A] bg-[#FFFBEB] p-3 text-sm text-[#78350F]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
                    <span>{t.step2.scaleMismatchWarn}</span>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Dot Label & Real-World Distance Modal */}
      {modalDot && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-[#CBD5D0] bg-white p-6 space-y-5 shadow-xl">
            <h3 className="text-2xl font-bold text-[#14231C]">
              {modalDot.isNew ? t.step2.modalTitleAdd : t.step2.modalTitleEdit}
            </h3>

            <div className="space-y-2">
              <div className="text-base font-bold text-[#14231C]">{t.step2.modalWhatIsDot}</div>
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    { kind: 'corner' as const, icon: MapPin, color: '#0F172A' },
                    { kind: 'borewell' as const, icon: Droplets, color: '#1D4ED8' },
                    { kind: 'mainhead' as const, icon: Filter, color: '#0F766E' },
                    { kind: 'obstacle' as const, icon: TreeDeciduous, color: '#B91C1C' },
                  ]
                ).map((opt) => {
                  const Icon = opt.icon;
                  const active = modalDot.kind === opt.kind;
                  return (
                    <button
                      key={opt.kind}
                      type="button"
                      onClick={() => setModalDot({ ...modalDot, kind: opt.kind })}
                      className={`flex min-h-[54px] items-center gap-2.5 rounded-lg border-2 px-3 py-2 text-left text-[15px] font-semibold cursor-pointer ${
                        active
                          ? 'border-[#15803D] bg-[#F0FDF4] text-[#14532D]'
                          : 'border-[#CBD5D0] bg-white text-[#1E3A2F] hover:bg-[#F5F8F6]'
                      }`}
                    >
                      <Icon className="h-5 w-5 shrink-0" style={{ color: opt.color }} aria-hidden="true" />
                      <span>{t.step2.featureKinds[opt.kind]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {modalDot.kind === 'corner' && (
              <div className="space-y-2">
                {isEditingFirstCorner() ? (
                  <p className="rounded-lg bg-[#F4F8F6] px-3.5 py-2.5 text-base text-[#2C3E35]">
                    {t.step2.modalDistFirstNote}
                  </p>
                ) : (
                  <>
                    <label className="block text-base font-bold text-[#14231C]">
                      {t.step2.modalDistLabel}
                    </label>
                    <div className="flex gap-2.5">
                      <input
                        type="number"
                        step="0.1"
                        min="0.1"
                        autoFocus
                        value={modalDot.distanceFromPrevRaw}
                        onChange={(e) =>
                          setModalDot({ ...modalDot, distanceFromPrevRaw: e.target.value })
                        }
                        placeholder={t.step3.blankPlaceholder}
                        className="font-data min-h-[50px] flex-1 rounded-lg border border-[#B8C6BF] px-3.5 text-lg text-[#14231C]"
                      />
                      <select
                        value={modalDot.distanceUnit}
                        onChange={(e) =>
                          setModalDot({ ...modalDot, distanceUnit: e.target.value as UnitLength })
                        }
                        aria-label={t.step2.modalUnitLabel}
                        className="min-h-[50px] rounded-lg border border-[#B8C6BF] bg-white px-3 text-base font-semibold text-[#14231C]"
                      >
                        <option value="m">{t.step2.meters}</option>
                        <option value="ft">{t.step2.feet}</option>
                      </select>
                    </div>
                  </>
                )}
              </div>
            )}

            {modalDot.kind === 'obstacle' && (
              <div className="space-y-2">
                <label className="block text-base font-bold text-[#14231C]">
                  {t.step2.modalObstacleRadius}
                </label>
                <div className="flex gap-2.5">
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={modalDot.radiusRaw}
                    onChange={(e) => setModalDot({ ...modalDot, radiusRaw: e.target.value })}
                    placeholder={t.step3.blankPlaceholder}
                    className="font-data min-h-[50px] flex-1 rounded-lg border border-[#B8C6BF] px-3.5 text-lg text-[#14231C]"
                  />
                  <select
                    value={modalDot.distanceUnit}
                    onChange={(e) =>
                      setModalDot({ ...modalDot, distanceUnit: e.target.value as UnitLength })
                    }
                    className="min-h-[50px] rounded-lg border border-[#B8C6BF] bg-white px-3 text-base font-semibold text-[#14231C]"
                  >
                    <option value="m">{t.step2.meters}</option>
                    <option value="ft">{t.step2.feet}</option>
                  </select>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-base font-semibold text-[#2C3E35]">
                {t.step2.modalOptionalLabel}
              </label>
              <input
                type="text"
                value={modalDot.label}
                onChange={(e) => setModalDot({ ...modalDot, label: e.target.value })}
                className="min-h-[48px] w-full rounded-lg border border-[#B8C6BF] px-3.5 text-base text-[#14231C]"
              />
            </div>

            {modalError && <p className="text-base font-semibold text-[#B91C1C]">{modalError}</p>}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              {!modalDot.isNew ? (
                <button
                  type="button"
                  onClick={() => handleDeleteDot(modalDot.id)}
                  className="min-h-[48px] inline-flex items-center gap-1.5 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-4 text-base font-semibold text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  {t.step2.deleteDot}
                </button>
              ) : (
                <span />
              )}

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalDot(null)}
                  className="min-h-[48px] rounded-lg border border-[#CBD5D0] bg-white px-5 text-base font-semibold text-[#14231C] hover:bg-[#F2F6F4] cursor-pointer"
                >
                  {t.step2.cancel}
                </button>
                <button
                  type="button"
                  onClick={handleSaveModalDot}
                  className="min-h-[48px] rounded-lg bg-[#15803D] px-6 text-base font-semibold text-white hover:bg-[#166534] cursor-pointer"
                >
                  {t.step2.saveDot}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
