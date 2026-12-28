import type { FieldGeometry, LatLng } from '../types/irrigation';
import { latLngToLocalMeters } from './geometry';

const TILE_SIZE = 256;

function lngToTileXFloat(lng: number, zoom: number): number {
  return ((lng + 180) / 360) * Math.pow(2, zoom);
}

function latToTileYFloat(lat: number, zoom: number): number {
  const rad = (lat * Math.PI) / 180;
  return (
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) *
    Math.pow(2, zoom)
  );
}

function tileXToLng(tx: number, zoom: number): number {
  return (tx / Math.pow(2, zoom)) * 360 - 180;
}

function tileYToLat(ty: number, zoom: number): number {
  const n = Math.PI - (2 * Math.PI * ty) / Math.pow(2, zoom);
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

function loadTileImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Tile blocked or unavailable'));
    img.src = url;
  });
}

export interface StitchedSatelliteResult {
  canvas: HTMLCanvasElement;
  /** Real local bounding box covered by this canvas texture relative to field centroid */
  widthM: number;
  depthM: number;
  centerX: number;
  centerY: number;
  ok: boolean;
}

/**
 * Stitches Esri World Imagery tiles aligned accurately to the field's GPS bounding box.
 * Uses CORS-enabled Image loading and tests canvas readability so WebGL never crashes
 * on tainted canvases; returns null if CORS or network blocks any tile.
 */
export async function fetchSatelliteGroundCanvas(
  field: FieldGeometry,
): Promise<StitchedSatelliteResult | null> {
  if (field.source !== 'gps' || !field.originLatLng || field.cornersLatLng.length < 3) {
    return null;
  }

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  const checkPt = (p: LatLng | null) => {
    if (!p) return;
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lng < minLng) minLng = p.lng;
    if (p.lng > maxLng) maxLng = p.lng;
  };
  field.cornersLatLng.forEach(checkPt);
  checkPt(field.borewellLatLng);
  checkPt(field.mainheadLatLng);

  // Add slight padding margin around field so satellite context frames the boundaries cleanly
  const latPad = Math.max(0.00018, (maxLat - minLat) * 0.22);
  const lngPad = Math.max(0.00018, (maxLng - minLng) * 0.22);
  minLat -= latPad;
  maxLat += latPad;
  minLng -= lngPad;
  maxLng += lngPad;

  // Choose zoom level targeting ~3-4 tiles across max span for crisp detail & fast load
  let zoom = 18;
  for (let z = 19; z >= 13; z--) {
    const txSpan = Math.abs(lngToTileXFloat(maxLng, z) - lngToTileXFloat(minLng, z));
    const tySpan = Math.abs(latToTileYFloat(minLat, z) - latToTileYFloat(maxLat, z));
    if (Math.max(txSpan, tySpan) <= 4.2) {
      zoom = z;
      break;
    }
  }

  const x0Float = lngToTileXFloat(minLng, zoom);
  const x1Float = lngToTileXFloat(maxLng, zoom);
  const y0Float = latToTileYFloat(maxLat, zoom); // north = smaller tile Y
  const y1Float = latToTileYFloat(minLat, zoom);

  const txMin = Math.floor(x0Float);
  const txMax = Math.floor(x1Float);
  const tyMin = Math.floor(y0Float);
  const tyMax = Math.floor(y1Float);

  const cols = txMax - txMin + 1;
  const rows = tyMax - tyMin + 1;
  if (cols <= 0 || rows <= 0 || cols * rows > 25) return null;

  const stitchCanvas = document.createElement('canvas');
  stitchCanvas.width = cols * TILE_SIZE;
  stitchCanvas.height = rows * TILE_SIZE;
  const ctx = stitchCanvas.getContext('2d');
  if (!ctx) return null;

  try {
    const tasks: Array<Promise<void>> = [];
    for (let tx = txMin; tx <= txMax; tx++) {
      for (let ty = tyMin; ty <= tyMax; ty++) {
        const url = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${ty}/${tx}`;
        tasks.push(
          loadTileImage(url).then((img) => {
            ctx.drawImage(img, (tx - txMin) * TILE_SIZE, (ty - tyMin) * TILE_SIZE);
          }),
        );
      }
    }
    await Promise.all(tasks);

    // Crop cleanly to the exact padded geographic bounds
    const cropX = (x0Float - txMin) * TILE_SIZE;
    const cropY = (y0Float - tyMin) * TILE_SIZE;
    const cropW = Math.max(16, (x1Float - x0Float) * TILE_SIZE);
    const cropH = Math.max(16, (y1Float - y0Float) * TILE_SIZE);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = 1024;
    outCanvas.height = Math.max(128, Math.round(1024 * (cropH / cropW)));
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) return null;
    outCtx.drawImage(stitchCanvas, cropX, cropY, cropW, cropH, 0, 0, outCanvas.width, outCanvas.height);

    // Verify canvas is not CORS-tainted before handing to WebGL
    outCtx.getImageData(0, 0, 1, 1);

    // Compute exact local-meter bounds matching the cropped rectangle
    const nwLocal = latLngToLocalMeters({ lat: tileYToLat(y0Float, zoom), lng: tileXToLng(x0Float, zoom) }, field.originLatLng);
    const seLocal = latLngToLocalMeters({ lat: tileYToLat(y1Float, zoom), lng: tileXToLng(x1Float, zoom) }, field.originLatLng);

    return {
      canvas: outCanvas,
      widthM: Math.abs(seLocal.x - nwLocal.x),
      depthM: Math.abs(nwLocal.y - seLocal.y),
      centerX: (nwLocal.x + seLocal.x) * 0.5,
      centerY: (nwLocal.y + seLocal.y) * 0.5,
      ok: true,
    };
  } catch {
    return null;
  }
}

/**
 * Generates a crisp high-contrast CAD Blueprint grid texture (fallback when CORS blocks satellite
 * tiles or when using Paper Sketch mode).
 */
export function createCadGridCanvas(widthM: number, depthM: number): HTMLCanvasElement {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F2F7FA';
  ctx.fillRect(0, 0, size, size);

  const majorStep = 10;
  const minorCount = 40;
  const stepPx = size / minorCount;

  // Minor grid lines
  ctx.strokeStyle = 'rgba(100, 136, 158, 0.22)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= minorCount; i++) {
    const p = i * stepPx;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Major grid lines
  ctx.strokeStyle = 'rgba(30, 64, 96, 0.32)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= minorCount; i += majorStep) {
    const p = i * stepPx;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Subtle corner dimension ticks
  ctx.fillStyle = 'rgba(20, 50, 75, 0.55)';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(`${widthM.toFixed(1)} m`, 20, size - 20);
  ctx.fillText(`${depthM.toFixed(1)} m`, 20, 34);

  return canvas;
}
