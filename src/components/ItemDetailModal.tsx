import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Heart,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  RotateCcw,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { JewelryItem, StoreSettings } from '../types/jewelry';
import {
  formatWeight,
  getHallmarkFullLabel,
  getHallmarkShortLabel,
  getPurityLabel,
  hasMetalPurity,
  resolveShareOrigin,
  roundWeight,
} from '../utils/pricing';

interface ItemDetailModalProps {
  item: JewelryItem | null;
  settings: StoreSettings;
  isFavorite: boolean;
  onToggleFavorite: (item: JewelryItem) => void;
  onClose: () => void;
}

export function ItemDetailModal({
  item,
  settings,
  isFavorite,
  onToggleFavorite,
  onClose,
}: ItemDetailModalProps) {
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [shareCopied, setShareCopied] = useState(false);

  const panStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(null);
  const pinchRef = useRef<{ dist: number; startZoom: number } | null>(null);

  useEffect(() => {
    setSelectedImageIdx(0);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setShareCopied(false);
  }, [item]);

  if (!item) return null;

  const images = item.galleryImages.length > 0 ? item.galleryImages : [item.coverImageUrl];
  const activeImg = images[selectedImageIdx] || item.coverImageUrl;

  const computedNetWeight =
    item.netWeight >= 0
      ? roundWeight(item.netWeight)
      : roundWeight(Math.max(0, (item.grossWeight || 0) - (item.stoneWeight || 0)));

  const showPurity = hasMetalPurity(item.metalPurity);
  const shareOrigin = resolveShareOrigin(settings.websiteUrl);
  const itemShareLink = `${shareOrigin}/share/${item.id}`;
  const isLocalOnlyLink = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])/i.test(itemShareLink);

  // Clean Myntra/Amazon-style WhatsApp link preview message sent directly to the Owner / Admin WhatsApp number
  const adminEnquiryMessage =
    `${itemShareLink}\n\n` +
    `Namaste ${settings.shopName}!\n` +
    `WhatsApp Enquiry for this ornament:\n` +
    `• ${item.name} (${item.sku})\n` +
    `• Category: ${item.category}\n` +
    (showPurity
      ? `• Purity: ${getPurityLabel(item.metalPurity)} (${getHallmarkShortLabel(item.metalPurity)})\n`
      : '') +
    `• Net Wt: ${formatWeight(computedNetWeight)} | Gross Wt: ${formatWeight(
      item.grossWeight
    )} | Stone Wt: ${formatWeight(item.stoneWeight)}\n\n` +
    `Please share availability & showroom visit timings for Tadipatri Main Bazar.`;

  const whatsappEnquiryUrl = `https://wa.me/${settings.whatsapp.replace(
    /\D/g,
    ''
  )}?text=${encodeURIComponent(adminEnquiryMessage)}`;

  // Friend/Relative share text with the direct Myntra-style clickable blue URL link
  const friendShareMessage =
    `${itemShareLink}\n\n` +
    `Check out "${item.name}" at ${settings.shopName}, Tadipatri Main Bazar!\n` +
    `${showPurity ? `${getHallmarkShortLabel(item.metalPurity)} • ` : ''}Net Wt: ${formatWeight(
      computedNetWeight
    )} (${item.category})`;

  const whatsappFriendShareUrl = `https://wa.me/?text=${encodeURIComponent(friendShareMessage)}`;
  const telegramShareUrl = `https://t.me/share/url?url=${encodeURIComponent(
    itemShareLink
  )}&text=${encodeURIComponent(
    `${item.name} — ${settings.shopName} (${showPurity ? `${getHallmarkShortLabel(item.metalPurity)}, ` : ''}Net Wt: ${formatWeight(computedNetWeight)})`
  )}`;
  const emailShareUrl = `mailto:?subject=${encodeURIComponent(
    `${item.name} (${item.sku}) • ${settings.shopName}`
  )}&body=${encodeURIComponent(friendShareMessage)}`;
  const smsShareUrl = `sms:?&body=${encodeURIComponent(friendShareMessage)}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard?.writeText(itemShareLink);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2500);
    } catch {
      // ignore clipboard error
    }
  };

  const handleShareToFriends = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${item.name} — ${settings.shopName}`,
          text:
            `Check out "${item.name}" at ${settings.shopName} (` +
            `${showPurity ? `${getHallmarkShortLabel(item.metalPurity)}, ` : ''}Net Wt: ${formatWeight(
              computedNetWeight
            )})\n\n`,
          url: itemShareLink,
        });
        return;
      } catch {
        // User cancelled or share failed; fall back to opening WhatsApp friend picker
      }
    }
    await handleCopyLink();
    window.open(whatsappFriendShareUrl, '_blank', 'noopener,noreferrer');
  };

  const updateZoom = (nextZoom: number) => {
    const clamped = Math.min(4, Math.max(1, Number(nextZoom.toFixed(2))));
    setZoom(clamped);
    if (clamped <= 1) setPan({ x: 0, y: 0 });
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchRef.current = { dist: Math.hypot(dx, dy), startZoom: zoom };
      panStartRef.current = null;
    } else if (e.touches.length === 1 && zoom > 1) {
      panStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        origX: pan.x,
        origY: pan.y,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const scaleFactor = dist / Math.max(1, pinchRef.current.dist);
      updateZoom(pinchRef.current.startZoom * scaleFactor);
    } else if (e.touches.length === 1 && panStartRef.current && zoom > 1) {
      const dx = e.touches[0].clientX - panStartRef.current.x;
      const dy = e.touches[0].clientY - panStartRef.current.y;
      setPan({ x: panStartRef.current.origX + dx, y: panStartRef.current.origY + dy });
    }
  };

  const handleTouchEnd = () => {
    pinchRef.current = null;
    panStartRef.current = null;
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (zoom <= 1) return;
    panStartRef.current = { x: e.clientX, y: e.clientY, origX: pan.x, origY: pan.y };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!panStartRef.current || zoom <= 1) return;
    setPan({
      x: panStartRef.current.origX + (e.clientX - panStartRef.current.x),
      y: panStartRef.current.origY + (e.clientY - panStartRef.current.y),
    });
  };

  const handleMouseUp = () => {
    panStartRef.current = null;
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:p-5 bg-[#5C1623]/80 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.25 }}
          className="relative w-full max-w-5xl max-h-[93vh] bg-[#F5E8D5] rounded-3xl shadow-2xl border-2 border-[#C89B42] overflow-hidden flex flex-col text-[#521621]"
        >
          {/* Top Modal Bar */}
          <div className="px-4 sm:px-6 py-3 bg-[#831B2C] text-[#F5E8D5] border-b border-[#C89B42]/45 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              {showPurity && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#C89B42] text-[#521621] text-[11px] font-bold shrink-0">
                  {getPurityLabel(item.metalPurity)}
                </span>
              )}
              <span className="text-xs text-[#EBC97D] font-mono-num truncate">
                {item.sku} • {item.category}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="w-8 h-8 rounded-full bg-[#942134] hover:bg-[#C89B42] hover:text-[#521621] text-[#F5E8D5] border border-[#C89B42]/50 flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="overflow-y-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
            {/* Left Column: Studio Photo View with Pinch/Touch/Button Zoom ONLY */}
            <div className="lg:col-span-6 space-y-3">
              <div
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
                onDoubleClick={() => updateZoom(zoom > 1 ? 1 : 2.2)}
                className={`relative aspect-square rounded-2xl overflow-hidden bg-gradient-to-br from-[#EAD5B8] to-[#DFC39D] border-2 border-[#C89B42]/60 shadow-inner flex items-center justify-center select-none touch-none ${
                  zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
                }`}
              >
                <img
                  src={activeImg || '/images/kasu-haram.svg'}
                  alt={item.name}
                  draggable={false}
                  onError={(e) => {
                    if (!e.currentTarget.dataset.fb) {
                      e.currentTarget.dataset.fb = '1';
                      e.currentTarget.src = '/images/kasu-haram.svg';
                    }
                  }}
                  style={{
                    transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                  }}
                  className="w-full h-full object-contain transition-transform duration-75"
                />

                <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#831B2C]/85 text-[#F5E8D5] text-[10px] font-semibold border border-[#C89B42]/40 backdrop-blur-sm">
                  Pinch or Tap + / − to Zoom ({zoom.toFixed(1)}x)
                </div>

                {showPurity && (
                  <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#942134]/90 text-[#EBC97D] text-[10px] font-bold shadow border border-[#C89B42]/45">
                    {getHallmarkShortLabel(item.metalPurity)}
                  </div>
                )}
              </div>

              {/* Clean Zoom In / Zoom Out Controls */}
              <div className="bg-[#EAD5B8] rounded-2xl p-2.5 sm:p-3 border border-[#C89B42]/50 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
                  <div className="flex items-center gap-1 sm:gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateZoom(zoom - 0.35)}
                      aria-label="Zoom out"
                      className="px-2.5 sm:px-3 py-1.5 rounded-full bg-[#F5E8D5] border border-[#C89B42]/50 text-[#831B2C] text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#942134] hover:text-[#F5E8D5] transition"
                    >
                      <ZoomOut className="w-3.5 h-3.5" /> Zoom Out
                    </button>
                    <span className="font-mono-num text-[11px] sm:text-xs font-bold text-[#831B2C] px-0.5 sm:px-1">
                      {zoom.toFixed(1)}x
                    </span>
                    <button
                      type="button"
                      onClick={() => updateZoom(zoom + 0.35)}
                      aria-label="Zoom in"
                      className="px-2.5 sm:px-3 py-1.5 rounded-full bg-[#F5E8D5] border border-[#C89B42]/50 text-[#831B2C] text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#942134] hover:text-[#F5E8D5] transition"
                    >
                      <ZoomIn className="w-3.5 h-3.5" /> Zoom In
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => updateZoom(1)}
                    className="px-2.5 sm:px-3 py-1.5 rounded-full bg-[#F5E8D5] border border-[#C89B42]/50 text-[#831B2C] text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#942134] hover:text-[#F5E8D5] transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset
                  </button>
                </div>

                <div className="flex items-center gap-3 text-[11px] font-semibold text-[#831B2C]">
                  <span className="shrink-0">Zoom Level</span>
                  <input
                    type="range"
                    min="1"
                    max="4"
                    step="0.1"
                    value={zoom}
                    onChange={(e) => updateZoom(Number(e.target.value))}
                    className="flex-1 accent-[#942134]"
                  />
                </div>
              </div>

              {images.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {images.map((url, idx) => (
                    <button
                      key={url + idx}
                      type="button"
                      onClick={() => {
                        setSelectedImageIdx(idx);
                        updateZoom(1);
                      }}
                      className={`w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer bg-[#EAD5B8] ${
                        idx === selectedImageIdx
                          ? 'border-[#942134] shadow'
                          : 'border-[#C89B42]/40 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={url || '/images/kasu-haram.svg'}
                        alt=""
                        onError={(e) => {
                          if (!e.currentTarget.dataset.fb) {
                            e.currentTarget.dataset.fb = '1';
                            e.currentTarget.src = '/images/kasu-haram.svg';
                          }
                        }}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right Column: Final Price (with Discount if applicable) & Net/Gross/Stone Weights ONLY */}
            <div className="lg:col-span-6 flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-800 text-[#F5E8D5] text-xs font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {item.availability}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#942134] text-[#F5E8D5] text-xs font-semibold">
                      {item.audience || 'Women'}&apos;s Collection
                    </span>
                    {item.occasion && item.occasion !== 'None' && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#E3BDB7] border border-[#C99D46]/55 text-[#731624] text-xs font-semibold">
                        {item.occasion}
                      </span>
                    )}
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#831B2C] leading-tight">
                    {item.name}
                  </h2>
                </div>

                {/* Certified Hallmark KDM & Purity Guarantee Card (Hidden when Admin selects None) */}
                {showPurity && (
                  <div className="bg-gradient-to-br from-[#942134] to-[#831B2C] text-[#F2E2C9] rounded-2xl p-4 sm:p-5 border border-[#E7C882] shadow-md">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs text-[#EBC97D] font-bold uppercase tracking-wider">
                        Certified Hallmark KDM Purity
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#C89B42] text-[#521621] text-[11px] font-bold">
                        {getHallmarkShortLabel(item.metalPurity)}
                      </span>
                    </div>

                    <div className="font-display text-2xl sm:text-3xl font-bold text-[#EBC97D] mt-1.5 leading-snug">
                      {getHallmarkFullLabel(item.metalPurity)}
                    </div>

                    <p className="text-[11px] text-[#EAD5B8]/90 mt-2 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#EBC97D] shrink-0" />
                      Visit Raza Jewel, Tadipatri Main Bazar for live caratmeter testing &amp; showroom billing.
                    </p>
                  </div>
                )}

                {/* Description */}
                {item.description && (
                  <p className="text-sm text-[#831B2C] leading-relaxed">{item.description}</p>
                )}

                {/* Weight Specifications ONLY: Gross, Stone, Net Weight (NO Wastage!) */}
                <div className="bg-[#E3BDB7] rounded-2xl border border-[#C99D46]/55 overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#942134] text-[#F2E2C9] flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider">
                      Ornament Weight Specifications
                    </span>
                    <Sparkles className="w-3.5 h-3.5 text-[#EBC97D]" />
                  </div>

                  <div className="p-2.5 sm:p-4 grid grid-cols-3 gap-1.5 sm:gap-2.5 text-center">
                    <div className="bg-[#F5E8D5] rounded-xl p-2 sm:p-3 border border-[#C89B42]/45 min-w-0">
                      <div className="text-[10px] sm:text-[11px] text-[#6E3A37] font-medium truncate">Gross Weight</div>
                      <div className="font-mono-num font-bold text-[#521621] text-xs sm:text-base mt-0.5 whitespace-nowrap">
                        {formatWeight(item.grossWeight)}
                      </div>
                    </div>
                    <div className="bg-[#F5E8D5] rounded-xl p-2 sm:p-3 border border-[#C89B42]/45 min-w-0">
                      <div className="text-[10px] sm:text-[11px] text-[#6E3A37] font-medium truncate">Stone Weight</div>
                      <div className="font-mono-num font-bold text-[#521621] text-xs sm:text-base mt-0.5 whitespace-nowrap">
                        {formatWeight(item.stoneWeight)}
                      </div>
                    </div>
                    <div className="bg-[#942134] rounded-xl p-2 sm:p-3 border border-[#C89B42] min-w-0">
                      <div className="text-[10px] sm:text-[11px] text-[#EBC97D] font-semibold truncate">Net Weight</div>
                      <div className="font-mono-num font-bold text-[#F5E8D5] text-xs sm:text-base mt-0.5 whitespace-nowrap">
                        {formatWeight(computedNetWeight)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons: Favourites + WhatsApp Enquiry Now (Owner) + Share (Friends/Family) */}
              <div className="space-y-2.5 pt-2">
                <a
                  href={whatsappEnquiryUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-3.5 px-4 rounded-full bg-emerald-800 text-[#F2E2C9] hover:bg-emerald-900 font-bold text-sm flex items-center justify-center gap-2 transition shadow-md"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp Enquiry Now (To Showroom Owner)
                </a>

                <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2 sm:gap-2.5">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(item)}
                    className={`py-2.5 px-3 rounded-full font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      isFavorite
                        ? 'bg-[#C89B42] text-[#521621] hover:brightness-105'
                        : 'bg-[#942134] text-[#F5E8D5] hover:bg-[#831B2C]'
                    }`}
                  >
                    <Heart className={`w-4 h-4 shrink-0 ${isFavorite ? 'fill-current' : ''}`} />
                    {isFavorite ? 'Saved' : 'Add to Favourites'}
                  </button>

                  <button
                    type="button"
                    onClick={handleShareToFriends}
                    className="py-2.5 px-3 rounded-full border-2 border-[#C89B42] bg-[#EAD5B8] hover:bg-[#DFC39D] text-[#731624] font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 shrink-0 text-[#942134]" />
                    {shareCopied ? 'Link Copied!' : 'Share with Friends'}
                  </button>
                </div>

                {/* Multi-Channel Share & Direct Clickable Blue Product Link */}
                <div className="bg-[#EFE0C6] rounded-2xl px-3.5 py-2.5 border border-[#C89B42]/55 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E3A37]">
                      Share Clickable Link
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#942134] hover:text-[#731624] cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      {shareCopied ? 'Copied!' : 'Copy Link'}
                    </button>
                  </div>
                  <a
                    href={itemShareLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 underline underline-offset-2 break-all"
                  >
                    <span>{itemShareLink}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
                    <a
                      href={whatsappFriendShareUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="py-1.5 px-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold flex items-center justify-center gap-1 transition"
                    >
                      <MessageCircle className="w-3 h-3 shrink-0" />
                      <span>WhatsApp</span>
                    </a>
                    <a
                      href={telegramShareUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="py-1.5 px-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold flex items-center justify-center gap-1 transition"
                    >
                      <Send className="w-3 h-3 shrink-0" />
                      <span>Telegram</span>
                    </a>
                    <a
                      href={emailShareUrl}
                      className="py-1.5 px-2 rounded-xl bg-[#942134] hover:bg-[#831B2C] text-[#F5E8D5] text-[11px] font-bold flex items-center justify-center gap-1 transition"
                    >
                      <Mail className="w-3 h-3 shrink-0" />
                      <span>Email</span>
                    </a>
                    <a
                      href={smsShareUrl}
                      className="py-1.5 px-2 rounded-xl bg-[#EAD5B8] hover:bg-[#DFC39D] border border-[#C89B42]/60 text-[#521621] text-[11px] font-bold flex items-center justify-center gap-1 transition"
                    >
                      <MessageSquare className="w-3 h-3 shrink-0" />
                      <span>SMS</span>
                    </a>
                  </div>
                  {isLocalOnlyLink && (
                    <p className="text-[10px] text-[#6E3A37]/85">
                      Tip: WhatsApp turns links into blue previews automatically on your live HTTPS domain (or via Admin → Live Website URL / VITE_PUBLIC_SITE_URL).
                    </p>
                  )}
                </div>

                {/* Jeweller Showroom Trust Badges */}
                <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pt-1 text-[10px] sm:text-[11px] text-[#6E3A37] font-medium">
                  {showPurity && (
                    <>
                      <span>✓ 916 KDM Caratmeter Tested</span>
                      <span>•</span>
                    </>
                  )}
                  <span>✓ Custom Size Available</span>
                </div>

                <div className="flex items-center justify-center gap-1.5 text-xs text-[#6E3A37]">
                  <MapPin className="w-3.5 h-3.5 text-[#942134]" />
                  <span>
                    Available for viewing at <strong>{settings.addressLine2}</strong>, Tadipatri
                  </span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
