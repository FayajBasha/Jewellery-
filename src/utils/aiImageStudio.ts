export type StudioBackdrop =
  | 'ivory-silk'
  | 'pearl-white'
  | 'champagne-glow'
  | 'royal-maroon'
  | 'rose-quartz'
  | 'obsidian-velvet';

export type StudioFraming = 'standard' | 'closeup';

export const STUDIO_BACKDROPS: {
  id: StudioBackdrop;
  label: string;
  swatch: string;
}[] = [
  { id: 'ivory-silk', label: 'Ivory Silk', swatch: '#FAF7F2' },
  { id: 'pearl-white', label: 'Pearl Studio', swatch: '#FFFFFF' },
  { id: 'champagne-glow', label: 'Champagne Gold', swatch: '#F2E5CF' },
  { id: 'royal-maroon', label: 'Bridal Velvet', swatch: '#5B1422' },
  { id: 'rose-quartz', label: 'Rose Satin', swatch: '#F3DEE0' },
  { id: 'obsidian-velvet', label: 'Obsidian Velvet', swatch: '#1D1719' },
];

export interface ProcessedJewelryImage {
  originalDataUrl: string;
  cutoutDataUrl: string;
  studioDataUrl: string;
  usedAiSegmentation: boolean;
  durationMs: number;
}

export type AiWarmStatus = 'idle' | 'loading' | 'ready' | 'error';

const IMGLY_CDN_PATHS = [
  'https://staticimgly.com/@imgly/background-removal-data/1.7.0/dist/',
  'https://cdn.jsdelivr.net/npm/@imgly/background-removal-data@1.7.0/dist/',
  'https://unpkg.com/@imgly/background-removal-data@1.7.0/dist/',
];

let cachedWorkingCdn: string | null = null;
let aiWarmStatus: AiWarmStatus = 'idle';
let preloadPromise: Promise<AiWarmStatus> | null = null;
const rawMaskCache = new Map<string, string>();
const RAW_MASK_CACHE_LIMIT = 12;

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('Processing cancelled by admin', 'AbortError');
  }
}

export function getAiStudioWarmStatus(): AiWarmStatus {
  return aiWarmStatus;
}

export async function preloadAiStudioModel(): Promise<AiWarmStatus> {
  if (aiWarmStatus === 'ready') return 'ready';
  if (preloadPromise) return preloadPromise;
  aiWarmStatus = 'loading';
  preloadPromise = (async () => {
    try {
      const { preload } = await import('@imgly/background-removal');
      const cdnCandidates = cachedWorkingCdn
        ? [cachedWorkingCdn, ...IMGLY_CDN_PATHS.filter((p) => p !== cachedWorkingCdn)]
        : IMGLY_CDN_PATHS;
      for (const publicPath of cdnCandidates) {
        try {
          await preload({
            publicPath,
            model: 'isnet_quint8',
            device: 'cpu',
            proxyToWorker: true,
          });
          cachedWorkingCdn = publicPath;
          aiWarmStatus = 'ready';
          return 'ready';
        } catch {
          // try next CDN
        }
      }
      aiWarmStatus = 'error';
      return 'error';
    } catch {
      aiWarmStatus = 'error';
      return 'error';
    } finally {
      preloadPromise = null;
    }
  })();
  return preloadPromise;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function encodeCanvasToBlob(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  mime: 'image/png' | 'image/jpeg' | 'image/webp',
  quality: number
): Promise<Blob> {
  if ('convertToBlob' in canvas && typeof canvas.convertToBlob === 'function') {
    return canvas.convertToBlob({ type: mime, quality });
  }
  return new Promise<Blob>((resolve, reject) => {
    (canvas as HTMLCanvasElement).toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Canvas encoding failed'))),
      mime,
      quality
    );
  });
}

