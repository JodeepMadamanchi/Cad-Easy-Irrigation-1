import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Layers,
  Lock,
  RotateCcw,
  Sprout,
  Unlock,
} from 'lucide-react';
import type {
  FieldGeometry,
  InterviewAnswers,
  IrrigationPlan,
  Language,
  Point2D,
  SystemSpecs,
} from '../types/irrigation';
import { createCadGridCanvas, fetchSatelliteGroundCanvas } from '../utils/satelliteTexture';

type HighlightKey =
  | 'all'
  | 'mainline'
  | 'submain'
  | 'laterals'
  | 'headunit'
  | 'warnings'
  | `zone:${number}`;

interface ThreeFieldInspectorProps {
  field: FieldGeometry;
  specs: SystemSpecs;
  plan: IrrigationPlan;
  interview: InterviewAnswers;
  lang: Language;
  selectedZone: number | null;
}

const _tmpMat = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _dirVec = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function makeTextSprite(
  lines: string[],
  bgColor: string,
  textColor: string,
  borderColor: string,
  scaleWorld: number,
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const fontSize = 28;
  ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", "Noto Sans Telugu", sans-serif`;

  const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width), 64);
  const padX = 20;
  const padY = 14;
  const lineH = fontSize * 1.28;

  canvas.width = Math.ceil(maxLineW + padX * 2);
  canvas.height = Math.ceil(lines.length * lineH + padY * 2);

  // Redraw after resize
  ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", "Noto Sans Telugu", sans-serif`;
  ctx.fillStyle = bgColor;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 4;

  const r = 14;
  const w = canvas.width;
  const h = canvas.height;
  ctx.beginPath();
  ctx.moveTo(r, 2);
  ctx.lineTo(w - r, 2);
  ctx.quadraticCurveTo(w - 2, 2, w - 2, r);
  ctx.lineTo(w - 2, h - r);
  ctx.quadraticCurveTo(w - 2, h - 2, w - r, h - 2);
  ctx.lineTo(r, h - 2);
  ctx.quadraticCurveTo(2, h - 2, 2, h - r);
  ctx.lineTo(2, r);
  ctx.quadraticCurveTo(2, 2, r, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((line, idx) => {
    ctx.fillText(line, w * 0.5, padY + lineH * (idx + 0.5));
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  const aspect = w / h;
  sprite.scale.set(scaleWorld * aspect, scaleWorld, 1);
  sprite.renderOrder = 20;
  return sprite;
}

function tagHighlight(obj: THREE.Object3D, category: string, zoneIndex?: number) {
  obj.userData.highlightCategory = category;
  if (zoneIndex !== undefined) obj.userData.zoneIndex = zoneIndex;
  obj.traverse((child) => {
    child.userData.highlightCategory = category;
    if (zoneIndex !== undefined) child.userData.zoneIndex = zoneIndex;
  });
}

function buildPipeMesh(
  a: Point2D,
  b: Point2D,
  y: number,
  radius: number,
  material: THREE.Material,
  origin: Point2D,
): THREE.Mesh | null {
  const ax = a.x - origin.x;
  const az = -(a.y - origin.y);
  const bx = b.x - origin.x;
  const bz = -(b.y - origin.y);

  _dirVec.set(bx - ax, 0, bz - az);
  const len = _dirVec.length();
  if (len < 0.05) return null;

  const geo = new THREE.CylinderGeometry(radius, radius, len, 10);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set((ax + bx) * 0.5, y, (az + bz) * 0.5);
  _dirVec.normalize();
  mesh.quaternion.setFromUnitVectors(_upAxis, _dirVec);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Composite multi-part Borewell & Pump assembly seated flush at y=0 */
function buildBorewellGroup(s: number): THREE.Group {
  const g = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xbcbab2, roughness: 0.9, metalness: 0.0 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.3, metalness: 0.65 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.78 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a017, roughness: 0.25, metalness: 0.85 });

  const pad = new THREE.Mesh(new THREE.BoxGeometry(2.0 * s, 0.22 * s, 2.0 * s), concreteMat);
  pad.position.y = 0.11 * s;
  pad.castShadow = true;
  pad.receiveShadow = true;
  g.add(pad);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.42 * s, 0.48 * s, 0.36 * s, 18), concreteMat);
  collar.position.y = 0.38 * s;
  collar.castShadow = true;
  g.add(collar);

  const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.16 * s, 1.4 * s, 16), steelMat);
  riser.position.y = 0.92 * s;
  riser.castShadow = true;
  g.add(riser);

  const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * s, 0.28 * s, 0.12 * s, 18), darkMetal);
  flange.position.y = 1.62 * s;
  flange.castShadow = true;
  g.add(flange);

  const discharge = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s, 0.1 * s, 0.8 * s, 12), steelMat);
  discharge.rotation.z = Math.PI / 2;
  discharge.position.set(0.4 * s, 1.2 * s, 0);
  discharge.castShadow = true;
  g.add(discharge);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * s, 0.03 * s, 0.28 * s, 8), brassMat);
  stem.position.set(0.42 * s, 1.42 * s, 0);
  g.add(stem);

  const dial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12 * s, 0.12 * s, 0.06 * s, 16),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2, metalness: 0.1 }),
  );
  dial.rotation.x = Math.PI / 2;
  dial.position.set(0.42 * s, 1.58 * s, 0);
  g.add(dial);

  return g;
}

