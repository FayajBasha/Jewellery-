import { motion } from 'framer-motion';
import { ArrowRight, Crown, Flame, Heart, ShieldCheck, Sparkles } from 'lucide-react';
import type { CollectionTag, JewelryItem, StoreSettings } from '../types/jewelry';
import { COLLECTION_TAGS } from '../types/jewelry';
import { useDragToScroll } from '../utils/dragScroll';
import { formatWeight, getHallmarkShortLabel, hasMetalPurity } from '../utils/pricing';
import { ProductCardShareBar } from './ProductCardShareBar';

interface CollectionShowcasesProps {
  items: JewelryItem[];
  settings?: Partial<StoreSettings>;
  favoriteIds: number[];
  onToggleFavorite: (item: JewelryItem) => void;
  onOpenItem: (item: JewelryItem) => void;
  onOpenCollectionPage: (slug: string) => void;
}

export function CollectionShowcases({
  items,
  settings,
  favoriteIds,
  onToggleFavorite,
  onOpenItem,
  onOpenCollectionPage,
}: CollectionShowcasesProps) {
  const bestScroll = useDragToScroll<HTMLDivElement>();
  const newScroll = useDragToScroll<HTMLDivElement>();
  const trendScroll = useDragToScroll<HTMLDivElement>();
  const getItemsForTag = (tag: CollectionTag) => {
    const matched = items.filter((i) => Array.isArray(i.collections) && i.collections.includes(tag));
    return matched.slice(0, 6);
  };

  const bestSellers = getItemsForTag('best_seller');
  const newArrivals = getItemsForTag('new_arrival');
  const trending = getItemsForTag('trending');

  const bestMeta = COLLECTION_TAGS.find((c) => c.key === 'best_seller')!;
  const newMeta = COLLECTION_TAGS.find((c) => c.key === 'new_arrival')!;
  const trendMeta = COLLECTION_TAGS.find((c) => c.key === 'trending')!;

  if (bestSellers.length === 0 && newArrivals.length === 0 && trending.length === 0) {
    return null;
  }

  return (
    <div className="space-y-0 w-full max-w-full overflow-x-clip">
      {/* 1. BEST SELLERS — Left-to-Right Horizontal Strip on Mobile + Desktop */}
      {bestSellers.length > 0 && (
        <section className="w-full overflow-x-clip bg-gradient-to-b from-[#942134] via-[#8E1F32] to-[#831B2C] border-y border-[#E7C882]/55 py-10 sm:py-14 text-[#F2E2C9]">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 min-w-0">
            <motion.div
              initial={{ opacity: 0, x: -24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5 }}
              className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6 sm:mb-8"
            >
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#781727]/80 border border-[#E7C882]/60 text-[10px] uppercase tracking-[0.2em] text-[#EBC97D] font-semibold mb-2">
                  <Crown className="w-3 h-3" />
                  Customer Favourites
                </div>
                <h2 className="font-display text-2xl sm:text-4xl md:text-5xl font-bold text-[#F2E2C9]">
                  {bestMeta.label}
                </h2>
                <p className="text-xs sm:text-sm text-[#EAD5B8]/85 mt-0.5">{bestMeta.subtitle}</p>
              </div>

              <button
                type="button"
                onClick={() => onOpenCollectionPage(bestMeta.slug)}
                className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full bg-gradient-to-r from-[#C89B42] to-[#EBC97D] text-[#521621] hover:brightness-105 text-xs font-bold transition self-start sm:self-auto shadow-md"
              >
                View All Best Sellers
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </motion.div>

            <div
              ref={bestScroll.scrollRef}
              {...bestScroll.dragHandlers}
              className="flex overflow-x-auto snap-x snap-mandatory lg:grid lg:grid-cols-4 gap-3.5 sm:gap-5 pb-2 no-scrollbar md:cursor-grab active:md:cursor-grabbing lg:cursor-auto"
            >
              {bestSellers.slice(0, 4).map((item, idx) => {
                const isFav = favoriteIds.includes(item.id);
                return (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, x: -28 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, amount: 0.12 }}
                    transition={{ duration: 0.45, delay: idx * 0.08 }}
                    whileHover={{ y: -6 }}
                    onClick={() => onOpenItem(item)}
                    className="w-[68vw] sm:w-[260px] lg:w-auto shrink-0 snap-start group gold-sheen-card bg-[#F5E8D5] text-[#521621] rounded-2xl sm:rounded-3xl border border-[#C89B42] overflow-hidden shadow-lg hover:shadow-2xl transition-all cursor-pointer flex flex-col"
                  >
                    <div className="relative aspect-square bg-[#EAD5B8] overflow-hidden">
                      <img
                        src={item.coverImageUrl || '/images/kasu-haram.svg'}
                        alt={item.name}
                        onError={(e) => {
                          if (!e.currentTarget.dataset.fb) {
                            e.currentTarget.dataset.fb = '1';
                            e.currentTarget.src = '/images/kasu-haram.svg';
                          }
                        }}
                        className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-700"
                      />
                      <span className="absolute top-2 left-2 sm:top-3 sm:left-3 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-[#942134] text-[#F5E8D5] text-[9px] sm:text-[10px] font-bold">
                        Best Seller
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(item);
                        }}
                        className={`absolute top-2 right-2 sm:top-3 sm:right-3 w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center shadow transition ${
                          isFav
                            ? 'bg-[#942134] text-[#EBC97D]'
                            : 'bg-[#F5E8D5]/95 text-[#942134] hover:bg-[#942134] hover:text-[#F5E8D5]'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isFav ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                    <ProductCardShareBar item={item} settings={settings} />
                    <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-1.5">
                      <div>
                        <div className="text-[9px] sm:text-[10px] uppercase tracking-wider text-[#942134] font-bold truncate">
                          {item.category} • {item.audience || 'Women'}
                        </div>
                        <h3 className="font-display text-sm sm:text-xl font-bold text-[#521621] mt-0.5 line-clamp-1">
                          {item.name}
                        </h3>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-[#C89B42]/35 gap-1">
                        <span className="font-mono-num text-[11px] sm:text-sm font-bold text-[#521621]">
                          Net {formatWeight(item.netWeight)}
                        </span>
                        {hasMetalPurity(item.metalPurity) && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#942134]/12 text-[9px] sm:text-[11px] font-bold text-[#7A1828]">
                            <ShieldCheck className="w-3 h-3 text-[#942134]" />
                            {getHallmarkShortLabel(item.metalPurity)}
                          </span>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 2. NEW ARRIVALS — Left-to-Right Horizontal Strip on Beige & Reddish-Light */}
      {newArrivals.length > 0 && (
        <section className="w-full overflow-x-clip bg-gradient-to-b from-[#E4C2BC] via-[#EAD5B8] to-[#DFC39D] border-b border-[#C99D46]/45 py-10 sm:py-14">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 min-w-0">
            <motion.div
              initial={{ opacity: 0, x: -24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5 }}
              className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6 sm:mb-8"
            >
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#942134] text-[#F2E2C9] text-[10px] uppercase tracking-[0.2em] font-semibold mb-2">
                  <Sparkles className="w-3 h-3 text-[#EBC97D]" />
                  Just Landed in Tadipatri
                </div>
                <h2 className="font-display text-2xl sm:text-4xl md:text-5xl font-bold text-[#731624]">
                  {newMeta.label}
                </h2>
                <p className="text-xs sm:text-sm text-[#6E3236] mt-0.5">{newMeta.subtitle}</p>
              </div>

              <button
                type="button"
                onClick={() => onOpenCollectionPage(newMeta.slug)}
                className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full bg-[#942134] text-[#F2E2C9] hover:bg-[#8B1E2E] text-xs font-bold transition self-start sm:self-auto shadow-sm"
              >
                View All New Arrivals
                <ArrowRight className="w-3.5 h-3.5 text-[#EBC97D]" />
              </button>
            </motion.div>

            <div
              ref={newScroll.scrollRef}
              {...newScroll.dragHandlers}
              className="flex overflow-x-auto snap-x snap-mandatory lg:grid lg:grid-cols-4 gap-3.5 sm:gap-5 pb-2 no-scrollbar md:cursor-grab active:md:cursor-grabbing lg:cursor-auto"
            >
              {newArrivals.slice(0, 4).map((item, idx) => {
                const isFav = favoriteIds.includes(item.id);
                return (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, x: -28 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, amount: 0.12 }}
                    transition={{ duration: 0.45, delay: idx * 0.08 }}
                    whileHover={{ y: -6 }}
                    onClick={() => onOpenItem(item)}
                    className="w-[68vw] sm:w-[260px] lg:w-auto shrink-0 snap-start group gold-sheen-card bg-[#EAD5B8] rounded-2xl sm:rounded-3xl border border-[#C89B42]/70 overflow-hidden shadow-md hover:shadow-xl transition-all cursor-pointer flex flex-col"
                  >
                    <div className="relative aspect-square bg-[#EAD5B8] overflow-hidden">
                      <img
                        src={item.coverImageUrl || '/images/kasu-haram.svg'}
                        alt={item.name}
                        onError={(e) => {
                          if (!e.currentTarget.dataset.fb) {
                            e.currentTarget.dataset.fb = '1';
                            e.currentTarget.src = '/images/kasu-haram.svg';
                          }
                        }}
                        className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-700"
                      />
                      <span className="absolute top-2 left-2 sm:top-3 sm:left-3 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-[#C89B42] text-[#521621] text-[9px] sm:text-[10px] font-bold">
                        New Arrival
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(item);
                        }}
                        className={`absolute top-2 right-2 sm:top-3 sm:right-3 w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center shadow transition ${
                          isFav
                            ? 'bg-[#942134] text-[#EBC97D]'
                            : 'bg-[#F5E8D5]/95 text-[#942134] hover:bg-[#942134] hover:text-[#F5E8D5]'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isFav ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                    <ProductCardShareBar item={item} settings={settings} />
                    <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-1.5">
                      <div>
                        <div className="text-[9px] sm:text-[10px] uppercase tracking-wider text-[#942134] font-bold truncate">
                          {item.category} • {item.audience || 'Women'}
                        </div>
                        <h3 className="font-display text-sm sm:text-xl font-bold text-[#521621] mt-0.5 line-clamp-1">
                          {item.name}
                        </h3>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-[#C89B42]/35 gap-1">
                        <span className="font-mono-num text-[11px] sm:text-sm font-bold text-[#521621]">
                          Net {formatWeight(item.netWeight)}
                        </span>
                        {hasMetalPurity(item.metalPurity) && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#942134]/12 text-[9px] sm:text-[11px] font-bold text-[#7A1828]">
                            <ShieldCheck className="w-3 h-3 text-[#942134]" />
                            {getHallmarkShortLabel(item.metalPurity)}
                          </span>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 3. TRENDING COLLECTIONS — Left-to-Right Horizontal Strip on Red Velvet Cake */}
      {trending.length > 0 && (
        <section className="w-full overflow-x-clip bg-gradient-to-b from-[#9E273B] via-[#8E1F32] to-[#831B2C] border-b border-[#E7C882]/55 py-10 sm:py-14 text-[#F2E2C9]">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 min-w-0">
            <motion.div
              initial={{ opacity: 0, x: -24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5 }}
              className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6 sm:mb-8"
            >
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7A1828]/80 border border-[#E7C882]/60 text-[10px] uppercase tracking-[0.2em] text-[#EBC97D] font-semibold mb-2">
                  <Flame className="w-3 h-3" />
                  Spotlight Trending
                </div>
                <h2 className="font-display text-2xl sm:text-4xl md:text-5xl font-bold text-[#F2E2C9]">
                  {trendMeta.label}
                </h2>
                <p className="text-xs sm:text-sm text-[#EAD5B8]/85 mt-0.5">{trendMeta.subtitle}</p>
              </div>

              <button
                type="button"
                onClick={() => onOpenCollectionPage(trendMeta.slug)}
                className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full bg-gradient-to-r from-[#C89B42] to-[#EBC97D] text-[#521621] hover:brightness-105 text-xs font-bold transition self-start sm:self-auto shadow-md"
              >
                Explore All Trending
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </motion.div>

            <div
              ref={trendScroll.scrollRef}
              {...trendScroll.dragHandlers}
              className="flex overflow-x-auto snap-x snap-mandatory lg:grid lg:grid-cols-4 gap-3.5 sm:gap-5 pb-2 no-scrollbar md:cursor-grab active:md:cursor-grabbing lg:cursor-auto"
            >
              {trending.slice(0, 4).map((item, idx) => {
                const isFav = favoriteIds.includes(item.id);
                return (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, x: -28 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, amount: 0.12 }}
                    transition={{ duration: 0.45, delay: idx * 0.08 }}
                    whileHover={{ y: -6 }}
                    onClick={() => onOpenItem(item)}
                    className="w-[68vw] sm:w-[260px] lg:w-auto shrink-0 snap-start group gold-sheen-card bg-[#EAD5B8] text-[#521621] rounded-2xl sm:rounded-3xl border border-[#C89B42] overflow-hidden shadow-lg hover:shadow-2xl transition-all cursor-pointer flex flex-col"
                  >
                    <div className="relative aspect-square bg-[#DFC39D] overflow-hidden">
                      <img
                        src={item.coverImageUrl || '/images/kasu-haram.svg'}
                        alt={item.name}
                        onError={(e) => {
                          if (!e.currentTarget.dataset.fb) {
                            e.currentTarget.dataset.fb = '1';
                            e.currentTarget.src = '/images/kasu-haram.svg';
                          }
                        }}
                        className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-700"
                      />
                      <span className="absolute top-2 left-2 sm:top-3 sm:left-3 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-[#C89B42] text-[#521621] text-[9px] sm:text-[10px] font-bold">
                        Trending #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(item);
                        }}
                        className={`absolute top-2 right-2 sm:top-3 sm:right-3 w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center shadow transition ${
                          isFav
                            ? 'bg-[#942134] text-[#EBC97D]'
                            : 'bg-[#F5E8D5]/95 text-[#942134] hover:bg-[#942134] hover:text-[#F5E8D5]'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isFav ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                    <ProductCardShareBar item={item} settings={settings} />
                    <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-1.5">
                      <div>
                        <div className="text-[9px] sm:text-[10px] uppercase tracking-wider text-[#942134] font-bold truncate">
                          {item.category} • {item.audience || 'Women'}
                        </div>
                        <h3 className="font-display text-sm sm:text-xl font-bold text-[#521621] mt-0.5 line-clamp-1">
                          {item.name}
                        </h3>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-[#C89B42]/35 gap-1">
                        <span className="font-mono-num text-[11px] sm:text-sm font-bold text-[#521621]">
                          Net {formatWeight(item.netWeight)}
                        </span>
                        {hasMetalPurity(item.metalPurity) && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#942134]/12 text-[9px] sm:text-[11px] font-bold text-[#7A1828]">
                            <ShieldCheck className="w-3 h-3 text-[#942134]" />
                            {getHallmarkShortLabel(item.metalPurity)}
                          </span>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