async function resizeBlobFast(
  sourceBlob: Blob,
  maxDim: number,
  options?: { preserveAlpha?: boolean; mime?: 'image/png' | 'image/jpeg' | 'image/webp'; quality?: number; signal?: AbortSignal }
): Promise<Blob> {
  throwIfAborted(options?.signal);
  const preserveAlpha = options?.preserveAlpha ?? (sourceBlob.type === 'image/png' || sourceBlob.type === 'image/webp');
  const outMime = options?.mime ?? (preserveAlpha ? 'image/webp' : 'image/jpeg');
  const quality = options?.quality ?? 0.92;

  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(sourceBlob);
    try {
      throwIfAborted(options?.signal);
      const maxSide = Math.max(bitmap.width, bitmap.height);
      const scale = Math.min(1, maxDim / Math.max(1, maxSide));
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      if (maxSide <= maxDim && sourceBlob.type === outMime && sourceBlob.size <= 1_800_000) {
        return sourceBlob;
      }
      const canvas: HTMLCanvasElement | OffscreenCanvas =
        typeof OffscreenCanvas !== 'undefined'
          ? new OffscreenCanvas(w, h)
          : Object.assign(document.createElement('canvas'), { width: w, height: h });
      const ctx = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
      if (!ctx) return sourceBlob;
      if (preserveAlpha) ctx.clearRect(0, 0, w, h);
      ctx.drawImage(bitmap, 0, 0, w, h);
      return await encodeCanvasToBlob(canvas, outMime, quality);
    } finally {
      bitmap.close();
    }
  }

  const rawUrl = await blobToDataUrl(sourceBlob);
  const img = await loadImage(rawUrl);
  const maxSide = Math.max(img.width, img.height);
  const scale = Math.min(1, maxDim / Math.max(1, maxSide));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return sourceBlob;
  if (preserveAlpha) ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return await encodeCanvasToBlob(canvas, outMime, quality);
}

/**
 * Prepares a sharp, compressed-only-when-huge Blob for non-blocking multipart upload.
 * Keeps jewellery details lossless/crisp without converting to bloated JSON base64 strings.
 */
export async function prepareDirectJewelryBlob(
  file: File,
  maxDim = 1280,
  signal?: AbortSignal
): Promise<Blob> {
  return resizeBlobFast(file, maxDim, {
    preserveAlpha: file.type === 'image/png' || file.type === 'image/webp',
    mime: file.type === 'image/png' ? 'image/png' : file.type === 'image/webp' ? 'image/webp' : 'image/jpeg',
    quality: 0.93,
    signal,
  });
}

export async function prepareDirectJewelryImage(file: File, maxDim = 960): Promise<string> {
  const blob = await prepareDirectJewelryBlob(file, maxDim);
  return blobToDataUrl(blob);
}

async function normalizeToUntouchedDataUrl(source: File | string, maxDim = 1024): Promise<string> {
  let rawUrl: string;
  if (typeof source === 'string') {
    if (source.startsWith('data:')) {
      rawUrl = source;
    } else {
      const resp = await fetch(source);
      if (!resp.ok) throw new Error(`Failed to fetch image (${resp.status})`);
      rawUrl = await blobToDataUrl(await resp.blob());
    }
  } else {
    rawUrl = await blobToDataUrl(source);
  }

  const img = await loadImage(rawUrl);
  const maxSide = Math.max(img.width, img.height);
  if (maxSide <= maxDim && rawUrl.startsWith('data:image/')) {
    return rawUrl;
  }

  const scale = Math.min(1, maxDim / maxSide);
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return rawUrl;

  const isPngLike = typeof source !== 'string'
    ? source.type === 'image/png' || source.type === 'image/webp'
    : rawUrl.startsWith('data:image/png') || rawUrl.startsWith('data:image/webp');

  if (isPngLike) {
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/png');
  }

  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.92);
}

function hasExistingTransparency(data: Uint8ClampedArray, totalPixels: number): boolean {
  let transparentCount = 0;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 245) transparentCount++;
  }
  return transparentCount > totalPixels * 0.04;
}

