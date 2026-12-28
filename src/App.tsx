import { useMemo, useState } from 'react';
import { getText } from './i18n/translations';
import {
  emptyInterview,
  emptySystemSpecs,
  type ChecklistItem,
  type FeatureDot,
  type InputMode,
  type InterviewAnswers,
  type Language,
  type LatLng,
  type SystemSpecs,
} from './types/irrigation';
import {
  buildGpsFieldGeometry,
  buildSketchFieldGeometry,
  generateIrrigationPlan,
} from './utils/geometry';
import { Header } from './components/Header';
import { Step1InputMethod } from './components/Step1InputMethod';
import { Step2GpsEditor } from './components/Step2GpsEditor';
import { Step2SketchDigitizer } from './components/Step2SketchDigitizer';
import { Step3IrrigationSpacing } from './components/Step3IrrigationSpacing';
import { Step4InspectorBOQ } from './components/Step4InspectorBOQ';
import { Step5Export } from './components/Step5Export';
import { StillNeededBanner } from './components/StillNeededBanner';
import { WizardProgress } from './components/WizardProgress';

interface GpsObstacleItem {
  id: string;
  label: string;
  latLng: LatLng;
  radiusM: number;
}

export default function App() {
  const [lang, setLang] = useState<Language>('en');
  const [currentStep, setCurrentStep] = useState<number>(1);

  // Strict Zero-Assumption State: every field initializes blank / null
  const [inputMode, setInputMode] = useState<InputMode>(null);

  // Mode A: GPS state (blank initially)
  const [coordsText, setCoordsText] = useState<string>('');
  const [gpsCorners, setGpsCorners] = useState<LatLng[]>([]);
  const [gpsBorewell, setGpsBorewell] = useState<LatLng | null>(null);
  const [gpsMainhead, setGpsMainhead] = useState<LatLng | null>(null);
  const [gpsObstacles, setGpsObstacles] = useState<GpsObstacleItem[]>([]);

  // Mode B: Sketch Digitizer state (blank initially)
  const [sketchImageUrl, setSketchImageUrl] = useState<string | null>(null);
  const [sketchDots, setSketchDots] = useState<FeatureDot[]>([]);

  // Step 3: Spacing & Interview state (all blank / null initially)
  const [specs, setSpecs] = useState<SystemSpecs>(() => emptySystemSpecs());
  const [interview, setInterview] = useState<InterviewAnswers>(() => emptyInterview());

  const t = getText(lang);

  // Compute exact field geometry from whichever mode is active
  const fieldGeometry = useMemo(() => {
    if (inputMode === 'gps') {
      return buildGpsFieldGeometry(gpsCorners, gpsBorewell, gpsMainhead, gpsObstacles);
    }
    if (inputMode === 'sketch') {
      return buildSketchFieldGeometry(sketchDots);
    }
    return null;
  }, [inputMode, gpsCorners, gpsBorewell, gpsMainhead, gpsObstacles, sketchDots]);

  // Compute irrigation layout & BOQ only when every required number is explicitly entered or calculated
  const plan = useMemo(() => {
    if (!fieldGeometry) return null;
    return generateIrrigationPlan(fieldGeometry, specs, interview);
  }, [fieldGeometry, specs, interview]);

  // Per-step Zero-Assumption Missing Checklists
  const step1Missing: ChecklistItem[] = !inputMode
    ? [
        {
          id: 'input-mode',
          labelEn: 'Choose GPS Coordinates or Paper Sketch Photo',
          labelTe: 'GPS కోఆర్డినేట్లు లేదా కాగితం స్కెచ్ ఫోటో ఎంచుకోండి',
          step: 1,
        },
      ]
    : [];

  const step2Missing: ChecklistItem[] = useMemo(() => {
    const items: ChecklistItem[] = [];
    if (inputMode === 'gps') {
      if (gpsCorners.length < 3) {
        items.push({
          id: 'gps-corners',
          labelEn: 'Mark at least 3 farm corners (Latitude, Longitude)',
          labelTe: 'కనీసం 3 పొలం మూలలు గుర్తించండి (Lat, Lng)',
          step: 2,
        });
      }
      if (!gpsBorewell) {
        items.push({
          id: 'gps-bore',
          labelEn: 'Pin the Borewell / Pump location on the map',
          labelTe: 'మ్యాప్‌పై బోర్‌వెల్ / పంప్ స్థానాన్ని గుర్తించండి',
          step: 2,
        });
      }
      if (!gpsMainhead) {
        items.push({
          id: 'gps-head',
          labelEn: 'Pin the Main Filter & Pump Unit location',
          labelTe: 'మెయిన్ ఫిల్టర్ & పంప్ యూనిట్ స్థానాన్ని గుర్తించండి',
          step: 2,
        });
      }
    } else if (inputMode === 'sketch') {
      if (!sketchImageUrl) {
        items.push({
          id: 'sketch-img',
          labelEn: 'Upload a photo of your hand-drawn farm map',
          labelTe: 'మీ చేత్తో గీసిన పొలం పటం ఫోటో అప్‌లోడ్ చేయండి',
          step: 2,
        });
      }
      const corners = sketchDots.filter((d) => d.kind === 'corner').sort((a, b) => a.order - b.order);
      if (corners.length < 3) {
        items.push({
          id: 'sketch-corners',
          labelEn: 'Tap at least 3 Farm Corner dots on the sketch',
          labelTe: 'స్కెచ్‌పై కనీసం 3 పొలం మూల చుక్కలు పెట్టండి',
          step: 2,
        });
      }
      const missingDist = corners.slice(1).some((d) => !(Number(d.distanceFromPrevRaw.trim()) > 0));
      if (corners.length >= 2 && missingDist) {
        items.push({
          id: 'sketch-dists',
          labelEn: 'Enter exact real-world distance for each corner after Corner #1',
          labelTe: 'మొదటి మూల తర్వాత ప్రతి మూలకు నిజమైన దూరం ఇవ్వండి',
          step: 2,
        });
      }
      if (!sketchDots.some((d) => d.kind === 'borewell')) {
        items.push({
          id: 'sketch-bore',
          labelEn: 'Tap and label the Borewell / Pump dot',
          labelTe: 'బోర్‌వెల్ / పంప్ చుక్కను గుర్తించండి',
          step: 2,
        });
      }
      if (!sketchDots.some((d) => d.kind === 'mainhead')) {
        items.push({
          id: 'sketch-head',
          labelEn: 'Tap and label the Main Filter & Pump Unit dot',
          labelTe: 'మెయిన్ ఫిల్టర్ & పంప్ యూనిట్ చుక్కను గుర్తించండి',
          step: 2,
        });
      }
    }
    return items;
  }, [inputMode, gpsCorners, gpsBorewell, gpsMainhead, sketchImageUrl, sketchDots]);

  const step3Missing: ChecklistItem[] = useMemo(() => {
    const items: ChecklistItem[] = [];
    if (!specs.systemType) {
      items.push({
        id: 'sys-type',
        labelEn: 'Choose Drip, Micro-Sprinkler, or Mini-Sprinkler',
        labelTe: 'డ్రిప్, మైక్రో-స్ప్రింక్లర్ లేదా మినీ-స్ప్రింక్లర్ ఎంచుకోండి',
        step: 3,
      });
      return items;
    }
    const isSprinkler = specs.systemType !== 'drip';
    const checkPos = (val: number | null, id: string, en: string, te: string, allowZero = false) => {
      if (val === null || !Number.isFinite(val) || (allowZero ? val < 0 : val <= 0)) {
        items.push({ id, labelEn: en, labelTe: te, step: 3 });
      }
    };
    checkPos(
      specs.rowSpacingM.value,
      'row-sp',
      isSprinkler ? 'Grid Spacing X (m)' : 'Row / Lateral Spacing (m)',
      isSprinkler ? 'గ్రిడ్ X దూరం (మీ)' : 'వరుసల / లేటరల్ దూరం (మీ)',
    );
    checkPos(
      specs.plantSpacingM.value,
      'plant-sp',
      isSprinkler ? 'Grid Spacing Y (m)' : 'Plant / Dripper Spacing (m)',
      isSprinkler ? 'గ్రిడ్ Y దూరం (మీ)' : 'మొక్కల / డ్రిప్పర్ల దూరం (మీ)',
    );
    checkPos(
      specs.emitterFlowLph.value,
      'flow',
      'Water per hour / Discharge (LPH)',
      'గంటకు నీరు / డిశ్చార్జ్ (LPH)',
    );
    if (isSprinkler) {
      checkPos(
        specs.sprinklerRadiusM.value,
        'radius',
        'Sprinkler Wetted Spray Radius (m)',
        'స్ప్రింక్లర్ తడిపే వ్యాసార్థం (మీ)',
      );
    }
    checkPos(specs.mainlineDiameterMm.value, 'main-d', 'Main Pipe Size (mm)', 'మెయిన్ పైపు సైజు (mm)');
    checkPos(specs.submainDiameterMm.value, 'sub-d', 'Branch / Submain Pipe Size (mm)', 'సబ్‌మెయిన్ పైపు సైజు (mm)');
    checkPos(specs.lateralDiameterMm.value, 'lat-d', 'Thin Row Pipe / Lateral Size (mm)', 'లేటరల్ పైపు సైజు (mm)');
    checkPos(specs.targetZones.value, 'zones', 'Number of Valve Zones', 'వాల్వ్ జోన్ల సంఖ్య');
    checkPos(
      specs.wastagePct.value,
      'wastage',
      'Extra Cutting & Wastage Allowance (%) — enter 0 for exact net',
      'అదనపు శాతం (%) — నికర కొలత కోసం 0 ఇవ్వండి',
      true,
    );
    checkPos(
      specs.lateralAngleDeg.value,
      'angle',
      'Row Direction Angle (degrees, 0 or higher)',
      'పంట వరుసల దిశ కోణం (డిగ్రీలు)',
      true,
    );
    return items;
  }, [specs]);

  const step1Complete = step1Missing.length === 0;
  const step2Complete = step1Complete && step2Missing.length === 0 && fieldGeometry !== null;
  const step3Complete = step2Complete && step3Missing.length === 0 && plan !== null;

  const maxUnlockedStep = step3Complete ? 5 : step2Complete ? 3 : step1Complete ? 2 : 1;

  const currentMissing: ChecklistItem[] =
    currentStep === 1
      ? step1Missing
      : currentStep === 2
        ? step2Missing
        : currentStep === 3
          ? step3Missing
          : [];

  const canGoNext =
    (currentStep === 1 && step1Complete) ||
    (currentStep === 2 && step2Complete) ||
    (currentStep === 3 && step3Complete) ||
    (currentStep === 4 && plan !== null);

  const goBack = () => {
    setCurrentStep((s) => Math.max(1, s - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goNext = () => {
    if (!canGoNext) return;
    setCurrentStep((s) => Math.min(5, s + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const nextLabel =
    currentStep === 3
      ? t.generateLayout
      : currentStep === 4
        ? t.goToExport
        : t.next;

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F8F7] text-[#14231C]">
      <Header lang={lang} onChangeLang={setLang} currentStep={currentStep} />
      <WizardProgress
        lang={lang}
        currentStep={currentStep}
        maxUnlockedStep={maxUnlockedStep}
        onSelectStep={(s) => {
          setCurrentStep(s);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 sm:py-8 space-y-6">
        {/* Still Needed Checklist Banner (Steps 1–3) */}
        {currentStep <= 3 && (
          <div className="no-print">
            <StillNeededBanner lang={lang} missing={currentMissing} />
          </div>
        )}

        {currentStep === 1 && (
          <Step1InputMethod
            lang={lang}
            inputMode={inputMode}
            onSelectMode={(mode) => setInputMode(mode)}
          />
        )}

        {currentStep === 2 && inputMode === 'gps' && (
          <Step2GpsEditor
            lang={lang}
            coordsText={coordsText}
            onChangeCoordsText={setCoordsText}
            cornersLatLng={gpsCorners}
            onChangeCorners={setGpsCorners}
            borewellLatLng={gpsBorewell}
            onChangeBorewell={setGpsBorewell}
            mainheadLatLng={gpsMainhead}
            onChangeMainhead={setGpsMainhead}
            obstacles={gpsObstacles}
            onChangeObstacles={setGpsObstacles}
            field={fieldGeometry}
          />
        )}

        {currentStep === 2 && inputMode === 'sketch' && (
          <Step2SketchDigitizer
            lang={lang}
            imageUrl={sketchImageUrl}
            onChangeImage={setSketchImageUrl}
            dots={sketchDots}
            onChangeDots={setSketchDots}
            field={fieldGeometry}
          />
        )}

        {currentStep === 3 && fieldGeometry && (
          <Step3IrrigationSpacing
            lang={lang}
            field={fieldGeometry}
            specs={specs}
            onChangeSpecs={setSpecs}
            interview={interview}
            onChangeInterview={setInterview}
          />
        )}

        {currentStep === 4 && fieldGeometry && plan && (
          <Step4InspectorBOQ
            lang={lang}
            field={fieldGeometry}
            specs={specs}
            plan={plan}
            interview={interview}
            gpsCorners={gpsCorners}
            gpsBorewell={gpsBorewell}
            gpsMainhead={gpsMainhead}
            gpsObstacles={gpsObstacles}
          />
        )}

        {currentStep === 5 && fieldGeometry && plan && (
          <Step5Export
            lang={lang}
            field={fieldGeometry}
            specs={specs}
            plan={plan}
            interview={interview}
            canExport={step3Complete}
          />
        )}
      </main>

      {/* Large Bottom Wizard Action Bar */}
      <footer className="no-print sticky bottom-0 z-20 border-t border-[#D7E0DC] bg-white">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={goBack}
            disabled={currentStep === 1}
            className="min-h-[54px] rounded-xl border-2 border-[#CBD5D0] bg-white px-6 text-lg font-bold text-[#14231C] hover:bg-[#F2F6F4] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
          >
            {t.back}
          </button>

          {currentStep < 5 ? (
            <button
              type="button"
              onClick={goNext}
              disabled={!canGoNext}
              className="min-h-[54px] rounded-xl bg-[#15803D] px-7 text-lg font-bold text-white hover:bg-[#166534] disabled:bg-[#CBD5D0] disabled:text-[#5B6B64] cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
            >
              {nextLabel}
            </button>
          ) : (
            <div />
          )}
        </div>
      </footer>
    </div>
  );
}
