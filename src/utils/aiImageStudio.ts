export type StudioBackdrop = 'ivory-silk' | 'pearl-white' | 'champagne-glow' | 'royal-maroon';

export const STUDIO_BACKDROPS: {
  id: StudioBackdrop;
  label: string;
  swatch: string;
}[] = [
  { id: 'ivory-silk', label: 'Ivory Silk', swatch: '#FAF7F2' },
  { id: 'pearl-white', label: 'Pearl Studio', swatch: '#FFFFFF' },
  { id: 'champagne-glow', label: 'Champagne Gold', swatch: '#F2E5CF' },
  { id: 'royal-maroon', label: 'Bridal Velvet', swatch: '#5B1422' },
];

export interface ProcessedJewelryImage {
  originalDataUrl: string;
  cutoutDataUrl: string;
  studioDataUrl: string;
  usedAiSegmentation: boolean;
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

export async function prepareDirectJewelryImage(file: File, maxDim = 960): Promise<string> {
  const rawUrl = await blobToDataUrl(file);
  const img = await loadImage(rawUrl);
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return rawUrl;

  if (file.type === 'image/png' || file.type === 'image/webp') {
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/png');
  }

  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.9);
}

async function resizeOriginalUntouched(file: File, maxDim = 1024): Promise<string> {
  const rawUrl = await blobToDataUrl(file);
  const img = await loadImage(rawUrl);
  if (Math.max(img.width, img.height) <= maxDim) {
    return rawUrl;
  }
  const scale = maxDim / Math.max(img.width, img.height);
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return rawUrl;

  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.92);
}

/**
 * Edge-connected studio background matte:
 * Only removes border-connected background pixels matching the outer edge colors.
 * Never alters any interior jewellery pixels (design, stones, shape, or colour).
 */