/**
 * Remove tiny disconnected background specks (e.g. bokeh dots) while keeping all
 * jewelry pieces such as matching earring pairs, chains, and pendant pearl drops.
 */
function despeckleAlphaMask(alpha: Uint8ClampedArray, w: number, h: number): void {
  const total = w * h;
  const labels = new Int32Array(total);
  const queue = new Int32Array(total);

  interface Comp {
    area: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  }
  const comps: Comp[] = [{ area: 0, minX: 0, maxX: 0, minY: 0, maxY: 0 }]; // 1-indexed

  for (let i = 0; i < total; i++) {
    if (alpha[i] < 60 || labels[i] !== 0) continue;
    const id = comps.length;
    let head = 0;
    let tail = 0;
    labels[i] = id;
    queue[tail++] = i;
    let minX = w;
    let maxX = 0;
    let minY = h;
    let maxY = 0;

    while (head < tail) {
      const cur = queue[head++];
      const cx = cur % w;
      const cy = (cur - cx) / w;
      if (cx < minX) minX = cx;
      if (cx > maxX) maxX = cx;
      if (cy < minY) minY = cy;
      if (cy > maxY) maxY = cy;

      if (cx > 0) {
        const n = cur - 1;
        if (alpha[n] >= 60 && labels[n] === 0) {
          labels[n] = id;
          queue[tail++] = n;
        }
      }
      if (cx + 1 < w) {
        const n = cur + 1;
        if (alpha[n] >= 60 && labels[n] === 0) {
          labels[n] = id;
          queue[tail++] = n;
        }
      }
      if (cy > 0) {
        const n = cur - w;
        if (alpha[n] >= 60 && labels[n] === 0) {
          labels[n] = id;
          queue[tail++] = n;
        }
      }
      if (cy + 1 < h) {
        const n = cur + w;
        if (alpha[n] >= 60 && labels[n] === 0) {
          labels[n] = id;
          queue[tail++] = n;
        }
      }
    }

    comps.push({ area: tail, minX, maxX, minY, maxY });
  }

  if (comps.length <= 1) return;

  let maxArea = 0;
  for (let id = 1; id < comps.length; id++) {
    if (comps[id].area > maxArea) maxArea = comps[id].area;
  }

  const areaThreshold = Math.max(48, maxArea * 0.015);
  const keep = new Uint8Array(comps.length);
  const majorIds: number[] = [];
  for (let id = 1; id < comps.length; id++) {
    if (comps[id].area >= areaThreshold) {
      keep[id] = 1;
      majorIds.push(id);
    }
  }

  // Keep small pearl drops or clasps nestled right next to major jewelry pieces
  const proximity = Math.round(Math.max(14, Math.min(w, h) * 0.03));
  for (let id = 1; id < comps.length; id++) {
    if (keep[id] || comps[id].area < 12) continue;
    const c = comps[id];
    for (const mid of majorIds) {
      const m = comps[mid];
      if (
        c.maxX >= m.minX - proximity &&
        c.minX <= m.maxX + proximity &&
        c.maxY >= m.minY - proximity &&
        c.minY <= m.maxY + proximity
      ) {
        keep[id] = 1;
        break;
      }
    }
  }

  for (let i = 0; i < total; i++) {
    const id = labels[i];
    if (id !== 0 && !keep[id]) {
      alpha[i] = 0;
    } else if (id === 0 && alpha[i] < 60) {
      // Drop stray low-alpha wisps disconnected from kept regions
      const x = i % w;
      const y = (i - x) / w;
      let nearKept = false;
      for (let dy = -2; dy <= 2 && !nearKept; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          const nid = labels[ny * w + nx];
          if (nid !== 0 && keep[nid]) {
            nearKept = true;
            break;
          }
        }
      }
      if (!nearKept) alpha[i] = 0;
    }
  }
}

