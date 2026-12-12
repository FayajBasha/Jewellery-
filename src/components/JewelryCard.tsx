import { motion } from 'framer-motion';
import { Eye, Heart, ShieldCheck, Sparkles } from 'lucide-react';
import type { JewelryItem, StoreSettings } from '../types/jewelry';
import { METAL_PURITIES } from '../types/jewelry';
import { formatWeight, getHallmarkShortLabel, hasMetalPurity } from '../utils/pricing';
import { ProductCardShareBar } from './ProductCardShareBar';

interface JewelryCardProps {
  item: JewelryItem;
  settings?: Partial<StoreSettings>;
  isFavorite: boolean;
  onToggleFavorite: (item: JewelryItem) => void;
  onOpenDetail: (item: JewelryItem) => void;
  index?: number;
}

export function JewelryCard({
  item,
  settings,
  isFavorite,
  onToggleFavorite,
  onOpenDetail,
  index = 0,
}: JewelryCardProps) {
  const purityMeta = METAL_PURITIES.find((p) => p.key === item.metalPurity);
  const showPurity = hasMetalPurity(item.metalPurity);

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.08 }}
      whileHover={{ y: -6 }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.03, 0.2), ease: 'easeOut' }}
      className="group gold-sheen-card min-w-0 w-full bg-[#EAD5B8] rounded-2xl sm:rounded-3xl border border-[#C89B42]/55 overflow-hidden shadow-sm hover:shadow-xl hover:border-[#942134] transition-all duration-300 flex flex-col"
    >
      {/* Cover Image */}
      <div
        onClick={() => onOpenDetail(item)}
        className="relative aspect-square bg-[#EAD5B8] overflow-hidden cursor-pointer"
      >
        <img
          src={item.coverImageUrl || '/images/kasu-haram.svg'}
          alt={item.name}
          loading="lazy"
          decoding="async"
          onError={(e) => {
            if (!e.currentTarget.dataset.fb) {
              e.currentTarget.dataset.fb = '1';
              e.currentTarget.src = '/images/kasu-haram.svg';
            }
          }}
          className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-700 ease-out"
        />

        {/* Purity & KDM Hallmark Pill */}
        {showPurity && (
          <span
            className={`absolute top-2 left-2 sm:top-3 sm:left-3 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[11px] font-semibold border backdrop-blur-sm ${
              purityMeta?.badgeClass || 'bg-[#F5E8D5] text-[#942134]'
            }`}
          >
            {getHallmarkShortLabel(item.metalPurity)}
          </span>
        )}

        {/* Featured & Audience Tags */}
        <div className="absolute bottom-2 left-2 sm:bottom-3 sm:left-3 flex flex-wrap items-center gap-1">
          {item.featured && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#942134] text-[#F5E8D5] text-[10px] font-semibold tracking-wide uppercase">
              <Sparkles className="w-2.5 h-2.5 text-[#EBC97D]" />
              Signature
            </span>
          )}
          {item.audience && (
            <span className="px-2 py-0.5 rounded-full bg-[#F5E8D5]/95 text-[#942134] text-[9px] sm:text-[10px] font-bold border border-[#C89B42]/50 backdrop-blur-sm">
              {item.audience}
            </span>
          )}
        </div>

        {/* Favorite Heart Button */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.85 }}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(item);
          }}
          aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          className={`absolute top-2 right-2 sm:top-3 sm:right-3 w-7 h-7 sm:w-9 sm:h-9 rounded-full flex items-center justify-center shadow-md transition cursor-pointer ${
            isFavorite
              ? 'bg-[#942134] text-[#EBC97D] scale-105'
              : 'bg-[#F5E8D5]/95 text-[#942134] hover:bg-[#942134] hover:text-[#F5E8D5]'
          }`}
        >
          <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isFavorite ? 'fill-current' : ''}`} />
        </motion.button>

        {/* Hover Quick View (Desktop) */}
        <div className="hidden sm:flex absolute inset-x-3 bottom-3 opacity-0 group-hover:opacity-100 transition-opacity duration-200 justify-end pointer-events-none">
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#831B2C]/90 text-[#F5E8D5] text-[11px] font-medium backdrop-blur-sm">
            <Eye className="w-3 h-3 text-[#EBC97D]" />
            Zoom &amp; Inspect
          </span>
        </div>
      </div>

      {/* Bottom-of-Image Direct Sharing Options (Friends & Owner WhatsApp) */}
      <ProductCardShareBar item={item} settings={settings} />

      {/* Card Body */}
      <div className="p-2.5 sm:p-4 flex-1 flex flex-col justify-between gap-2 bg-gradient-to-b from-[#EAD5B8] to-[#EFE0C9]">
        <div>
          <div className="flex items-center justify-between gap-1 text-[9px] sm:text-[11px] text-[#942134] uppercase tracking-wider font-bold">
            <span className="truncate">{item.category}</span>
            <span className="hidden sm:inline font-mono-num text-[#6E3A37] shrink-0">
              {item.sku}
            </span>
          </div>

          <h3
            onClick={() => onOpenDetail(item)}
            className="font-display text-sm sm:text-xl font-bold text-[#521621] mt-0.5 leading-snug line-clamp-2 cursor-pointer group-hover:text-[#942134] transition"
          >
            {item.name}
          </h3>
        </div>

        {showPurity ? (
          <div className="pt-2 border-t border-[#C89B42]/35 flex flex-wrap items-center justify-between gap-1">
            <div className="min-w-0">
              <div className="text-[9px] sm:text-[11px] text-[#6E3A37]">Net Wt.</div>
              <div className="font-mono-num text-[11px] sm:text-base font-bold text-[#521621] whitespace-nowrap">
                {formatWeight(item.netWeight)}
              </div>
            </div>

            <div className="text-right max-w-full">
              <div className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full bg-[#942134]/12 border border-[#C89B42]/45 text-[9px] sm:text-[11px] font-bold text-[#7A1828] max-w-full">
                <ShieldCheck className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#942134] shrink-0" />
                <span className="truncate">{getHallmarkShortLabel(item.metalPurity)}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="pt-2 border-t border-[#C89B42]/35 grid grid-cols-3 gap-1 text-center">
            <div className="min-w-0">
              <div className="text-[8px] sm:text-[10px] text-[#6E3A37] truncate">Net Wt.</div>
              <div className="font-mono-num text-[10px] sm:text-xs font-bold text-[#521621] whitespace-nowrap">
                {formatWeight(item.netWeight)}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[8px] sm:text-[10px] text-[#6E3A37] truncate">Gross Wt.</div>
              <div className="font-mono-num text-[10px] sm:text-xs font-bold text-[#521621] whitespace-nowrap">
                {formatWeight(item.grossWeight)}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[8px] sm:text-[10px] text-[#6E3A37] truncate">Stone Wt.</div>
              <div className="font-mono-num text-[10px] sm:text-xs font-bold text-[#521621] whitespace-nowrap">
                {formatWeight(item.stoneWeight)}
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.article>
  );
}