async function extractBorderConnectedCutout(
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

  // Already transparent? Preserve exact cutout
  let alphaTransparentCount = 0;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 245) alphaTransparentCount++;
  }
  if (alphaTransparentCount > w * h * 0.04) {
    return { cutoutDataUrl: canvas.toDataURL('image/png'), separated: true };
  }

  // Sample outer border pixels to build a clean background palette
  const samples: Array<[number, number, number]> = [];
  const stepX = Math.max(1, Math.floor(w / 16));
  const stepY = Math.max(1, Math.floor(h / 16));
  for (let x = 0; x < w; x += stepX) {
    const top = x * 4;
    const bot = ((h - 1) * w + x) * 4;
    samples.push([data[top], data[top + 1], data[top + 2]]);
    samples.push([data[bot], data[bot + 1], data[bot + 2]]);
  }
  for (let y = 0; y < h; y += stepY) {
    const left = y * w * 4;
    const right = (y * w + (w - 1)) * 4;
    samples.push([data[left], data[left + 1], data[left + 2]]);
    samples.push([data[right], data[right + 1], data[right + 2]]);
  }

  // Compute median background reference color
  const rs = samples.map((s) => s[0]).sort((a, b) => a - b);
  const gs = samples.map((s) => s[1]).sort((a, b) => a - b);
  const bs = samples.map((s) => s[2]).sort((a, b) => a - b);
  const mid = Math.floor(samples.length / 2);
  const bgR = rs[mid];
  const bgG = gs[mid];
  const bgB = bs[mid];

  // Check if border itself is mostly uniform enough to separate safely
  const deviations = samples.map((s) =>
    Math.hypot(s[0] - bgR, s[1] - bgG, s[2] - bgB)
  );
  const sortedDev = [...deviations].sort((a, b) => a - b);
  const p75Dev = sortedDev[Math.floor(sortedDev.length * 0.75)] || 0;
  if (p75Dev > 55) {
    return { cutoutDataUrl: originalDataUrl, separated: false };
  }

  const threshold = Math.min(48, Math.max(24, p75Dev * 1.45 + 16));
  const visited = new Uint8Array(w * h);
  const isBg = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const isBgPixel = (idx: number) => {
    const p = idx * 4;
    const dr = data[p] - bgR;
    const dg = data[p + 1] - bgG;
    const db = data[p + 2] - bgB;
    return Math.sqrt(dr * dr + dg * dg + db * db) <= threshold;
  };

  for (let x = 0; x < w; x++) {
    const top = x;
    const bot = (h - 1) * w + x;
    if (!visited[top] && isBgPixel(top)) {
      visited[top] = 1;
      isBg[top] = 1;
      queue[tail++] = top;
    }
    if (!visited[bot] && isBgPixel(bot)) {
      visited[bot] = 1;
      isBg[bot] = 1;
      queue[tail++] = bot;
    }
  }
  for (let y = 0; y < h; y++) {
    const left = y * w;
    const right = y * w + (w - 1);
    if (!visited[left] && isBgPixel(left)) {
      visited[left] = 1;
      isBg[left] = 1;
      queue[tail++] = left;
    }
    if (!visited[right] && isBgPixel(right)) {
      visited[right] = 1;
      isBg[right] = 1;
      queue[tail++] = right;
    }
  }

  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % w;
    const cy = (cur - cx) / w;
    if (cx > 0) {
      const n = cur - 1;
      if (!visited[n] && isBgPixel(n)) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[tail++] = n;
      }
    }
    if (cx + 1 < w) {
      const n = cur + 1;
      if (!visited[n] && isBgPixel(n)) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[tail++] = n;
      }
    }
    if (cy > 0) {
      const n = cur - w;
      if (!visited[n] && isBgPixel(n)) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[tail++] = n;
      }
    }
    if (cy + 1 < h) {
      const n = cur + w;
      if (!visited[n] && isBgPixel(n)) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[tail++] = n;
      }
    }
  }

  const ratio = tail / (w * h);
  if (ratio < 0.04 || ratio > 0.94) {
    return { cutoutDataUrl: originalDataUrl, separated: false };
  }

  // Zero out background alpha, gently feather 1px border transition without altering foreground RGB
  for (let i = 0; i < w * h; i++) {
    if (isBg[i]) {
      data[i * 4 + 3] = 0;
    } else {
      const x = i % w;
      const y = (i - x) / w;
      let bgNeighbors = 0;
      if (x > 0 && isBg[i - 1]) bgNeighbors++;
      if (x + 1 < w && isBg[i + 1]) bgNeighbors++;
      if (y > 0 && isBg[i - w]) bgNeighbors++;
      if (y + 1 < h && isBg[i + w]) bgNeighbors++;
      if (bgNeighbors > 0) {
        data[i * 4 + 3] = Math.round(255 * Math.max(0.55, 1 - bgNeighbors * 0.14));
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return { cutoutDataUrl: canvas.toDataURL('image/png'), separated: true };
}

function paintBackdrop(ctx: CanvasRenderingContext2D, size: number, backdrop: StudioBackdrop) {
  const cx = size / 2;
  const cy = size * 0.44;
  const grad = ctx.createRadialGradient(cx, cy, size * 0.05, cx, cy, size * 0.72);

  if (backdrop === 'pearl-white') {
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.75, '#F8F9FA');
    grad.addColorStop(1, '#ECEFF3');
  } else if (backdrop === 'champagne-glow') {
    grad.addColorStop(0, '#FFFDF7');
    grad.addColorStop(0.55, '#F5E9D3');
    grad.addColorStop(1, '#E3CCA6');
  } else if (backdrop === 'royal-maroon') {
    grad.addColorStop(0, '#781D2F');
    grad.addColorStop(0.65, '#5B1422');
    grad.addColorStop(1, '#340912');
  } else {
    grad.addColorStop(0, '#FFFDF9');
    grad.addColorStop(0.65, '#F7EFE2');
    grad.addColorStop(1, '#EADCC6');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.fillStyle = backdrop === 'royal-maroon' ? 'rgba(0,0,0,0.34)' : 'rgba(90, 66, 37, 0.11)';
  ctx.beginPath();
  ctx.ellipse(size / 2, size * 0.85, size * 0.28, size * 0.035, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export async function compositeStudioImage(
  cutoutDataUrl: string,
  backdrop: StudioBackdrop,
  enhanceLighting: boolean,
  size = 760
): Promise<string> {
  const img = await loadImage(cutoutDataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return cutoutDataUrl;

  paintBackdrop(ctx, size, backdrop);

  // Fit foreground cleanly with generous studio padding; never distort jewelry colors/contrast/saturation
  const pad = size * 0.1;
  const avail = size - pad * 2;
  const scale = Math.min(avail / img.width, avail / img.height);
  const drawW = img.width * scale;
  const drawH = img.height * scale;
  const dx = (size - drawW) / 2;
  const dy = (size - drawH) / 2 - size * 0.02;

  if (enhanceLighting) {
    // Soft ambient backlight behind the subject only (leaves jewelry RGB untouched)
    const glow = ctx.createRadialGradient(size / 2, size * 0.48, size * 0.06, size / 2, size * 0.48, size * 0.42);
    glow.addColorStop(0, 'rgba(255, 252, 245, 0.45)');
    glow.addColorStop(1, 'rgba(255, 252, 245, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);
  }

  ctx.save();
  ctx.shadowColor = backdrop === 'royal-maroon' ? 'rgba(0, 0, 0, 0.42)' : 'rgba(58, 38, 16, 0.22)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 12;
  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.restore();

  return canvas.toDataURL('image/jpeg', 0.9);
}

export async function processNoisyJewelryImage(
  file: File,
  options: {
    backdrop: StudioBackdrop;
    enhanceLuster: boolean;
    onStage?: (stage: string) => void;
  }
): Promise<ProcessedJewelryImage> {
  options.onStage?.('Preserving untouched original & analyzing background...');
  const originalDataUrl = await resizeOriginalUntouched(file, 1024);

  const { cutoutDataUrl, separated } = await extractBorderConnectedCutout(originalDataUrl);

  options.onStage?.('Generating studio preview (design & colour preserved)...');
  const studioDataUrl = await compositeStudioImage(
    cutoutDataUrl,
    options.backdrop,
    options.enhanceLuster
  );

  return {
    originalDataUrl,
    cutoutDataUrl,
    studioDataUrl,
    usedAiSegmentation: separated,
  };
}