/**
 * Decontaminate semi-transparent 1-2px edge fringe pixels so dark wood or bright
 * backdrop spill never halos the cutout on light or dark studio surfaces.
 * Fully opaque jewelry pixels (alpha >= 232) remain 100% untouched.
 */
function defringeSemiTransparentEdges(data: Uint8ClampedArray, w: number, h: number): void {
  const src = new Uint8ClampedArray(data);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      const a = src[p + 3];
      if (a === 0 || a >= 232) continue;

      let bestDist = 999;
      let bestP = -1;
      for (let dy = -2; dy <= 2; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -2; dx <= 2; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          const np = (ny * w + nx) * 4;
          if (src[np + 3] >= 232) {
            const d = dx * dx + dy * dy;
            if (d < bestDist) {
              bestDist = d;
              bestP = np;
            }
          }
        }
      }

      if (bestP !== -1) {
        data[p] = src[bestP];
        data[p + 1] = src[bestP + 1];
        data[p + 2] = src[bestP + 2];
      }
    }
  }
}

function trimTransparentCanvas(
  sourceCanvas: HTMLCanvasElement,
  data: Uint8ClampedArray,
  w: number,
  h: number
): string | null {
  let minX = w;
  let maxX = -1;
  let minY = h;
  let maxY = -1;
  let opaqueCount = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = data[(y * w + x) * 4 + 3];
      if (a >= 18) {
        opaqueCount++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const ratio = opaqueCount / (w * h);
  if (maxX < minX || maxY < minY || ratio < 0.01) {
    return null;
  }

  const pad = Math.round(Math.max(8, Math.min(w, h) * 0.015));
  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
  const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);

  const out = document.createElement('canvas');
  out.width = sw;
  out.height = sh;
  const outCtx = out.getContext('2d');
  if (!outCtx) return sourceCanvas.toDataURL('image/png');
  outCtx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
  return out.toDataURL('image/png');
}

/**
 * Applies the neural alpha matte onto the untouched high-resolution original RGB
 * pixels so interior jewellery design, stones, shape, and colours stay 100% authentic.
 */
async function buildRefinedCutout(
  originalDataUrl: string,
  maskDataUrl: string
): Promise<{ cutoutDataUrl: string; separated: boolean }> {
  const [origImg, maskImg] = await Promise.all([
    loadImage(originalDataUrl),
    loadImage(maskDataUrl),
  ]);

  const w = origImg.width;
  const h = origImg.height;
  const origCanvas = document.createElement('canvas');
  origCanvas.width = w;
  origCanvas.height = h;
  const origCtx = origCanvas.getContext('2d', { willReadFrequently: true });
  if (!origCtx) return { cutoutDataUrl: originalDataUrl, separated: false };

  origCtx.drawImage(origImg, 0, 0, w, h);
  const origImageData = origCtx.getImageData(0, 0, w, h);
  const data = origImageData.data;

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = w;
  maskCanvas.height = h;
  const maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true });
  if (!maskCtx) return { cutoutDataUrl: originalDataUrl, separated: false };

  maskCtx.imageSmoothingEnabled = true;
  maskCtx.imageSmoothingQuality = 'high';
  maskCtx.drawImage(maskImg, 0, 0, w, h);
  const maskData = maskCtx.getImageData(0, 0, w, h).data;

  const total = w * h;
  const alpha = new Uint8ClampedArray(total);
  let fgPixels = 0;

  for (let i = 0; i < total; i++) {
    const rawA = maskData[i * 4 + 3];
    let cleanA: number;
    if (rawA < 28) {
      cleanA = 0;
    } else if (rawA >= 220) {
      cleanA = 255;
      fgPixels++;
    } else {
      cleanA = Math.round(((rawA - 28) / 192) * 255);
      fgPixels++;
    }
    alpha[i] = cleanA;
  }

  // Reject degenerate full-opaque or empty masks
  const fgRatio = fgPixels / total;
  if (fgRatio < 0.015 || fgRatio > 0.96) {
    return { cutoutDataUrl: originalDataUrl, separated: false };
  }

  despeckleAlphaMask(alpha, w, h);

  for (let i = 0; i < total; i++) {
    data[i * 4 + 3] = alpha[i];
  }

  defringeSemiTransparentEdges(data, w, h);
  origCtx.putImageData(origImageData, 0, 0);

  const trimmed = trimTransparentCanvas(origCanvas, data, w, h);
  if (!trimmed) {
    return { cutoutDataUrl: originalDataUrl, separated: false };
  }
  return { cutoutDataUrl: trimmed, separated: true };
}