/** Composite multi-part Main Filter & Head Unit manifold seated flush at y=0 */
function buildHeadUnitGroup(s: number): THREE.Group {
  const g = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xc2c4be, roughness: 0.9, metalness: 0.0 });
  const filterBodyMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.34, metalness: 0.38 });
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.28, metalness: 0.55 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.38, metalness: 0.78 });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, metalness: 0.12 });

  const slab = new THREE.Mesh(new THREE.BoxGeometry(2.9 * s, 0.22 * s, 2.0 * s), concreteMat);
  slab.position.y = 0.11 * s;
  slab.receiveShadow = true;
  slab.castShadow = true;
  g.add(slab);

  [-0.6 * s, 0.6 * s].forEach((ox) => {
    const vessel = new THREE.Mesh(new THREE.CylinderGeometry(0.36 * s, 0.36 * s, 1.38 * s, 18), filterBodyMat);
    vessel.position.set(ox, 0.9 * s, 0);
    vessel.castShadow = true;
    g.add(vessel);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.36 * s, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      filterBodyMat,
    );
    dome.position.set(ox, 1.59 * s, 0);
    g.add(dome);

    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.14 * s, 0.18 * s, 12), capMat);
    topCap.position.set(ox, 1.98 * s, 0);
    g.add(topCap);
  });

  // Intake & outlet manifolds
  const lowerBar = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s, 0.1 * s, 2.4 * s, 12), pipeMat);
  lowerBar.rotation.z = Math.PI / 2;
  lowerBar.position.set(0, 0.58 * s, 0.5 * s);
  lowerBar.castShadow = true;
  g.add(lowerBar);

  const upperBar = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s, 0.1 * s, 2.4 * s, 12), pipeMat);
  upperBar.rotation.z = Math.PI / 2;
  upperBar.position.set(0, 1.15 * s, -0.5 * s);
  upperBar.castShadow = true;
  g.add(upperBar);

  const valveWheel = new THREE.Mesh(new THREE.TorusGeometry(0.15 * s, 0.032 * s, 8, 16), handleMat);
  valveWheel.position.set(0, 1.44 * s, -0.5 * s);
  g.add(valveWheel);

  return g;
}

/** Composite Zone Valve Box seated flush at y=0 */
function buildValveGroup(colorHex: string, s: number): THREE.Group {
  const g = new THREE.Group();
  const boxMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78, metalness: 0.12 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, metalness: 0.75 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(colorHex), roughness: 0.36, metalness: 0.25 });

  const chamber = new THREE.Mesh(new THREE.BoxGeometry(0.75 * s, 0.35 * s, 0.75 * s), boxMat);
  chamber.position.y = 0.175 * s;
  chamber.castShadow = true;
  chamber.receiveShadow = true;
  g.add(chamber);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * s, 0.06 * s, 0.58 * s, 10), stemMat);
  stem.position.y = 0.56 * s;
  g.add(stem);

  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.24 * s, 0.048 * s, 8, 16), wheelMat);
  wheel.rotation.x = Math.PI / 2;
  wheel.position.y = 0.88 * s;
  g.add(wheel);

  return g;
}

/** Composite multi-part Obstacle Tree */
function buildObstacleTree(radiusM: number): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.92, metalness: 0.0 });
  const leafDark = new THREE.MeshStandardMaterial({ color: 0x2f6b3a, roughness: 0.8, metalness: 0.0 });
  const leafLight = new THREE.MeshStandardMaterial({ color: 0x458b4e, roughness: 0.75, metalness: 0.0 });

  const r = Math.max(0.8, radiusM);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.12, r * 0.18, r * 1.15, 10), trunkMat);
  trunk.position.y = r * 0.57;
  trunk.castShadow = true;
  g.add(trunk);

  const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(r * 0.62, 1), leafDark);
  crown1.position.y = r * 1.35;
  crown1.castShadow = true;
  g.add(crown1);

  const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(r * 0.44, 1), leafLight);
  crown2.position.set(r * 0.25, r * 1.72, r * 0.15);
  crown2.castShadow = true;
  g.add(crown2);

  return g;
}

