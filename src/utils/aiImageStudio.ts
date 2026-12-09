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

export async function prepareDirectJewelryImage(file: File, maxDim = 760): Promise<string> {
  const rawUrl = await blobToDataUrl(file);
  const img = await loadImage(rawUrl);
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.round(img.width * scale);
  const h = Math.round(img.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return rawUrl;

  ctx.fillStyle = '#F5E8D5';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.84);
}

async function resizeFileToDataUrl(file: File, maxDim = 760): Promise<string> {
  const rawUrl = await blobToDataUrl(file);
  const img = await loadImage(rawUrl);
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.round(img.width * scale);
  const h = Math.round(img.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return rawUrl;

  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.92);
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
    // ivory-silk
    grad.addColorStop(0, '#FFFDF9');
    grad.addColorStop(0.65, '#F7EFE2');
    grad.addColorStop(1, '#EADCC6');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Soft studio pedestal shadow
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
  enhanceLuster: boolean,
  size = 760
): Promise<string> {
  const img = await loadImage(cutoutDataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return cutoutDataUrl;

  paintBackdrop(ctx, size, backdrop);

  // Fit foreground cleanly with generous studio padding
  const pad = size * 0.11;
  const avail = size - pad * 2;
  const scale = Math.min(avail / img.width, avail / img.height);
  const drawW = img.width * scale;
  const drawH = img.height * scale;
  const dx = (size - drawW) / 2;
  const dy = (size - drawH) / 2 - size * 0.02;

  ctx.save();
  if (enhanceLuster) {
    ctx.filter = 'contrast(1.08) brightness(1.05) saturate(1.12)';
  }
  ctx.shadowColor = backdrop === 'royal-maroon' ? 'rgba(0, 0, 0, 0.45)' : 'rgba(58, 38, 16, 0.24)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 14;
  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.restore();

  return canvas.toDataURL('image/jpeg', 0.86);
}

export async function processNoisyJewelryImage(
  file: File,
  options: {
    backdrop: StudioBackdrop;
    enhanceLuster: boolean;
    onStage?: (stage: string) => void;
  }
): Promise<ProcessedJewelryImage> {
  options.onStage?.('Preparing high-resolution image...');
  const originalDataUrl = await resizeFileToDataUrl(file, 1024);

  let cutoutDataUrl = originalDataUrl;
  let usedAiSegmentation = false;

  try {
    options.onStage?.('Loading AI model & removing noisy background...');
    const { removeBackground } = await import('@imgly/background-removal');
    const res = await fetch(originalDataUrl);
    const inputBlob = await res.blob();
    const removedBlob = await removeBackground(inputBlob, {
      model: 'isnet_quint8',
      output: { format: 'image/png', quality: 0.92 },
    });
    cutoutDataUrl = await blobToDataUrl(removedBlob);
    usedAiSegmentation = true;
  } catch (err) {
    console.warn('AI background segmentation fallback triggered:', err);
    // Cleanly crop & enhance even if offline/WASM blocked
    usedAiSegmentation = false;
  }

  options.onStage?.('Applying luxury studio lighting & backdrop...');
  const studioDataUrl = await compositeStudioImage(
    cutoutDataUrl,
    options.backdrop,
    options.enhanceLuster
  );

  return {
    originalDataUrl,
    cutoutDataUrl,
    studioDataUrl,
    usedAiSegmentation,
  };
}