function computeFastFingerprint(text: string): string {
  let h = 2166136261;
  const step = Math.max(1, Math.floor(text.length / 256));
  for (let i = 0; i < text.length; i += step) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${text.length}:${h >>> 0}`;
}

/**
 * Fast neural subject segmentation via @imgly/background-removal:
 * - Runs `isnet_quint8` first (2x smaller, ~2-3x faster ONNX inference)
 * - Uses Web Worker (`proxyToWorker: true`) so UI stays 100% responsive
 * - Probes a fast 512px input while matte refinement composites onto the untouched 1024px RGB!
 */
async function segmentSubjectWithImgly(
  originalDataUrl: string,
  onStage?: (stage: string) => void,
  signal?: AbortSignal
): Promise<string> {
  throwIfAborted(signal);
  const cacheKey = computeFastFingerprint(originalDataUrl);
  const cachedMask = rawMaskCache.get(cacheKey);
  if (cachedMask) {
    return cachedMask;
  }

  const { removeBackground } = await import('@imgly/background-removal');
  throwIfAborted(signal);
  const res = await fetch(originalDataUrl, { signal });
  const rawBlob = await res.blob();
  // Segment a crisp 512px probe blob so preprocessing & ONNX run dramatically faster;
  // full 1024px untouched RGB jewellery details are preserved afterwards in buildRefinedCutout().
  const probeBlob = await resizeBlobFast(rawBlob, 512, {
    preserveAlpha: false,
    mime: 'image/jpeg',
    quality: 0.9,
    signal,
  });

  const cdnCandidates = cachedWorkingCdn
    ? [cachedWorkingCdn, ...IMGLY_CDN_PATHS.filter((p) => p !== cachedWorkingCdn)]
    : IMGLY_CDN_PATHS;

  let lastErr: unknown = null;

  for (const publicPath of cdnCandidates) {
    throwIfAborted(signal);
    const attempts: Array<{ model: 'isnet_quint8' | 'isnet_fp16'; proxyToWorker: boolean }> = [
      { model: 'isnet_quint8', proxyToWorker: true },
      { model: 'isnet_quint8', proxyToWorker: false },
      { model: 'isnet_fp16', proxyToWorker: false },
    ];
    for (const attempt of attempts) {
      throwIfAborted(signal);
      try {
        const blob = await removeBackground(probeBlob, {
          publicPath,
          model: attempt.model,
          device: 'cpu',
          proxyToWorker: attempt.proxyToWorker,
          rescale: true,
          output: { format: 'image/png', quality: 1 },
          progress: (key: string, current: number, total: number) => {
            if (!onStage || signal?.aborted) return;
            if (key.startsWith('fetch:') && total > 0) {
              const pct = Math.min(99, Math.round((current / total) * 100));
              onStage(`Loading AI cleaner model (${pct}%)...`);
            } else if (key.startsWith('compute:')) {
              onStage('AI removing noisy background...');
            }
          },
        });
        throwIfAborted(signal);
        cachedWorkingCdn = publicPath;
        aiWarmStatus = 'ready';
        const maskUrl = await blobToDataUrl(blob);
        if (rawMaskCache.size >= RAW_MASK_CACHE_LIMIT) {
          const oldest = rawMaskCache.keys().next().value;
          if (oldest) rawMaskCache.delete(oldest);
        }
        rawMaskCache.set(cacheKey, maskUrl);
        return maskUrl;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') throw err;
        lastErr = err;
      }
    }
  }

  throw lastErr ?? new Error('AI background model unavailable');
}

/**
 * Multi-palette border-connected fallback when completely offline/CDN-blocked.
 * Uses up to 16 border color clusters so textured/gradient borders still separate.
 */
async function extractMultiPaletteCutout(
  originalDataUrl: string
): Promise<{ cutoutDataUrl: string; separated: boolean }> {
  const img = await loadImage(originalDataUrl);
  const maxDim = 760;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { cutoutDataUrl: originalDataUrl, separated: false };

  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;
  const total = w * h;

  if (hasExistingTransparency(data, total)) {
    const trimmed = trimTransparentCanvas(canvas, data, w, h);
    return { cutoutDataUrl: trimmed || canvas.toDataURL('image/png'), separated: true };
  }

  // Collect up to 16 distinct border color clusters
  const palette: Array<[number, number, number]> = [];
  const tryAddColor = (r: number, g: number, b: number) => {
    for (const [pr, pg, pb] of palette) {
      if (Math.hypot(r - pr, g - pg, b - pb) < 26) return;
    }
    if (palette.length < 16) palette.push([r, g, b]);
  };

  const margin = Math.max(3, Math.round(Math.min(w, h) * 0.015));
  const stepX = Math.max(1, Math.floor(w / 24));
  const stepY = Math.max(1, Math.floor(h / 24));
  for (let x = 0; x < w; x += stepX) {
    const t = (margin * w + x) * 4;
    const b = ((h - 1 - margin) * w + x) * 4;
    tryAddColor(data[t], data[t + 1], data[t + 2]);
    tryAddColor(data[b], data[b + 1], data[b + 2]);
  }
  for (let y = 0; y < h; y += stepY) {
    const l = (y * w + margin) * 4;
    const r = (y * w + (w - 1 - margin)) * 4;
    tryAddColor(data[l], data[l + 1], data[l + 2]);
    tryAddColor(data[r], data[r + 1], data[r + 2]);
  }

  const visited = new Uint8Array(total);
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  const maxDistSq = 38 * 38;

  const matchesBorderPalette = (idx: number) => {
    const p = idx * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    for (let k = 0; k < palette.length; k++) {
      const dr = r - palette[k][0];
      const dg = g - palette[k][1];
      const db = b - palette[k][2];
      if (dr * dr + dg * dg + db * db <= maxDistSq) return true;
    }
    return false;
  };

  for (let x = 0; x < w; x++) {
    for (const idx of [x, (h - 1) * w + x]) {
      if (!visited[idx] && matchesBorderPalette(idx)) {
        visited[idx] = 1;
        isBg[idx] = 1;
        queue[tail++] = idx;
      }
    }
  }
  for (let y = 0; y < h; y++) {
    for (const idx of [y * w, y * w + (w - 1)]) {
      if (!visited[idx] && matchesBorderPalette(idx)) {
        visited[idx] = 1;
        isBg[idx] = 1;
        queue[tail++] = idx;
      }
    }
  }

  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % w;
    const cy = (cur - cx) / w;
    const neighbors = [
      cx > 0 ? cur - 1 : -1,
      cx + 1 < w ? cur + 1 : -1,
      cy > 0 ? cur - w : -1,
      cy + 1 < h ? cur + w : -1,
    ];
    for (const n of neighbors) {
      if (n !== -1 && !visited[n] && matchesBorderPalette(n)) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[tail++] = n;
      }
    }
  }

  const ratio = tail / total;
  if (ratio < 0.04 || ratio > 0.94) {
    return { cutoutDataUrl: originalDataUrl, separated: false };
  }

  const alpha = new Uint8ClampedArray(total);
  for (let i = 0; i < total; i++) {
    if (isBg[i]) {
      alpha[i] = 0;
    } else {
      const x = i % w;
      const y = (i - x) / w;
      let bgN = 0;
      if (x > 0 && isBg[i - 1]) bgN++;
      if (x + 1 < w && isBg[i + 1]) bgN++;
      if (y > 0 && isBg[i - w]) bgN++;
      if (y + 1 < h && isBg[i + w]) bgN++;
      alpha[i] = bgN > 0 ? Math.round(255 * Math.max(0.55, 1 - bgN * 0.14)) : 255;
    }
  }

  despeckleAlphaMask(alpha, w, h);
  for (let i = 0; i < total; i++) data[i * 4 + 3] = alpha[i];
  defringeSemiTransparentEdges(data, w, h);
  ctx.putImageData(imageData, 0, 0);

  const trimmed = trimTransparentCanvas(canvas, data, w, h);
  return {
    cutoutDataUrl: trimmed || canvas.toDataURL('image/png'),
    separated: true,
  };
}

function paintBackdrop(ctx: CanvasRenderingContext2D, size: number, backdrop: StudioBackdrop) {
  const cx = size / 2;
  const cy = size * 0.42;
  const grad = ctx.createRadialGradient(cx, cy, size * 0.04, cx, cy, size * 0.78);

  if (backdrop === 'pearl-white') {
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.68, '#FAFBFD');
    grad.addColorStop(1, '#E8ECF2');
  } else if (backdrop === 'champagne-glow') {
    grad.addColorStop(0, '#FFFDF7');
    grad.addColorStop(0.52, '#F4E6CE');
    grad.addColorStop(1, '#DEC49A');
  } else if (backdrop === 'royal-maroon') {
    grad.addColorStop(0, '#7E1E32');
    grad.addColorStop(0.58, '#581220');
    grad.addColorStop(1, '#2D070F');
  } else if (backdrop === 'rose-quartz') {
    grad.addColorStop(0, '#FFF8F8');
    grad.addColorStop(0.58, '#F3DEE0');
    grad.addColorStop(1, '#DFBCC0');
  } else if (backdrop === 'obsidian-velvet') {
    grad.addColorStop(0, '#33282B');
    grad.addColorStop(0.58, '#1D1719');
    grad.addColorStop(1, '#0D0A0B');
  } else {
    // ivory-silk
    grad.addColorStop(0, '#FFFDF9');
    grad.addColorStop(0.6, '#F7EFE2');
    grad.addColorStop(1, '#E6D4B8');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle studio horizon floor sheen so pieces look seated on silk/velvet
  const isDark = backdrop === 'royal-maroon' || backdrop === 'obsidian-velvet';
  const floorGrad = ctx.createLinearGradient(0, size * 0.7, 0, size);
  floorGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  floorGrad.addColorStop(0.35, isDark ? 'rgba(255, 232, 200, 0.04)' : 'rgba(255, 255, 255, 0.22)');
  floorGrad.addColorStop(1, isDark ? 'rgba(0, 0, 0, 0.28)' : 'rgba(130, 96, 56, 0.12)');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, size * 0.7, size, size * 0.3);
}

export async function compositeStudioImage(
  cutoutDataUrl: string,
  backdrop: StudioBackdrop,
  enhanceLighting: boolean,
  size = 900,
  framing: StudioFraming = 'standard'
): Promise<string> {
  const img = await loadImage(cutoutDataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return cutoutDataUrl;

  paintBackdrop(ctx, size, backdrop);

  const padRatio = framing === 'closeup' ? 0.065 : 0.11;
  const pad = size * padRatio;
  const avail = size - pad * 2;
  const scale = Math.min(avail / img.width, avail / img.height);
  const drawW = img.width * scale;
  const drawH = img.height * scale;
  const dx = (size - drawW) / 2;
  const dy = (size - drawH) / 2 - size * 0.025;

  const isDark = backdrop === 'royal-maroon' || backdrop === 'obsidian-velvet';

  if (enhanceLighting) {
    // Non-destructive soft studio key-light halo behind the jewelry (RGB untouched)
    const centerX = dx + drawW / 2;
    const centerY = dy + drawH / 2;
    const haloRadius = Math.max(drawW, drawH) * 0.72;
    const glow = ctx.createRadialGradient(centerX, centerY, haloRadius * 0.08, centerX, centerY, haloRadius);
    glow.addColorStop(0, isDark ? 'rgba(255, 238, 205, 0.28)' : 'rgba(255, 253, 246, 0.58)');
    glow.addColorStop(0.55, isDark ? 'rgba(255, 224, 175, 0.10)' : 'rgba(255, 250, 238, 0.22)');
    glow.addColorStop(1, 'rgba(255, 252, 245, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);
  }

  // Dynamic grounded studio pedestal shadow directly beneath the cutout
  const baseY = Math.min(size * 0.94, dy + drawH + size * 0.012);
  const spanX = Math.max(size * 0.18, drawW * 0.44);
  ctx.save();
  const shadowGrad = ctx.createRadialGradient(size / 2, baseY, spanX * 0.1, size / 2, baseY, spanX);
  shadowGrad.addColorStop(0, isDark ? 'rgba(0, 0, 0, 0.46)' : 'rgba(65, 44, 20, 0.22)');
  shadowGrad.addColorStop(0.6, isDark ? 'rgba(0, 0, 0, 0.18)' : 'rgba(65, 44, 20, 0.08)');
  shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(size / 2, baseY, spanX, size * 0.036, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Draw crisp foreground jewelry (design, stones, shape & colour preserved)
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.5)' : 'rgba(54, 34, 14, 0.24)';
  ctx.shadowBlur = Math.round(size * 0.026);
  ctx.shadowOffsetY = Math.round(size * 0.012);
  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.restore();

  return canvas.toDataURL('image/jpeg', 0.91);
}

export async function processNoisyJewelryImage(
  source: File | string,
  options: {
    backdrop: StudioBackdrop;
    enhanceLuster: boolean;
    framing?: StudioFraming;
    signal?: AbortSignal;
    onStage?: (stage: string) => void;
  }
): Promise<ProcessedJewelryImage> {
  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  throwIfAborted(options.signal);

  options.onStage?.('Preserving untouched original & analyzing image...');
  const originalDataUrl = await normalizeToUntouchedDataUrl(source, 1024);
  throwIfAborted(options.signal);

  let cutoutDataUrl = originalDataUrl;
  let separated = false;

  try {
    options.onStage?.('AI removing noisy background...');
    const rawMaskUrl = await segmentSubjectWithImgly(originalDataUrl, options.onStage, options.signal);
    throwIfAborted(options.signal);
    options.onStage?.('Refining gold & stone edges...');
    const refined = await buildRefinedCutout(originalDataUrl, rawMaskUrl);
    throwIfAborted(options.signal);
    if (refined.separated) {
      cutoutDataUrl = refined.cutoutDataUrl;
      separated = true;
    }
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err;
    console.warn('Primary AI segmentation failed, trying palette fallback:', err);
  }

  if (!separated) {
    throwIfAborted(options.signal);
    options.onStage?.('Applying smart border background cleanup...');
    const fallback = await extractMultiPaletteCutout(originalDataUrl);
    throwIfAborted(options.signal);
    cutoutDataUrl = fallback.cutoutDataUrl;
    separated = fallback.separated;
  }

  options.onStage?.('Composing luxury studio backdrop...');
  const studioDataUrl = await compositeStudioImage(
    cutoutDataUrl,
    options.backdrop,
    options.enhanceLuster,
    900,
    options.framing || 'standard'
  );
  throwIfAborted(options.signal);

  const endedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const durationMs = Math.max(1, Math.round(endedAt - startedAt));

  return {
    originalDataUrl,
    cutoutDataUrl,
    studioDataUrl,
    usedAiSegmentation: separated,
    durationMs,
  };
}
