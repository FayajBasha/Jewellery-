import type {
  DiscountType,
  MakingChargesType,
  MetalPurity,
  MetalRate,
  WeightPrecision,
} from '../types/jewelry';

let activeWeightPrecision: WeightPrecision = 3;

export function setActiveWeightPrecision(precision: unknown): WeightPrecision {
  const num = Number(precision);
  activeWeightPrecision = num === 2 || num === 4 ? num : 3;
  return activeWeightPrecision;
}

export function getActiveWeightPrecision(): WeightPrecision {
  return activeWeightPrecision;
}

export interface PriceBreakdown {
  netWeight: number;
  ratePerGram: number;
  metalValue: number;
  wastageGrams: number;
  wastageValue: number;
  makingChargesAmount: number;
  stoneCharges: number;
  subtotal: number;
  gstAmount: number;
  originalTotal: number;
  discountSavings: number;
  hasDiscount: boolean;
  discountLabel: string;
  totalEstimate: number;
}

export function roundWeight(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.round(value * 100000) / 100000;
}

export function calculateNetWeight(grossWeight: number, stoneWeight: number): number {
  return roundWeight(Math.max(0, (Number(grossWeight) || 0) - (Number(stoneWeight) || 0)));
}

export function getRateForPurity(rates: MetalRate[], purity: MetalPurity): number {
  const match = rates.find((r) => r.purityKey === purity);
  return match ? match.ratePerGram : 0;
}

export function calculatePriceBreakdown(params: {
  grossWeight: number;
  stoneWeight: number;
  netWeight?: number;
  wastagePercent: number;
  makingChargesType?: MakingChargesType;
  makingCharges: number;
  stoneCharges: number;
  gstApplicable: boolean;
  discountType?: DiscountType;
  discountValue?: number;
  ratePerGram: number;
}): PriceBreakdown {
  const netWeight =
    params.netWeight !== undefined && params.netWeight >= 0
      ? roundWeight(params.netWeight)
      : calculateNetWeight(params.grossWeight, params.stoneWeight);

  const ratePerGram = Math.max(0, Number(params.ratePerGram) || 0);
  const wastagePercent = Math.max(0, Number(params.wastagePercent) || 0);
  const makingRaw = Math.max(0, Number(params.makingCharges) || 0);
  const stoneCharges = Math.max(0, Number(params.stoneCharges) || 0);

  const metalValue = Math.round(netWeight * ratePerGram);
  const wastageGrams = roundWeight(netWeight * (wastagePercent / 100));
  const wastageValue = Math.round(wastageGrams * ratePerGram);

  const makingChargesAmount =
    params.makingChargesType === 'percent'
      ? Math.round(metalValue * (makingRaw / 100))
      : Math.round(makingRaw);

  const subtotal = metalValue + wastageValue + makingChargesAmount + stoneCharges;
  const gstAmount = params.gstApplicable ? Math.round(subtotal * 0.03) : 0;
  const originalTotal = subtotal + gstAmount;

  const dType = params.discountType || 'none';
  const dVal = Math.max(0, Number(params.discountValue) || 0);
  let discountSavings = 0;
  let discountLabel = '';

  if (dType === 'percent' && dVal > 0 && originalTotal > 0) {
    const pct = Math.min(95, dVal);
    discountSavings = Math.round(originalTotal * (pct / 100));
    discountLabel = `${pct}% OFF`;
  } else if (dType === 'flat' && dVal > 0 && originalTotal > 0) {
    discountSavings = Math.min(originalTotal, Math.round(dVal));
    discountLabel = `Save ${formatINR(discountSavings)}`;
  }

  const totalEstimate = Math.max(0, originalTotal - discountSavings);

  return {
    netWeight,
    ratePerGram,
    metalValue,
    wastageGrams,
    wastageValue,
    makingChargesAmount,
    stoneCharges,
    subtotal,
    gstAmount,
    originalTotal,
    discountSavings,
    hasDiscount: discountSavings > 0,
    discountLabel,
    totalEstimate,
  };
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount || 0));
}

export function formatWeight(grams: number, precision?: WeightPrecision): string {
  const digits = precision === 2 || precision === 3 || precision === 4 ? precision : activeWeightPrecision;
  return `${(Number(grams) || 0).toFixed(digits)} g`;
}

export function normalizeIndianMobileInput(value: string): string {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export function isValidIndianMobileInput(value: string): boolean {
  return /^[6-9]\d{9}$/.test(normalizeIndianMobileInput(value));
}

export function isValidEmailInput(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value || '').trim());
}

export function hasMetalPurity(purity: MetalPurity | string | undefined | null): boolean {
  return Boolean(purity && purity !== 'NONE');
}

export function resolveShareOrigin(websiteUrl?: string): string {
  const envPublic = String(import.meta.env?.VITE_PUBLIC_SITE_URL || '').trim().replace(/\/+$/, '');
  const normalizedEnv = envPublic
    ? /^https?:\/\//i.test(envPublic)
      ? envPublic
      : `https://${envPublic}`
    : '';

  const configured = String(websiteUrl || '').trim().replace(/\/+$/, '');
  const normalizedConfigured = configured
    ? /^https?:\/\//i.test(configured)
      ? configured
      : `https://${configured}`
    : '';

  if (typeof window === 'undefined') return normalizedEnv || normalizedConfigured;
  const { hostname, origin } = window.location;
  const isLocal =
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname);

  if (!isLocal) return normalizedEnv || origin;
  return normalizedEnv || normalizedConfigured || origin;
}

export function getPurityLabel(purity: MetalPurity): string {
  switch (purity) {
    case '24K':
      return '24K Gold (999)';
    case '22K':
      return '22K Gold (916)';
    case '18K':
      return '18K Gold (750)';
    case '999_SILVER':
      return '999 Pure Silver';
    case 'NONE':
      return '';
  }
}

export function getPurityShortLabel(purity: MetalPurity): string {
  switch (purity) {
    case '24K':
      return '24K • 999';
    case '22K':
      return '22K KDM • 916';
    case '18K':
      return '18K KDM • 750';
    case '999_SILVER':
      return '999 Silver';
    case 'NONE':
      return '';
  }
}

export function getHallmarkShortLabel(purity: MetalPurity): string {
  switch (purity) {
    case '24K':
      return '24K • 999 Hallmark';
    case '22K':
      return '22K KDM • 916';
    case '18K':
      return '18K KDM • 750';
    case '999_SILVER':
      return '999 Pure Silver';
    case 'NONE':
      return '';
  }
}

export function getHallmarkFullLabel(purity: MetalPurity): string {
  switch (purity) {
    case '24K':
      return '24 Carat • 999 Pure Gold Hallmark';
    case '22K':
      return '22 Carat • 916 BIS KDM Hallmark';
    case '18K':
      return '18 Carat • 750 BIS KDM Hallmark';
    case '999_SILVER':
      return '999 Pure Silver • Certified Hallmark';
    case 'NONE':
      return '';
  }
}