export function ThreeFieldInspector({
  field,
  specs,
  plan,
  interview,
  lang,
  selectedZone,
}: ThreeFieldInspectorProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [dockOpen, setDockOpen] = useState(true);
  const [webglError, setWebglError] = useState(false);

  // Interactive EduVision controls
  const [groundMode, setGroundMode] = useState<'satellite' | 'cad'>(
    field.source === 'gps' ? 'satellite' : 'cad',
  );
  const [satelliteFallbackNote, setSatelliteFallbackNote] = useState<string>('');
  const [showCrops, setShowCrops] = useState(true);
  const [explodePct, setExplodePct] = useState(0);
  const [topDownLocked, setTopDownLocked] = useState(false);
  const [highlight, setHighlight] = useState<HighlightKey>(
    selectedZone !== null ? `zone:${selectedZone}` : 'all',
  );

  // Sync external zone filter when user clicks zone pill above tabs
  useEffect(() => {
    setHighlight(selectedZone !== null ? `zone:${selectedZone}` : 'all');
  }, [selectedZone]);

  // Derived BOQ pipe counts directly from BOQ state (zero hardcoded counts!)
  const pipeSummary = useMemo(() => {
    const mainItem = plan.boq.find((b) => b.id === 'mainline');
    const subItem = plan.boq.find((b) => b.id === 'submain');
    const latItem = plan.boq.find((b) => b.id === 'lateral');
    return {
      mainSticks: mainItem?.packCount ?? 0,
      mainM: mainItem?.finalQty ?? 0,
      subSticks: subItem?.packCount ?? 0,
      subM: subItem?.finalQty ?? 0,
      latCoils: latItem?.packCount ?? 0,
      latM: latItem?.finalQty ?? 0,
    };
  }, [plan.boq]);

  const warningZoneIndices = useMemo(() => {
    const set = new Set<number>();
    plan.zones.forEach((z) => {
      if (!z.pressureOk) set.add(z.index);
    });
    return set;
  }, [plan.zones]);

  // Live refs so UI toggles never tear down WebGL canvas
  const explodeTargetRef = useRef(0);
  const showCropsRef = useRef(showCrops);
  const highlightRef = useRef<HighlightKey>(highlight);
  const topDownLockedRef = useRef(topDownLocked);
  const requestRenderRef = useRef<() => void>(() => {});
  const applyVisualStateRef = useRef<() => void>(() => {});
  const setGroundTexModeRef = useRef<(mode: 'satellite' | 'cad') => void>(() => {});
  const cameraGoalRef = useRef<{ active: boolean; pos: THREE.Vector3; target: THREE.Vector3 }>({
    active: false,
    pos: new THREE.Vector3(),
    target: new THREE.Vector3(),
  });
  const fieldSizeRef = useRef(Math.max(20, Math.max(field.bounds.width, field.bounds.height)));

  useEffect(() => {
    explodeTargetRef.current = explodePct / 100;
    requestRenderRef.current();
  }, [explodePct]);

  useEffect(() => {
    showCropsRef.current = showCrops;
    applyVisualStateRef.current();
    requestRenderRef.current();
  }, [showCrops]);

  useEffect(() => {
    highlightRef.current = highlight;
    applyVisualStateRef.current();
    requestRenderRef.current();
  }, [highlight]);

  useEffect(() => {
    setGroundTexModeRef.current(groundMode);
  }, [groundMode]);

  useEffect(() => {
    topDownLockedRef.current = topDownLocked;
    if (topDownLocked) {
      const size = fieldSizeRef.current;
      cameraGoalRef.current = {
        active: true,
        pos: new THREE.Vector3(0, size * 1.38, 0.01),
        target: new THREE.Vector3(0, 0, 0),
      };
    }
    requestRenderRef.current();
  }, [topDownLocked]);

  const setCameraPreset = (preset: 'iso' | 'head' | 'low') => {
    if (topDownLocked) setTopDownLocked(false);
    const size = fieldSizeRef.current;
    const goal = cameraGoalRef.current;
    goal.active = true;
    if (preset === 'iso') {
      goal.pos.set(size * 0.85, size * 0.68, size * 0.85);
      goal.target.set(0, 0, 0);
    } else if (preset === 'head' && field.mainhead) {
      const mx = field.mainhead.x - field.centroid.x;
      const mz = -(field.mainhead.y - field.centroid.y);
      goal.pos.set(mx + size * 0.24, size * 0.2, mz + size * 0.24);
      goal.target.set(mx, 0.5, mz);
    } else if (preset === 'low') {
      goal.pos.set(size * 0.36, size * 0.14, size * 0.58);
      goal.target.set(0, 0.2, 0);
    }
    requestRenderRef.current();
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(360, container.clientHeight);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdeebf2);
    const maxDim = Math.max(20, Math.max(field.bounds.width, field.bounds.height));
    fieldSizeRef.current = maxDim;
    scene.fog = new THREE.Fog(0xdeebf2, maxDim * 2.5, maxDim * 8.5);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.2, maxDim * 16);
    camera.position.set(maxDim * 0.85, maxDim * 0.68, maxDim * 0.85);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = maxDim * 0.1;
    controls.maxDistance = maxDim * 4.0;
    controls.target.set(0, 0, 0);
    controls.update();

    // Lighting Rig: Warm Sun Key + Cool Sky/Earth Hemisphere + Rim
    const hemi = new THREE.HemisphereLight(0xdff2ff, 0x6b705c, 0.9);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1d6, 1.55);
    sun.position.set(maxDim * 0.9, maxDim * 1.25, maxDim * 0.65);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.set(2048, 2048);
    const shadowExtent = maxDim * 0.9;
    sun.shadow.camera.left = -shadowExtent;
    sun.shadow.camera.right = shadowExtent;
    sun.shadow.camera.top = shadowExtent;
    sun.shadow.camera.bottom = -shadowExtent;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);

    const rim = new THREE.DirectionalLight(0xc2e2ff, 0.42);
    rim.position.set(-maxDim * 0.8, maxDim * 0.5, -maxDim * 0.8);
    scene.add(rim);

    // Horizon outdoor pasture base
    const groundOuter = new THREE.Mesh(
      new THREE.PlaneGeometry(maxDim * 16, maxDim * 16),
      new THREE.MeshStandardMaterial({ color: 0xcbd5c0, roughness: 0.98, metalness: 0.0 }),
    );
    groundOuter.rotation.x = -Math.PI / 2;
    groundOuter.position.y = -0.22;
    groundOuter.receiveShadow = true;
    scene.add(groundOuter);

    const origin = field.centroid;
    const pipeUnit = Math.max(0.08, Math.min(0.45, maxDim * 0.0028));
    const assetScale = Math.max(0.85, Math.min(3.4, maxDim * 0.025));

    // ---- 6 EduVision Vertical Layer Groups ----
    const groundGroup = new THREE.Group();
    const cropsGroup = new THREE.Group();
    const lateralsGroup = new THREE.Group();
    const submainsGroup = new THREE.Group();
    const mainlineGroup = new THREE.Group();
    const valvesLabelsGroup = new THREE.Group();
    const guidesGroup = new THREE.Group();

    scene.add(
      groundGroup,
      cropsGroup,
      lateralsGroup,
      submainsGroup,
      mainlineGroup,
      valvesLabelsGroup,
      guidesGroup,
    );

    // Track mesh materials for crisp Click-to-Highlight / Dimming
    const highlightableEntries: Array<{
      mesh: THREE.Mesh;
      baseOpacity: number;
      baseTransparent: boolean;
      baseEmissive?: number;
      category: string;
      zoneIndex?: number;
    }> = [];

    const registerMesh = (mesh: THREE.Mesh, category: string, zoneIndex?: number) => {
      tagHighlight(mesh, category, zoneIndex);
      const mat = mesh.material as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
      highlightableEntries.push({
        mesh,
        baseOpacity: mat.opacity,
        baseTransparent: mat.transparent,
        baseEmissive: (mat as THREE.MeshStandardMaterial).emissive
          ? (mat as THREE.MeshStandardMaterial).emissive.getHex()
          : undefined,
        category,
        zoneIndex,
      });
    };

    // ---- Layer 0: Ground Terrain + Satellite Texture / CAD Grid Fallback ----
    const cadCanvas = createCadGridCanvas(field.bounds.width, field.bounds.height);
    const cadTex = new THREE.CanvasTexture(cadCanvas);
    cadTex.colorSpace = THREE.SRGBColorSpace;
    cadTex.anisotropy = Math.max(1, renderer.capabilities.getMaxAnisotropy());

    let satTex: THREE.CanvasTexture | null = null;
    const terrainPlaneGeo = new THREE.PlaneGeometry(field.bounds.width * 1.44, field.bounds.height * 1.44);
    const terrainMat = new THREE.MeshStandardMaterial({
      map: cadTex,
      roughness: 0.96,
      metalness: 0.0,
    });
    const terrainPlane = new THREE.Mesh(terrainPlaneGeo, terrainMat);
    terrainPlane.rotation.x = -Math.PI / 2;
    terrainPlane.position.y = -0.05;
    terrainPlane.receiveShadow = true;
    groundGroup.add(terrainPlane);

    // Exact field polygon subtle rim & zone tints
    const borderPts = field.corners.map((c) => new THREE.Vector3(c.x - origin.x, 0.06, -(c.y - origin.y)));
    borderPts.push(borderPts[0].clone());
    const borderLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(borderPts),
      new THREE.LineBasicMaterial({ color: 0x0f172a }),
    );
    groundGroup.add(borderLine);

    // 3D Dimension Rulers along EVERY boundary edge
    field.edges.forEach((edge) => {
      const mx = edge.mid.x - origin.x;
      const mz = -(edge.mid.y - origin.y);
      const ft = edge.lengthM / 0.3048;
      const label = makeTextSprite(
        [`${edge.lengthM.toFixed(1)} m (${ft.toFixed(0)} ft)`],
        'rgba(255,255,255,0.95)',
        '#0F172A',
        '#94A3B8',
        Math.max(1.6, maxDim * 0.036),
      );
      label.position.set(mx, 0.9, mz);
      valvesLabelsGroup.add(label);
    });

    // System Type Badge + Area Header Sprite floating over North edge
    const sysNameEn =
      specs.systemType === 'drip'
        ? 'DRIP IRRIGATION'
        : specs.systemType === 'micro_sprinkler'
          ? 'MICRO-SPRINKLER'
          : 'MINI-SPRINKLER';
    const sysNameTe =
      specs.systemType === 'drip'
        ? 'డ్రిప్ (బిందు సేద్యం)'
        : specs.systemType === 'micro_sprinkler'
          ? 'మైక్రో-స్ప్రింక్లర్'
          : 'మినీ-స్ప్రింక్లర్';
    const topBadge = makeTextSprite(
      [
        lang === 'en' ? sysNameEn : sysNameTe,
        `${field.areaAcres.toFixed(2)} ac · ${field.areaGuntas.toFixed(1)} guntas`,
      ],
      'rgba(21,128,61,0.95)',
      '#FFFFFF',
      '#FFFFFF',
      Math.max(2.8, maxDim * 0.058),
    );
    topBadge.position.set(0, Math.max(3.5, maxDim * 0.08), -(field.bounds.maxY - origin.y) - maxDim * 0.14);
    valvesLabelsGroup.add(topBadge);

    // Load Esri satellite stitched texture if GPS mode
    let disposed = false;
    const applyGroundMode = (mode: 'satellite' | 'cad') => {
      if (mode === 'cad' || field.source !== 'gps') {
        terrainMat.map = cadTex;
        terrainMat.needsUpdate = true;
        terrainPlane.position.set(0, -0.05, 0);
        terrainPlane.scale.set(1, 1, 1);
        setSatelliteFallbackNote('');
        requestRenderRef.current();
        return;
      }

      if (satTex) {
        terrainMat.map = satTex;
        terrainMat.needsUpdate = true;
        requestRenderRef.current();
        return;
      }

      setSatelliteFallbackNote(
        lang === 'en' ? 'Loading satellite ground…' : 'శాటిలైట్ ఫోటో లోడ్ అవుతోంది…',
      );
      fetchSatelliteGroundCanvas(field).then((res) => {
        if (disposed) return;
        if (!res) {
          terrainMat.map = cadTex;
          terrainMat.needsUpdate = true;
          setSatelliteFallbackNote(
            lang === 'en'
              ? 'Satellite texture blocked by browser CORS — showing clean CAD Blueprint grid.'
              : 'శాటిలైట్ ఫోటో CORS వలన నిలిచిపోయింది — CAD బ్లూప్రింట్ గ్రిడ్ చూపిస్తున్నాము.',
          );
          requestRenderRef.current();
          return;
        }
        satTex = new THREE.CanvasTexture(res.canvas);
        satTex.colorSpace = THREE.SRGBColorSpace;
        satTex.anisotropy = Math.max(1, renderer.capabilities.getMaxAnisotropy());
        terrainMat.map = satTex;
        terrainMat.needsUpdate = true;
        terrainPlane.scale.set(
          res.widthM / (field.bounds.width * 1.44),
          res.depthM / (field.bounds.height * 1.44),
          1,
        );
        terrainPlane.position.set(
          res.centerX - origin.x,
          -0.05,
          -(res.centerY - origin.y),
        );
        setSatelliteFallbackNote('');
        requestRenderRef.current();
      });
    };
    setGroundTexModeRef.current = applyGroundMode;
    applyGroundMode(groundMode);

    // Zone colored base sheets
    plan.zones.forEach((z) => {
      if (z.polygon.length >= 3) {
        const zShape = new THREE.Shape();
        z.polygon.forEach((p, idx) => {
          const lx = p.x - origin.x;
          const ly = p.y - origin.y;
          if (idx === 0) zShape.moveTo(lx, ly);
          else zShape.lineTo(lx, ly);
        });
        zShape.closePath();
        const zGeo = new THREE.ShapeGeometry(zShape);
        zGeo.rotateX(-Math.PI / 2);
        const zMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(z.color),
          transparent: true,
          opacity: 0.16,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        const zMesh = new THREE.Mesh(zGeo, zMat);
        zMesh.position.y = 0.02 + z.index * 0.002;
        groundGroup.add(zMesh);
        registerMesh(zMesh, 'zone', z.index);
      }
    });

    // ---- Layer 1: Instanced Crops (Canopy Trees or Row Strips) ----
    const isOrchardCrop =
      interview.cropType === 'mango' ||
      interview.cropType === 'coconut' ||
      (specs.rowSpacingM.value ?? 0) >= 4.0;
    const allEmitters = plan.zones.flatMap((z) => z.emitters);

    if (isOrchardCrop && allEmitters.length > 0) {
      const maxTrees = 600;
      const tStep = allEmitters.length > maxTrees ? Math.ceil(allEmitters.length / maxTrees) : 1;
      const treePts = allEmitters.filter((_, idx) => idx % tStep === 0);
      const treeScale = Math.max(0.55, Math.min(2.2, (specs.rowSpacingM.value ?? 6) * 0.22));

      const trunkMesh = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.14 * treeScale, 0.2 * treeScale, 1.4 * treeScale, 8),
        new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.92, metalness: 0 }),
        treePts.length,
      );
      const canopyMesh = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(0.95 * treeScale, 1),
        new THREE.MeshStandardMaterial({ color: 0x2f7a3e, roughness: 0.78, metalness: 0 }),
        treePts.length,
      );

      treePts.forEach((em, idx) => {
        const tx = em.x - origin.x;
        const tz = -(em.y - origin.y);
        _tmpQuat.identity();
        _tmpScale.set(1, 1, 1);

        _tmpPos.set(tx, 0.7 * treeScale, tz);
        _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
        trunkMesh.setMatrixAt(idx, _tmpMat);

        _tmpPos.set(tx, 1.75 * treeScale, tz);
        _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
        canopyMesh.setMatrixAt(idx, _tmpMat);
      });
      trunkMesh.computeBoundingSphere();
      canopyMesh.computeBoundingSphere();
      trunkMesh.castShadow = true;
      canopyMesh.castShadow = true;
      cropsGroup.add(trunkMesh, canopyMesh);
    } else {
      // Simplified row crop strips aligned directly along clipped lateral segments
      const segs = plan.zones.flatMap((z) => z.lateralSegments);
      if (segs.length > 0) {
        const stripW = Math.max(0.28, Math.min(0.95, (specs.rowSpacingM.value ?? 1.2) * 0.36));
        const stripGeo = new THREE.BoxGeometry(stripW, 0.32, 1);
        const stripMat = new THREE.MeshStandardMaterial({
          color: 0x3f8f47,
          roughness: 0.85,
          metalness: 0,
        });
        const strips = new THREE.InstancedMesh(stripGeo, stripMat, segs.length);
        const zAxis = new THREE.Vector3(0, 0, 1);
        segs.forEach((seg, idx) => {
          const ax = seg.start.x - origin.x;
          const az = -(seg.start.y - origin.y);
          const bx = seg.end.x - origin.x;
          const bz = -(seg.end.y - origin.y);
          _dirVec.set(bx - ax, 0, bz - az);
          const len = Math.max(0.2, _dirVec.length());
          _dirVec.normalize();
          _tmpQuat.setFromUnitVectors(zAxis, _dirVec);
          _tmpPos.set((ax + bx) * 0.5, 0.18, (az + bz) * 0.5);
          _tmpScale.set(1, 1, len);
          _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
          strips.setMatrixAt(idx, _tmpMat);
        });
        strips.computeBoundingSphere();
        cropsGroup.add(strips);
      }
    }

    // ---- Layer 2: Laterals + Instanced Emitters OR Sprinkler Risers + 3D Coverage Domes ----
    plan.zones.forEach((z) => {
      z.lateralSegments.forEach((seg) => {
        const latMat = new THREE.MeshStandardMaterial({
          color: 0x0284c7,
          roughness: 0.44,
          metalness: 0.1,
        });
        const m = buildPipeMesh(seg.start, seg.end, 0.1, pipeUnit * 0.62, latMat, origin);
        if (m) {
          lateralsGroup.add(m);
          registerMesh(m, 'laterals', z.index);
        }
      });
    });

    const maxInstances = 1600;
    const eStep = allEmitters.length > maxInstances ? Math.ceil(allEmitters.length / maxInstances) : 1;
    const sampled = allEmitters.filter((_, i) => i % eStep === 0);

    if (sampled.length > 0) {
      if (specs.systemType !== 'drip') {
        const riserGeo = new THREE.CylinderGeometry(pipeUnit * 0.28, pipeUnit * 0.34, 0.72 * assetScale * 0.5, 8);
        const riserMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.32 });
        const risers = new THREE.InstancedMesh(riserGeo, riserMat, sampled.length);

        const domeGeo = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.42);
        const domeMat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.13,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const domes = new THREE.InstancedMesh(domeGeo, domeMat, sampled.length);

        const ringGeo = new THREE.RingGeometry(0.95, 1.0, 28);
        ringGeo.rotateX(-Math.PI / 2);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0x0284c7,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        });
        const rings = new THREE.InstancedMesh(ringGeo, ringMat, sampled.length);

        sampled.forEach((em, idx) => {
          const ex = em.x - origin.x;
          const ez = -(em.y - origin.y);
          _tmpQuat.identity();

          _tmpPos.set(ex, 0.2 * assetScale * 0.5, ez);
          _tmpScale.set(1, 1, 1);
          _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
          risers.setMatrixAt(idx, _tmpMat);

          const rad = em.radiusM ?? 2.0;
          _tmpPos.set(ex, 0.08, ez);
          _tmpScale.set(rad, Math.min(rad * 0.32, 2.2), rad);
          _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
          domes.setMatrixAt(idx, _tmpMat);

          _tmpPos.set(ex, 0.09, ez);
          _tmpScale.set(rad, 1, rad);
          _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
          rings.setMatrixAt(idx, _tmpMat);
        });
        risers.computeBoundingSphere();
        domes.computeBoundingSphere();
        rings.computeBoundingSphere();
        lateralsGroup.add(risers, domes, rings);
      } else {
        const dropGeo = new THREE.SphereGeometry(pipeUnit * 0.85, 8, 8);
        const dropMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.22, metalness: 0.1 });
        const drops = new THREE.InstancedMesh(dropGeo, dropMat, sampled.length);
        sampled.forEach((em, idx) => {
          _tmpQuat.identity();
          _tmpScale.set(1, 1, 1);
          _tmpPos.set(em.x - origin.x, 0.16, -(em.y - origin.y));
          _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
          drops.setMatrixAt(idx, _tmpMat);
        });
        drops.computeBoundingSphere();
        lateralsGroup.add(drops);
      }
    }

    // ---- Layer 3: Submains (Green) ----
    plan.zones.forEach((z) => {
      const isWarn = !z.pressureOk;
      z.submainSegments.forEach((seg) => {
        const subMat = new THREE.MeshStandardMaterial({
          color: isWarn ? 0xd97706 : 0x15803d,
          roughness: 0.35,
          metalness: 0.22,
        });
        const m = buildPipeMesh(seg.start, seg.end, 0.16, pipeUnit * 1.18, subMat, origin);
        if (m) {
          submainsGroup.add(m);
          registerMesh(m, isWarn ? 'warnings' : 'submain', z.index);
        }
      });
    });

    // Submain total BOQ count label
    if (plan.zones.length > 0 && pipeSummary.subSticks > 0) {
      const z0 = plan.zones[0];
      const subLabel = makeTextSprite(
        [
          lang === 'en'
            ? `Submain: ${pipeSummary.subM} m`
            : `సబ్‌మెయిన్: ${pipeSummary.subM} మీ`,
          lang === 'en'
            ? `${pipeSummary.subSticks} × 6m PVC pipes`
            : `${pipeSummary.subSticks} × 6మీ PVC పైపులు`,
        ],
        'rgba(21,128,61,0.92)',
        '#FFFFFF',
        '#FFFFFF',
        Math.max(2.0, maxDim * 0.04),
      );
      subLabel.position.set(z0.flushPoint.x - origin.x, 2.2, -(z0.flushPoint.y - origin.y));
      valvesLabelsGroup.add(subLabel);
    }

    // ---- Layer 4: Mainline (Blue) ----
    [...plan.mainlineBorewellToHead, ...plan.mainlineHeadToValves].forEach((seg) => {
      const mainMat = new THREE.MeshStandardMaterial({
        color: 0x1d4ed8,
        roughness: 0.32,
        metalness: 0.26,
      });
      const m = buildPipeMesh(seg.start, seg.end, 0.22, pipeUnit * 1.5, mainMat, origin);
      if (m) {
        mainlineGroup.add(m);
        registerMesh(m, 'mainline', seg.zoneIndex);
      }
    });

    if (field.mainhead && pipeSummary.mainSticks > 0) {
      const mainLabel = makeTextSprite(
        [
          lang === 'en'
            ? `Mainline: ${pipeSummary.mainM} m`
            : `మెయిన్: ${pipeSummary.mainM} మీ`,
          lang === 'en'
            ? `${pipeSummary.mainSticks} × 6m pipes · ${pipeSummary.latCoils} lat coils`
            : `${pipeSummary.mainSticks} × 6మీ · ${pipeSummary.latCoils} కాయిల్స్`,
        ],
        'rgba(29,78,216,0.94)',
        '#FFFFFF',
        '#FFFFFF',
        Math.max(2.2, maxDim * 0.043),
      );
      mainLabel.position.set(field.mainhead.x - origin.x, 3.8 * assetScale * 0.5 + 1.8, -(field.mainhead.y - origin.y));
      valvesLabelsGroup.add(mainLabel);
    }

    // ---- Layer 5: Valves, Borewell, Mainhead + Vertical Guide Pillars ----
    const guidePositions: Array<{ x: number; z: number; color: number }> = [];

    plan.zones.forEach((z) => {
      const vg = buildValveGroup(z.color, assetScale * 0.9);
      const vx = z.valvePoint.x - origin.x;
      const vz = -(z.valvePoint.y - origin.y);
      vg.position.set(vx, 0, vz);
      valvesLabelsGroup.add(vg);
      vg.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          registerMesh(child as THREE.Mesh, z.pressureOk ? 'zone' : 'warnings', z.index);
        }
      });

      const vLbl = makeTextSprite(
        [`V${z.index + 1}`, `${Math.round(z.zoneFlowLph).toLocaleString()} LPH`],
        z.color,
        '#FFFFFF',
        '#FFFFFF',
        Math.max(1.8, maxDim * 0.036),
      );
      vLbl.position.set(vx, 1.5 * assetScale * 0.5 + 0.8, vz);
      valvesLabelsGroup.add(vLbl);

      guidePositions.push({ x: vx, z: vz, color: new THREE.Color(z.color).getHex() });
    });

    if (field.borewell) {
      const bw = buildBorewellGroup(assetScale);
      const bx = field.borewell.x - origin.x;
      const bz = -(field.borewell.y - origin.y);
      bw.position.set(bx, 0, bz);
      valvesLabelsGroup.add(bw);
      bw.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) registerMesh(child as THREE.Mesh, 'headunit');
      });
      guidePositions.push({ x: bx, z: bz, color: 0x1d4ed8 });
    }

    if (field.mainhead) {
      const mh = buildHeadUnitGroup(assetScale);
      const mx = field.mainhead.x - origin.x;
      const mz = -(field.mainhead.y - origin.y);
      mh.position.set(mx, 0, mz);
      valvesLabelsGroup.add(mh);
      mh.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) registerMesh(child as THREE.Mesh, 'headunit');
      });
      guidePositions.push({ x: mx, z: mz, color: 0x0f766e });
    }

    // Obstacles stay anchored on Ground
    field.obstacles.forEach((obs) => {
      const tree = buildObstacleTree(obs.radiusM);
      tree.position.set(obs.position.x - origin.x, 0, -(obs.position.y - origin.y));
      groundGroup.add(tree);
    });

    // Vertical dashed guide lines (scaled vertically with explodeAmount)
    const guideLines = guidePositions.map((gp) => {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(gp.x, 0, gp.z),
        new THREE.Vector3(gp.x, 1, gp.z),
      ]);
      const line = new THREE.Line(
        geo,
        new THREE.LineBasicMaterial({ color: gp.color, transparent: true, opacity: 0.55 }),
      );
      line.visible = false;
      guidesGroup.add(line);
      return line;
    });

    // Apply highlight, crop visibility, and dimming cleanly
    const applyVisualState = () => {
      cropsGroup.visible = showCropsRef.current;
      const active = highlightRef.current;

      highlightableEntries.forEach((entry) => {
        const mat = entry.mesh.material as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
        let isLit = active === 'all';
        if (active === 'mainline') isLit = entry.category === 'mainline';
        else if (active === 'submain') isLit = entry.category === 'submain';
        else if (active === 'laterals') isLit = entry.category === 'laterals';
        else if (active === 'headunit') isLit = entry.category === 'headunit';
        else if (active === 'warnings') isLit = entry.category === 'warnings';
        else if (active.startsWith('zone:')) {
          const zIdx = Number(active.split(':')[1]);
          isLit = entry.zoneIndex === zIdx;
        }

        if (isLit) {
          mat.transparent = entry.baseTransparent;
          mat.opacity = entry.baseOpacity;
          if ((mat as THREE.MeshStandardMaterial).emissive && entry.baseEmissive !== undefined) {
            (mat as THREE.MeshStandardMaterial).emissive.setHex(
              active === 'all' ? entry.baseEmissive : 0x224433,
            );
          }
        } else {
          mat.transparent = true;
          mat.opacity = Math.min(entry.baseOpacity, 0.14);
          if ((mat as THREE.MeshStandardMaterial).emissive && entry.baseEmissive !== undefined) {
            (mat as THREE.MeshStandardMaterial).emissive.setHex(0x000000);
          }
        }
        mat.needsUpdate = true;
      });
    };
    applyVisualStateRef.current = applyVisualState;
    applyVisualState();

    // Direct 3D Raycasting Click-to-Highlight
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(
        highlightableEntries.map((h) => h.mesh),
        false,
      );
      if (hits.length > 0) {
        const hitObj = hits[0].object;
        const cat = hitObj.userData.highlightCategory as string | undefined;
        const zIdx = hitObj.userData.zoneIndex as number | undefined;
        if (cat === 'mainline') setHighlight((p) => (p === 'mainline' ? 'all' : 'mainline'));
        else if (cat === 'headunit') setHighlight((p) => (p === 'headunit' ? 'all' : 'headunit'));
        else if (cat === 'warnings') setHighlight((p) => (p === 'warnings' ? 'all' : 'warnings'));
        else if (zIdx !== undefined) {
          const key: HighlightKey = `zone:${zIdx}`;
          setHighlight((p) => (p === key ? 'all' : key));
        } else if (cat === 'submain') setHighlight((p) => (p === 'submain' ? 'all' : 'submain'));
        else if (cat === 'laterals') setHighlight((p) => (p === 'laterals' ? 'all' : 'laterals'));
      } else {
        setHighlight('all');
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // On-demand coalesced rendering with software-WebGL pacing & smooth Layer Lift damping
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();
    let currentExplode = 0;
    const maxLiftM = Math.max(8, maxDim * 0.24);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync && gl.deleteSync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync && gl.deleteSync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        if (disposed) return;
        const delta = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        renderDirty = false;

        // Smooth Layer Lift / Explode damping
        const targetExp = explodeTargetRef.current;
        if (Math.abs(currentExplode - targetExp) > 0.002) {
          currentExplode = THREE.MathUtils.damp(currentExplode, targetExp, 7, delta);
          renderDirty = true;
        } else {
          currentExplode = targetExp;
        }

        const lift = currentExplode * maxLiftM;
        cropsGroup.position.y = lift * 0.22;
        lateralsGroup.position.y = lift * 0.44;
        submainsGroup.position.y = lift * 0.64;
        mainlineGroup.position.y = lift * 0.82;
        valvesLabelsGroup.position.y = lift * 1.0;

        guideLines.forEach((line) => {
          line.visible = lift > 0.2;
          if (line.visible) {
            line.scale.set(1, lift, 1);
          }
        });

        // Smooth camera presets
        const goal = cameraGoalRef.current;
        if (goal.active) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, goal.pos.x, 6, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, goal.pos.y, 6, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, goal.pos.z, 6, delta);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, goal.target.x, 6, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, goal.target.y, 6, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, goal.target.z, 6, delta);
          if (
            camera.position.distanceTo(goal.pos) < 0.2 &&
            controls.target.distanceTo(goal.target) < 0.2
          ) {
            goal.active = false;
          } else {
            renderDirty = true;
          }
        }

        // Top-Down CAD Lock constraint
        controls.enableRotate = !topDownLockedRef.current;
        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    requestRenderRef.current = requestRender;
    controls.addEventListener('change', requestRender);
    controls.addEventListener('start', () => {
      cameraGoalRef.current.active = false;
    });

    const handleResize = () => {
      if (!container || disposed) return;
      const nw = Math.max(300, container.clientWidth);
      const nh = Math.max(360, container.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      requestRender();
    };
    window.addEventListener('resize', handleResize);
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      cadTex.dispose();
      if (satTex) satTex.dispose();
      envTex.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material.dispose();
        }
      });
      renderer.dispose();
    };
  }, [field, plan, specs.systemType, specs.rowSpacingM.value, interview.cropType, lang, pipeSummary]);

  if (webglError) {
    return (
      <div className="flex h-[560px] items-center justify-center rounded-xl border border-[#CBD5D0] bg-[#F4F8F6] p-8 text-center text-lg text-[#43564D]">
        {lang === 'en'
          ? '3D view is unavailable on this browser.'
          : 'ఈ బ్రౌజర్‌లో 3D వీక్షణ అందుబాటులో లేదు.'}
      </div>
    );
  }

  return (
    <div className="relative h-[620px] w-full overflow-hidden rounded-xl border border-[#CBD5D0] bg-[#DEEBF2]">
      {/* Dedicated WebGL Mount */}
      <div ref={mountRef} className="h-full w-full" />

      {/* Minimal Top-Left System Status Readout (solid rgba, zero backdrop-blur) */}
      <div className="pointer-events-none absolute top-3 left-3 max-w-[60%] rounded-lg border border-[#CBD5D0] bg-white/94 px-3 py-1.5 text-sm font-medium text-[#14231C]">
        {lang === 'en'
          ? 'Tap any pipe, valve, or zone in 3D to highlight · Drag to orbit · Scroll to zoom'
          : '3D లో ఏ పైపు, వాల్వ్ లేదా జోన్‌నైనా నొక్కి హైలైట్ చేయండి · తిప్పడానికి లాగండి'}
        {satelliteFallbackNote && (
          <div className="mt-0.5 text-xs font-semibold text-[#B45309]">{satelliteFallbackNote}</div>
        )}
      </div>

      {/* Collapsible Unified Bottom EduVision Control Dock */}
      <div className="absolute bottom-3 left-1/2 z-10 flex w-[96%] max-w-[1040px] -translate-x-1/2 flex-col items-center">
        <button
          type="button"
          onClick={() => setDockOpen((o) => !o)}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-t-lg border border-b-0 border-[#CBD5D0] bg-white/95 px-4 text-sm font-semibold text-[#14231C] cursor-pointer hover:bg-white"
        >
          {dockOpen ? <ChevronDown className="h-4 w-4" aria-hidden="true" /> : <ChevronUp className="h-4 w-4" aria-hidden="true" />}
          {dockOpen
            ? lang === 'en' ? 'Hide 3D Controls' : '3D కంట్రోల్స్ దాచు'
            : lang === 'en' ? 'Show 3D Controls' : '3D కంట్రోల్స్ చూపించు'}
        </button>

        {dockOpen && (
          <div className="w-full rounded-xl border border-[#CBD5D0] bg-white/96 px-4 py-3 shadow-lg space-y-2.5">
            {/* Row 1: Layer Lift Slider + Ground Toggle + Crops + Camera */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-[220px] flex-1">
                <Layers className="h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />
                <label htmlFor="layer-lift-slider" className="text-sm font-bold text-[#14231C] whitespace-nowrap">
                  {lang === 'en' ? 'Layer Lift' : 'లేయర్ లిఫ్ట్'}{' '}
                  <span className="font-data text-[#15803D]">{explodePct}%</span>
                </label>
                <input
                  id="layer-lift-slider"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={explodePct}
                  onChange={(e) => setExplodePct(Number(e.target.value))}
                  className="h-2 flex-1 cursor-pointer accent-[#15803D]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {field.source === 'gps' && (
                  <div className="flex rounded-lg border border-[#CBD5D0] bg-[#F2F6F4] p-0.5">
                    <button
                      type="button"
                      onClick={() => setGroundMode('satellite')}
                      className={`min-h-[34px] rounded-md px-2.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
                        groundMode === 'satellite' ? 'bg-[#15803D] text-white' : 'text-[#1E3A2F]'
                      }`}
                    >
                      {lang === 'en' ? 'Satellite Ground' : 'శాటిలైట్'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setGroundMode('cad')}
                      className={`min-h-[34px] rounded-md px-2.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
                        groundMode === 'cad' ? 'bg-[#15803D] text-white' : 'text-[#1E3A2F]'
                      }`}
                    >
                      {lang === 'en' ? 'CAD Grid' : 'CAD గ్రిడ్'}
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setShowCrops((c) => !c)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
                    showCrops
                      ? 'border-[#15803D] bg-[#F0FDF4] text-[#14532D]'
                      : 'border-[#CBD5D0] bg-white text-[#4A5D54]'
                  }`}
                >
                  {showCrops ? <Eye className="h-3.5 w-3.5" aria-hidden="true" /> : <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />}
                  <Sprout className="h-3.5 w-3.5" aria-hidden="true" />
                  {showCrops
                    ? lang === 'en' ? 'Crops On' : 'పంటలు కనిపిస్తున్నాయి'
                    : lang === 'en' ? 'Crops Off' : 'పంటలు దాచబడ్డాయి'}
                </button>

                <button
                  type="button"
                  onClick={() => setTopDownLocked((l) => !l)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
                    topDownLocked
                      ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                      : 'border-[#CBD5D0] bg-white text-[#1E3A2F] hover:bg-[#F2F6F4]'
                  }`}
                >
                  {topDownLocked ? <Lock className="h-3.5 w-3.5" aria-hidden="true" /> : <Unlock className="h-3.5 w-3.5" aria-hidden="true" />}
                  {lang === 'en' ? 'Top-Down CAD Lock' : 'టాప్-డౌన్ లాక్'}
                </button>

                <button
                  type="button"
                  onClick={() => setCameraPreset('head')}
                  className="min-h-[36px] rounded-lg border border-[#CBD5D0] bg-white px-2.5 text-xs font-bold text-[#1E3A2F] hover:bg-[#F2F6F4] cursor-pointer whitespace-nowrap"
                >
                  {lang === 'en' ? 'Pump & Filter' : 'పంప్ & ఫిల్టర్'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setExplodePct(0);
                    setHighlight('all');
                    setCameraPreset('iso');
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#15803D] px-3 text-xs font-bold text-white hover:bg-[#166534] cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  {lang === 'en' ? 'Reset' : 'రీసెట్'}
                </button>
              </div>
            </div>

            {/* Row 2: Interactive Highlight / Isolate Legend */}
            <div className="flex flex-wrap items-center gap-1.5 border-t border-[#E2E8E5] pt-2">
              <span className="mr-1 text-xs font-bold text-[#4A5D54]">
                {lang === 'en' ? 'Highlight:' : 'హైలైట్:'}
              </span>
              {(
                [
                  { key: 'all' as HighlightKey, label: lang === 'en' ? 'Show All' : 'అన్నీ', color: '#14231C' },
                  { key: 'mainline' as HighlightKey, label: `${lang === 'en' ? 'Mainline' : 'మెయిన్'} (${pipeSummary.mainSticks}×6m)`, color: '#1D4ED8' },
                  { key: 'submain' as HighlightKey, label: `${lang === 'en' ? 'Submains' : 'సబ్‌మెయిన్'} (${pipeSummary.subSticks}×6m)`, color: '#15803D' },
                  { key: 'laterals' as HighlightKey, label: `${lang === 'en' ? 'Laterals' : 'లేటరల్స్'} (${pipeSummary.latCoils} coils)`, color: '#0284C7' },
                  { key: 'headunit' as HighlightKey, label: lang === 'en' ? 'Borewell & Filter' : 'బోర్ & ఫిల్టర్', color: '#0F766E' },
                ]
              ).map((item) => {
                const active = highlight === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setHighlight(active && item.key !== 'all' ? 'all' : item.key)}
                    className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      active
                        ? 'border-[#14231C] bg-[#14231C] text-white'
                        : 'border-[#CBD5D0] bg-[#F8FAF9] text-[#1E3A2F] hover:bg-white'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    {item.label}
                  </button>
                );
              })}

              {warningZoneIndices.size > 0 && (
                <button
                  type="button"
                  onClick={() => setHighlight((p) => (p === 'warnings' ? 'all' : 'warnings'))}
                  className={`inline-flex min-h-[32px] items-center gap-1 rounded-md border px-2.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
                    highlight === 'warnings'
                      ? 'border-[#B45309] bg-[#B45309] text-white'
                      : 'border-[#F5D08A] bg-[#FFFBEB] text-[#92400E]'
                  }`}
                >
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  {lang === 'en' ? `Pressure Warnings (${warningZoneIndices.size})` : `ప్రెషర్ హెచ్చరిక (${warningZoneIndices.size})`}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
