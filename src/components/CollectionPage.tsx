import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Crown,
  Flame,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  AUDIENCE_OPTIONS,
  COLLECTION_TAGS,
  DEFAULT_CATEGORIES,
  METAL_PURITIES,
  OCCASION_OPTIONS,
  type AudienceType,
  type CollectionTag,
  type DynamicCategory,
  type JewelryCategory,
  type JewelryItem,
  type MetalGroup,
  type MetalPurity,
  type OccasionType,
  type StoreSettings,
} from '../types/jewelry';
import { useDragToScroll } from '../utils/dragScroll';
import { itemMatchesSearch } from '../utils/search';
import type { CatalogViewConfig } from './Header';
import { JewelryCard } from './JewelryCard';

interface CollectionPageProps {
  mode: 'collection' | 'category';
  slug?: string;
  categoryConfig?: CatalogViewConfig;
  searchQuery?: string;
  items: JewelryItem[];
  categories?: DynamicCategory[];
  settings?: Partial<StoreSettings>;
  favoriteIds: number[];
  onToggleFavorite: (item: JewelryItem) => void;
  onOpenItem: (item: JewelryItem) => void;
  onBackHome: () => void;
  onSwitchCollection: (slug: string) => void;
}

const WEIGHT_PRESETS: { label: string; min: string; max: string }[] = [
  { label: 'All Weights', min: '', max: '' },
  { label: 'Under 5g', min: '', max: '5' },
  { label: '5g – 15g', min: '5', max: '15' },
  { label: '15g – 30g', min: '15', max: '30' },
  { label: '30g – 60g', min: '30', max: '60' },
  { label: '60g+', min: '60', max: '' },
];

