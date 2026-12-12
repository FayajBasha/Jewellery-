import type { JewelryItem, StoreSettings } from '../types/jewelry';
import {
  formatWeight,
  getHallmarkShortLabel,
  getPurityLabel,
  hasMetalPurity,
  resolveShareOrigin,
  roundWeight,
} from './pricing';

export const DEFAULT_STORE_FALLBACK: Pick<
  StoreSettings,
  'shopName' | 'whatsapp' | 'phone' | 'footerPhone' | 'addressLine1' | 'addressLine2' | 'websiteUrl'
> = {
  shopName: 'Raza Jewellers',
  whatsapp: '919848000000',
  phone: '+91 98480 00000',
  addressLine1: 'Tadipatri Main Bazar',
  addressLine2: 'Main Bazar, Near Clock Tower',
};

export function normalizeWhatsAppContact(raw?: string, fallback?: string): string {
  const pickDigits = (val?: string) => String(val || '').replace(/\D/g, '');
  const primary = pickDigits(raw);
  const secondary = pickDigits(fallback);
  const digits = primary || secondary || '919848000000';
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `91${digits}`;
  }
  return digits;
}

export function getComputedNetWeight(item: JewelryItem): number {
  return item.netWeight >= 0
    ? roundWeight(item.netWeight)
    : roundWeight(Math.max(0, (item.grossWeight || 0) - (item.stoneWeight || 0)));
}

export function getItemShareLink(itemId: number, settings?: Partial<StoreSettings>): string {
  const origin = resolveShareOrigin(settings?.websiteUrl);
  return `${origin}/share/${itemId}`;
}

export function getItemAbsoluteImageUrl(item: JewelryItem, settings?: Partial<StoreSettings>): string {
  const origin = resolveShareOrigin(settings?.websiteUrl);
  const raw = item.coverImageUrl || item.galleryImages?.[0] || '/images/kasu-haram.svg';
  if (raw.startsWith('data:image/')) {
    return `${origin}/api/item-image/${item.id}`;
  }
  if (raw.startsWith('http://') || raw.startsWith('https://')) {
    return raw;
  }
  return `${origin}${raw.startsWith('/') ? '' : '/'}${raw}`;
}

export function buildFriendShareMessage(item: JewelryItem, settings?: Partial<StoreSettings>): string {
  const shopName = settings?.shopName || DEFAULT_STORE_FALLBACK.shopName;
  const location = settings?.addressLine1 || DEFAULT_STORE_FALLBACK.addressLine1;
  const shareLink = getItemShareLink(item.id, settings);
  const showPurity = hasMetalPurity(item.metalPurity);
  const netWt = getComputedNetWeight(item);

  const lines = [
    shareLink,
    '',
    `*${item.name}* (${item.sku})`,
    `${showPurity ? `• Purity: ${getHallmarkShortLabel(item.metalPurity)}\n` : ''}• Category: ${item.category}${item.audience ? ` • ${item.audience}` : ''}`,
    showPurity
      ? `• Net Wt: ${formatWeight(netWt)} | Gross Wt: ${formatWeight(item.grossWeight)}`
      : `• Net Wt: ${formatWeight(netWt)} | Gross Wt: ${formatWeight(item.grossWeight)} | Stone Wt: ${formatWeight(item.stoneWeight)}`,
  ];

  if (item.description?.trim()) {
    const shortDesc = item.description.trim().slice(0, 140);
    lines.push(`• ${shortDesc}${item.description.trim().length > 140 ? '...' : ''}`);
  }

  lines.push('', `Explore at *${shopName}*, ${location}.`);
  return lines.join('\n');
}

export function buildOwnerShareMessage(item: JewelryItem, settings?: Partial<StoreSettings>): string {
  const shopName = settings?.shopName || DEFAULT_STORE_FALLBACK.shopName;
  const location = settings?.addressLine1 || DEFAULT_STORE_FALLBACK.addressLine1;
  const shareLink = getItemShareLink(item.id, settings);
  const showPurity = hasMetalPurity(item.metalPurity);
  const netWt = getComputedNetWeight(item);

  const lines = [
    shareLink,
    '',
    `Namaste ${shopName}!`,
    `WhatsApp Enquiry for this jewellery design:`,
    `• Product Name: *${item.name}*`,
    `• Product ID: #${item.id} (${item.sku})`,
    `• Category: ${item.category}${item.audience ? ` • ${item.audience}` : ''}${item.occasion && item.occasion !== 'None' ? ` • ${item.occasion}` : ''}`,
  ];

  if (showPurity) {
    lines.push(`• Purity: ${getPurityLabel(item.metalPurity)} (${getHallmarkShortLabel(item.metalPurity)})`);
  }

  lines.push(
    `• Net Wt: ${formatWeight(netWt)} | Gross Wt: ${formatWeight(item.grossWeight)} | Stone Wt: ${formatWeight(item.stoneWeight)}`,
    `• Availability: ${item.availability}`
  );

  if (item.description?.trim()) {
    const shortDesc = item.description.trim().slice(0, 140);
    lines.push(`• Details: ${shortDesc}${item.description.trim().length > 140 ? '...' : ''}`);
  }

  lines.push('', `Please share current details & showroom availability for ${location}.`);
  return lines.join('\n');
}

export function getShareChannelUrls(item: JewelryItem, settings?: Partial<StoreSettings>) {
  const shopName = settings?.shopName || DEFAULT_STORE_FALLBACK.shopName;
  const shareLink = getItemShareLink(item.id, settings);
  const friendMessage = buildFriendShareMessage(item, settings);
  const ownerMessage = buildOwnerShareMessage(item, settings);
  const waTarget = normalizeWhatsAppContact(settings?.whatsapp, settings?.footerPhone || settings?.phone);
  const showPurity = hasMetalPurity(item.metalPurity);
  const netWt = getComputedNetWeight(item);
  const shortSummary = `${item.name} — ${shopName} (${showPurity ? `${getHallmarkShortLabel(item.metalPurity)}, ` : ''}Net Wt: ${formatWeight(netWt)})`;

  return {
    shareLink,
    friendMessage,
    ownerMessage,
    shortSummary,
    whatsappOwnerUrl: `https://wa.me/${waTarget}?text=${encodeURIComponent(ownerMessage)}`,
    whatsappFriendUrl: `https://wa.me/?text=${encodeURIComponent(friendMessage)}`,
    telegramShareUrl: `https://t.me/share/url?url=${encodeURIComponent(shareLink)}&text=${encodeURIComponent(shortSummary)}`,
    emailShareUrl: `mailto:?subject=${encodeURIComponent(`${item.name} (${item.sku}) • ${shopName}`)}&body=${encodeURIComponent(friendMessage)}`,
    smsShareUrl: `sms:?&body=${encodeURIComponent(friendMessage)}`,
  };
}