export function CollectionPage({
  mode,
  slug,
  categoryConfig,
  searchQuery = '',
  items,
  categories = DEFAULT_CATEGORIES,
  settings,
  favoriteIds,
  onToggleFavorite,
  onOpenItem,
  onBackHome,
  onSwitchCollection,
}: CollectionPageProps) {
  const [metalFilter, setMetalFilter] = useState<MetalGroup>(categoryConfig?.metalGroup || 'All');
  const [categoryFilter, setCategoryFilter] = useState<string>(categoryConfig?.category || 'All');
  const [categoryIdFilter, setCategoryIdFilter] = useState<string | undefined>(categoryConfig?.categoryId);
  const [purityFilter, setPurityFilter] = useState<MetalPurity | 'All'>(
    categoryConfig?.purity || 'All'
  );
  const [audienceFilter, setAudienceFilter] = useState<AudienceType | 'All'>(
    categoryConfig?.audience || 'All'
  );
  const [occasionFilter, setOccasionFilter] = useState<OccasionType | 'All'>(
    (categoryConfig?.occasion as OccasionType) || 'All'
  );
  const [minWeight, setMinWeight] = useState<string>('');
  const [maxWeight, setMaxWeight] = useState<string>('');
  const [sortBy, setSortBy] = useState<'featured' | 'weight_asc' | 'weight_desc'>('featured');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const categoryStripDrag = useDragToScroll<HTMLDivElement>();

  // Sync incoming navigation config cleanly
  useEffect(() => {
    setMetalFilter(categoryConfig?.metalGroup || 'All');
    setCategoryFilter(categoryConfig?.category || 'All');
    setCategoryIdFilter(categoryConfig?.categoryId);
    setPurityFilter(categoryConfig?.purity || 'All');
    setAudienceFilter(categoryConfig?.audience || 'All');
    setOccasionFilter((categoryConfig?.occasion as OccasionType) || 'All');
  }, [categoryConfig]);

  // Automatically reflect category renames or deletions without requiring reload
  useEffect(() => {
    if (!categoryIdFilter) return;
    const match = categories.find((c) => c.id === categoryIdFilter);
    if (match && match.name !== categoryFilter) {
      setCategoryFilter(match.name);
    } else if (!match && categories.length > 0 && categoryFilter !== 'All') {
      setCategoryFilter('All');
      setCategoryIdFilter(undefined);
    }
  }, [categories, categoryIdFilter, categoryFilter]);

  const collectionMeta =
    COLLECTION_TAGS.find((c) => c.slug === slug) || COLLECTION_TAGS[0];

  const pageTitle =
    mode === 'category' && categoryConfig
      ? categoryFilter !== 'All' && categoryFilter !== categoryConfig.category
        ? `${metalFilter === 'GOLD' ? 'Gold ' : metalFilter === 'SILVER' ? 'Silver ' : ''}${categoryFilter}`
        : categoryConfig.title
      : collectionMeta.label;

  const pageSubtitle =
    mode === 'category' && categoryConfig ? categoryConfig.subtitle : collectionMeta.subtitle;

  // Dynamically load Gold / Silver categories from database state
  const availableCategories = useMemo(() => {
    const src = categories.length > 0 ? categories : DEFAULT_CATEGORIES;
    const filteredSrc =
      metalFilter === 'GOLD'
        ? src.filter((c) => c.metalGroup === 'GOLD')
        : metalFilter === 'SILVER'
          ? src.filter((c) => c.metalGroup === 'SILVER')
          : src;

    const nameCounts = new Map<string, number>();
    for (const c of filteredSrc) {
      const k = c.name.trim().toLowerCase();
      nameCounts.set(k, (nameCounts.get(k) || 0) + 1);
    }

    return filteredSrc.map((c) => {
      const hasDupName = metalFilter === 'All' && (nameCounts.get(c.name.trim().toLowerCase()) || 0) > 1;
      return {
        id: c.id,
        label: hasDupName ? `${c.name} (${c.metalGroup === 'GOLD' ? 'Gold' : 'Silver'})` : c.name,
        category: c.name as JewelryCategory,
      };
    });
  }, [categories, metalFilter]);

  const matchesCategory = (itemCat: string, filterCat: string) => {
    if (filterCat === 'All') return true;
    if (itemCat === filterCat) return true;
    if (filterCat === 'Payal' || filterCat === 'Fancy Payal') {
      return (
        itemCat === 'Silver Anklets & Toe Rings' ||
        itemCat === 'Payal' ||
        itemCat === 'Fancy Payal'
      );
    }
    if (filterCat === 'Toe Rings') {
      return itemCat === 'Jodve' || itemCat === 'Silver Anklets & Toe Rings';
    }
    if (filterCat === 'Pooja Sets') {
      return (
        itemCat === 'Silver Articles & Idols' ||
        itemCat === 'Plates' ||
        itemCat === 'Idols' ||
        itemCat === 'Kumkumbarni'
      );
    }
    return false;
  };

  const filteredList = useMemo(() => {
    const minW = minWeight !== '' ? Number(minWeight) : null;
    const maxW = maxWeight !== '' ? Number(maxWeight) : null;

    const list = items.filter((item) => {
      if (mode === 'collection') {
        const hasTag =
          Array.isArray(item.collections) &&
          item.collections.includes(collectionMeta.key as CollectionTag);
        if (!hasTag) return false;
      }

      const itemCatObj = categories.find(
        (c) =>
          c.id === item.categoryId ||
          (!item.categoryId && c.name.trim().toLowerCase() === item.category.trim().toLowerCase())
      );
      const isSilver =
        item.metalPurity === '999_SILVER' ||
        (item.metalPurity === 'NONE' && itemCatObj?.metalGroup === 'SILVER');
      if (metalFilter === 'GOLD' && isSilver) return false;
      if (metalFilter === 'SILVER' && !isSilver) return false;
      if (categoryFilter !== 'All' || categoryIdFilter) {
        const activeCat = categoryIdFilter
          ? categories.find((c) => c.id === categoryIdFilter)
          : undefined;
        const matchById = Boolean(categoryIdFilter && item.categoryId === categoryIdFilter);
        const matchLegacySameMetal = activeCat
          ? !item.categoryId &&
            matchesCategory(item.category, activeCat.name) &&
            (item.metalPurity === 'NONE' ||
              (isSilver ? 'SILVER' : 'GOLD') === activeCat.metalGroup)
          : false;
        const matchByName = !activeCat && matchesCategory(item.category, categoryFilter);
        if (!matchById && !matchLegacySameMetal && !matchByName) return false;
      }
      if (purityFilter !== 'All' && item.metalPurity !== purityFilter) return false;
      if (audienceFilter !== 'All' && (item.audience || 'Women') !== audienceFilter) return false;
      if (occasionFilter !== 'All' && item.occasion !== occasionFilter) return false;
      if (searchQuery && !itemMatchesSearch(item, searchQuery)) return false;

      if (minW !== null && Number.isFinite(minW) && item.netWeight < minW) return false;
      if (maxW !== null && Number.isFinite(maxW) && item.netWeight > maxW) return false;

      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'weight_asc') return a.netWeight - b.netWeight;
      if (sortBy === 'weight_desc') return b.netWeight - a.netWeight;
      return Number(b.featured) - Number(a.featured) || b.id - a.id;
    });
  }, [
    items,
    mode,
    collectionMeta.key,
    metalFilter,
    categoryFilter,
    categoryIdFilter,
    purityFilter,
    audienceFilter,
    occasionFilter,
    searchQuery,
    categories,
    minWeight,
    maxWeight,
    sortBy,
  ]);

  const activeFilterCount =
    (metalFilter !== 'All' ? 1 : 0) +
    (categoryFilter !== 'All' ? 1 : 0) +
    (purityFilter !== 'All' ? 1 : 0) +
    (audienceFilter !== 'All' ? 1 : 0) +
    (occasionFilter !== 'All' ? 1 : 0) +
    (minWeight || maxWeight ? 1 : 0);

  const clearFilters = () => {
    setMetalFilter('All');
    setCategoryFilter('All');
    setCategoryIdFilter(undefined);
    setPurityFilter('All');
    setAudienceFilter('All');
    setOccasionFilter('All');
    setMinWeight('');
    setMaxWeight('');
  };

  const Icon =
    mode === 'category'
      ? Sparkles
      : collectionMeta.key === 'best_seller'
        ? Crown
        : collectionMeta.key === 'trending'
          ? Flame
          : Sparkles;

  return (
    <div className="min-h-[75vh] w-full max-w-full overflow-x-clip bg-[#EAD5B8]">
      {/* Red Velvet & Beige Collection Header */}
      <section className="w-full overflow-x-clip bg-gradient-to-b from-[#E3BEB8] via-[#E3BDB7] to-[#DFB6B0] text-[#731624] border-b-2 border-[#C99D46]/60 py-6 sm:py-10">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 space-y-4 sm:space-y-5 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#942134] text-[#F2E2C9] text-xs font-bold hover:bg-[#8B1E2E] transition shadow-sm"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Home
            </button>

            {mode === 'collection' && (
              <div className="flex flex-wrap gap-1.5">
                {COLLECTION_TAGS.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => onSwitchCollection(c.slug)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                      c.slug === collectionMeta.slug
                        ? 'bg-[#942134] text-[#F2E2C9] shadow-xs'
                        : 'bg-[#EAD5B8] border border-[#C99D46]/55 text-[#731624] hover:bg-[#F2C7CE]'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="max-w-2xl space-y-2"
          >
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#942134]/12 border border-[#942134]/35 text-[10px] uppercase tracking-[0.2em] text-[#7A1828] font-bold">
              <Icon className="w-3.5 h-3.5" />
              {mode === 'category' ? 'Showroom Collection' : 'Curated Spotlight'}
            </div>
            <h1 className="font-display text-2xl sm:text-5xl font-bold text-[#731624] break-words leading-tight">
              {pageTitle}
            </h1>
            <p className="text-xs sm:text-base text-[#6E3236]">{pageSubtitle}</p>
          </motion.div>

          {/* Direct Category Switcher Strip — All Gold, Silver & Coins categories right on top */}
          <div className="relative flex items-center gap-1.5 min-w-0">
            {categoryStripDrag.canScrollLeft && (
              <button
                type="button"
                onClick={() => categoryStripDrag.scrollByAmount(-240)}
                aria-label="Scroll categories left"
                className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#EAD5B8] border border-[#C99D46]/70 text-[#731624] hover:bg-[#942134] hover:text-[#F5E8D5] shadow-xs shrink-0 transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}
            <div
              ref={categoryStripDrag.scrollRef}
              {...categoryStripDrag.dragHandlers}
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 flex-1 min-w-0 lg:cursor-grab active:lg:cursor-grabbing select-none"
            >
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('All');
                  setCategoryIdFilter(undefined);
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 transition ${
                  categoryFilter === 'All'
                    ? 'bg-[#942134] text-[#F2E2C9] shadow-xs'
                    : 'bg-[#EAD5B8] border border-[#C99D46]/45 text-[#731624] hover:bg-[#F2C7CE]'
                }`}
              >
                All Items
              </button>
              {availableCategories.map((catObj) => {
                const isActive = categoryIdFilter
                  ? categoryIdFilter === catObj.id
                  : categoryFilter === catObj.category;
                return (
                  <button
                    key={catObj.id}
                    type="button"
                    onClick={() => {
                      setCategoryFilter(catObj.category);
                      setCategoryIdFilter(catObj.id);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0 transition ${
                      isActive
                        ? 'bg-[#942134] text-[#F2E2C9] shadow-xs'
                        : 'bg-[#EAD5B8] border border-[#C99D46]/45 text-[#731624] hover:bg-[#F2C7CE]'
                    }`}
                  >
                    {catObj.label}
                  </button>
                );
              })}
            </div>
            {categoryStripDrag.canScrollRight && (
              <button
                type="button"
                onClick={() => categoryStripDrag.scrollByAmount(240)}
                aria-label="Scroll categories right"
                className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#EAD5B8] border border-[#C99D46]/70 text-[#731624] hover:bg-[#942134] hover:text-[#F5E8D5] shadow-xs shrink-0 transition cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Organized Filter Bar + Expandable Detailed Filter Drawer */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-5 pb-10 min-w-0">
        <div className="bg-[#F5E8D5] rounded-2xl border-2 border-[#C89B42]/60 p-3 sm:p-4 shadow-md mb-6 space-y-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <button
                type="button"
                onClick={() => setFiltersOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2 rounded-full bg-[#942134] text-[#F5E8D5] text-[11px] sm:text-xs font-bold hover:bg-[#831B2C] transition shadow-xs max-w-full"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#EBC97D]" />
                {filtersOpen ? 'Hide Filters' : 'Filters (Weight, Purity, Occasion)'}
                {activeFilterCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#C89B42] text-[#521621] text-[10px]">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#EAD5B8] text-[#942134] text-xs font-bold hover:bg-[#DFC39D]"
                >
                  <X className="w-3 h-3" /> Reset All
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 min-w-0 w-full sm:w-auto">
              <span className="text-xs text-[#6E3A37] hidden sm:inline shrink-0">
                <strong className="text-[#942134]">{filteredList.length}</strong> items
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="w-full sm:w-auto px-3 py-2 rounded-xl bg-[#EAD5B8] border border-[#C89B42]/60 text-xs font-semibold text-[#521621]"
              >
                <option value="featured">Featured First</option>
                <option value="weight_asc">Net Weight: Low to High</option>
                <option value="weight_desc">Net Weight: High to Low</option>
              </select>
            </div>
          </div>

          <AnimatePresence>
            {filtersOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.25 }}
                className="overflow-hidden pt-3 border-t border-[#C89B42]/40 space-y-4"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* Metal & Purity KDM */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#942134]">
                      Metal &amp; Hallmark KDM
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(['All', 'GOLD', 'SILVER'] as MetalGroup[]).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            setMetalFilter(m);
                            setPurityFilter('All');
                          }}
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold transition ${
                            metalFilter === m
                              ? 'bg-[#942134] text-[#F5E8D5]'
                              : 'bg-[#EAD5B8] text-[#521621]'
                          }`}
                        >
                          {m === 'All' ? 'All Metals' : m === 'GOLD' ? 'Gold' : 'Silver'}
                        </button>
                      ))}
                      {METAL_PURITIES.map((p) => (
                        <button
                          key={p.key}
                          type="button"
                          onClick={() => {
                            setPurityFilter(purityFilter === p.key ? 'All' : p.key);
                            setMetalFilter(p.group);
                          }}
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold transition ${
                            purityFilter === p.key
                              ? 'bg-[#C89B42] text-[#521621]'
                              : 'bg-[#EAD5B8] text-[#521621]'
                          }`}
                        >
                          {p.shortLabel}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* For Whom (Audience) */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#942134]">
                      For Whom
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setAudienceFilter('All')}
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                          audienceFilter === 'All'
                            ? 'bg-[#942134] text-[#F5E8D5]'
                            : 'bg-[#EAD5B8] text-[#521621]'
                        }`}
                      >
                        Everyone
                      </button>
                      {AUDIENCE_OPTIONS.map((a) => (
                        <button
                          key={a.key}
                          type="button"
                          onClick={() => setAudienceFilter(a.key)}
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                            audienceFilter === a.key
                              ? 'bg-[#942134] text-[#F5E8D5]'
                              : 'bg-[#EAD5B8] text-[#521621]'
                          }`}
                        >
                          {a.shortLabel}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Occasion */}
                  <div className="space-y-1.5 lg:col-span-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#942134]">
                      Occasion
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setOccasionFilter('All')}
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                          occasionFilter === 'All'
                            ? 'bg-[#942134] text-[#F5E8D5]'
                            : 'bg-[#EAD5B8] text-[#521621]'
                        }`}
                      >
                        All Occasions
                      </button>
                      {OCCASION_OPTIONS.map((occ) => (
                        <button
                          key={occ.key}
                          type="button"
                          onClick={() => setOccasionFilter(occ.key)}
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                            occasionFilter === occ.key
                              ? 'bg-[#942134] text-[#F5E8D5]'
                              : 'bg-[#EAD5B8] text-[#521621]'
                          }`}
                        >
                          {occ.shortLabel}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Weight in Grams */}
                <div className="pt-3 border-t border-[#C89B42]/35 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#942134]">
                    Filter by Net Weight in Grams
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {WEIGHT_PRESETS.map((wp) => {
                      const active = minWeight === wp.min && maxWeight === wp.max;
                      return (
                        <button
                          key={wp.label}
                          type="button"
                          onClick={() => {
                            setMinWeight(wp.min);
                            setMaxWeight(wp.max);
                          }}
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                            active ? 'bg-[#942134] text-[#F5E8D5]' : 'bg-[#EAD5B8] text-[#521621]'
                          }`}
                        >
                          {wp.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-2 sm:max-w-md gap-2">
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      placeholder="Min grams (e.g. 5)"
                      value={minWeight}
                      onChange={(e) => setMinWeight(e.target.value)}
                      className="px-3 py-1.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/60 text-xs font-mono-num"
                    />
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      placeholder="Max grams (e.g. 40)"
                      value={maxWeight}
                      onChange={(e) => setMaxWeight(e.target.value)}
                      className="px-3 py-1.5 rounded-xl bg-[#EFE0C6] border border-[#C89B42]/60 text-xs font-mono-num"
                    />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Product Grid */}
        {filteredList.length === 0 ? (
          <div className="bg-[#F5E8D5] rounded-3xl p-10 text-center border-2 border-[#C89B42]/60">
            <Sparkles className="w-10 h-10 text-[#942134] mx-auto mb-3" />
            <h3 className="font-display text-2xl font-bold text-[#942134]">
              No matching ornaments found
            </h3>
            <p className="text-xs sm:text-sm text-[#6E3A37] mt-1">
              Try adjusting your gram weight or switching category tabs above.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 px-5 py-2 rounded-full bg-[#942134] text-[#F5E8D5] text-xs font-bold"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-5">
            {filteredList.map((item, idx) => (
              <JewelryCard
                key={item.id}
                item={item}
                settings={settings}
                isFavorite={favoriteIds.includes(item.id)}
                onToggleFavorite={onToggleFavorite}
                onOpenDetail={onOpenItem}
                index={idx}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
