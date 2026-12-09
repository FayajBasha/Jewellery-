import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Heart, Menu, Search, ShieldCheck, Sparkles, User, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type {
  AudienceType,
  CollectionTag,
  CustomerUser,
  DynamicCategory,
  JewelryCategory,
  JewelryItem,
  MetalGroup,
  MetalPurity,
} from '../types/jewelry';
import { COLLECTION_TAGS, DEFAULT_CATEGORIES } from '../types/jewelry';
import { formatWeight, getHallmarkShortLabel, hasMetalPurity } from '../utils/pricing';
import { itemMatchesSearch } from '../utils/search';
import { RazaCrestLogo } from './RazaCrestLogo';

export interface CatalogViewConfig {
  title: string;
  subtitle: string;
  metalGroup: MetalGroup;
  category: string;
  categoryId?: string;
  purity?: MetalPurity | 'All';
  audience?: AudienceType | 'All';
  occasion?: string;
  search?: string;
}

interface HeaderProps {
  shopName: string;
  searchQuery: string;
  onSearchSubmit: (q: string) => void;
  onSearchChange: (q: string) => void;
  activePageType: 'home' | 'collection' | 'category';
  onNavigateHome: () => void;
  onNavigateCollection: (slug: string) => void;
  onNavigateCatalogPage: (cfg: CatalogViewConfig) => void;
  favoritesCount: number;
  onOpenFavorites: () => void;
  onOpenAdmin?: () => void;
  customerUser: CustomerUser | null;
  onOpenAuth: () => void;
  items: JewelryItem[];
  categories?: DynamicCategory[];
  onSelectItem: (item: JewelryItem) => void;
}

type MenuItem = {
  id?: string;
  label: string;
  category: JewelryCategory | 'All';
};

export function Header({
  shopName,
  searchQuery,
  onSearchSubmit,
  onSearchChange,
  activePageType,
  onNavigateHome,
  onNavigateCollection,
  onNavigateCatalogPage,
  favoritesCount,
  onOpenFavorites,
  customerUser,
  onOpenAuth,
  items,
  categories = DEFAULT_CATEGORIES,
  onSelectItem,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileGoldOpen, setMobileGoldOpen] = useState(false);
  const [mobileSilverOpen, setMobileSilverOpen] = useState(false);
  const [hoveredMenu, setHoveredMenu] = useState<'GOLD' | 'SILVER' | 'COLLECTIONS' | null>(null);
  const [searchFocused, setSearchFocused] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      const insideDesktop = searchRef.current?.contains(target);
      const insideMobile = mobileSearchRef.current?.contains(target);
      if (!insideDesktop && !insideMobile) {
        setSearchFocused(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const goldCategories = categories.filter((c) => c.metalGroup === 'GOLD');
  const silverCategories = categories.filter((c) => c.metalGroup === 'SILVER');

  const goldMenuItems: MenuItem[] = (goldCategories.length > 0 ? goldCategories : DEFAULT_CATEGORIES.filter((c) => c.metalGroup === 'GOLD')).map((c) => ({
    id: c.id,
    label: c.name,
    category: c.name,
  }));

  const silverMenuItems: MenuItem[] = (silverCategories.length > 0 ? silverCategories : DEFAULT_CATEGORIES.filter((c) => c.metalGroup === 'SILVER')).map((c) => ({
    id: c.id,
    label: c.name,
    category: c.name,
  }));

  const trimmedQuery = searchQuery.trim();
  const qLower = trimmedQuery.toLowerCase();

  const matchedGoldCategories = qLower
    ? goldCategories.filter(
        (c) => c.name.toLowerCase().includes(qLower) || 'gold jewellery'.includes(qLower)
      )
    : goldCategories;

  const matchedSilverCategories = qLower
    ? silverCategories.filter(
        (c) => c.name.toLowerCase().includes(qLower) || 'silver jewellery'.includes(qLower)
      )
    : silverCategories;

  const allMatches = trimmedQuery.length > 0 ? items.filter((item) => itemMatchesSearch(item, searchQuery)) : [];
  const quickResults = allMatches.slice(0, 5);

  const handleCategorySuggestionClick = (cat: DynamicCategory) => {
    setSearchFocused(false);
    setMobileMenuOpen(false);
    onSearchChange('');
    onNavigateCatalogPage({
      title: `${cat.metalGroup === 'GOLD' ? 'Gold' : 'Silver'} ${cat.name}`,
      subtitle: `Browse all ${cat.metalGroup === 'GOLD' ? 'Gold' : '999 Pure Silver'} ${cat.name} designs`,
      metalGroup: cat.metalGroup,
      category: cat.name,
      categoryId: cat.id,
    });
  };

  const renderSearchSuggestions = () => {
    if (!searchFocused) return null;
    const hasCategoryResults =
      matchedGoldCategories.length > 0 || matchedSilverCategories.length > 0;
    const showProductResults = trimmedQuery.length > 0 && quickResults.length > 0;
    if (!hasCategoryResults && !showProductResults) return null;

    return (
      <div className="absolute left-0 right-0 mt-2 bg-[#F5E8D5] rounded-2xl shadow-2xl border-2 border-[#C89B42] overflow-x-hidden overflow-y-auto z-50 text-[#521621] max-h-[72vh] max-w-full">
        <div className="px-3.5 py-2 text-[11px] uppercase tracking-wider text-[#F5E8D5] bg-[#942134] font-semibold flex items-center justify-between sticky top-0 z-10">
          <span>{trimmedQuery ? 'Matching Categories & Designs' : 'Browse Jewellery Categories'}</span>
          <span>
            {matchedGoldCategories.length + matchedSilverCategories.length} categories
          </span>
        </div>

        {/* Gold Jewellery Group */}
        {matchedGoldCategories.length > 0 && (
          <div className="p-3 border-b border-[#C89B42]/30">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#8E1F32] flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-[#C89B42]" />
                Gold Jewellery
              </span>
              <button
                type="button"
                onClick={() => {
                  setSearchFocused(false);
                  handleMetalTopClick('GOLD');
                }}
                className="text-[10px] font-bold text-[#942134] hover:underline cursor-pointer"
              >
                All Gold →
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {matchedGoldCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategorySuggestionClick(cat)}
                  className="px-2.5 py-1.5 rounded-xl bg-[#EAD5B8] hover:bg-[#942134] hover:text-[#F5E8D5] border border-[#C89B42]/55 text-xs font-semibold text-[#521621] transition cursor-pointer"
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Silver Jewellery Group */}
        {matchedSilverCategories.length > 0 && (
          <div className="p-3 border-b border-[#C89B42]/30">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#7A1828] flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-[#8E1F32]" />
                Silver Jewellery
              </span>
              <button
                type="button"
                onClick={() => {
                  setSearchFocused(false);
                  handleMetalTopClick('SILVER');
                }}
                className="text-[10px] font-bold text-[#942134] hover:underline cursor-pointer"
              >
                All Silver →
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {matchedSilverCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategorySuggestionClick(cat)}
                  className="px-2.5 py-1.5 rounded-xl bg-[#EAD5B8] hover:bg-[#942134] hover:text-[#F5E8D5] border border-[#C89B42]/55 text-xs font-semibold text-[#521621] transition cursor-pointer"
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Matching products when user types a search query */}
        {showProductResults && (
          <div className="bg-[#EFE0C6]/70">
            <div className="px-3.5 py-1.5 text-[10px] uppercase tracking-wider font-bold text-[#6E3A37] border-b border-[#C89B42]/25">
              Matching Ornaments ({allMatches.length})
            </div>
            {quickResults.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSearchFocused(false);
                  onSelectItem(item);
                }}
                className="w-full px-3.5 py-2 flex items-center gap-3 hover:bg-[#EAD5B8] text-left transition border-t border-[#C89B42]/20"
              >
                <img
                  src={item.coverImageUrl}
                  alt={item.name}
                  className="w-9 h-9 rounded-lg object-cover bg-[#EAD5B8] shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs sm:text-sm font-semibold text-[#521621] truncate">
                    {item.name}
                  </div>
                  <div className="text-[11px] text-[#6E3A37]">
                    {item.category} • Net {formatWeight(item.netWeight)}
                  </div>
                </div>
                {hasMetalPurity(item.metalPurity) && (
                  <div className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#942134]/12 text-[#7A1828] shrink-0">
                    {getHallmarkShortLabel(item.metalPurity)}
                  </div>
                )}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setSearchFocused(false);
                onSearchSubmit(searchQuery);
              }}
              className="w-full py-2.5 text-center text-xs font-bold text-[#F5E8D5] bg-[#942134] hover:bg-[#831B2C] transition cursor-pointer"
            >
              Open all {allMatches.length} results for &ldquo;{searchQuery}&rdquo; →
            </button>
          </div>
        )}
      </div>
    );
  };

  const handleAllJewelleryClick = () => {
    onSearchChange('');
    setHoveredMenu(null);
    setMobileMenuOpen(false);
    onNavigateCatalogPage({
      title: 'All Jewellery Collection',
      subtitle: 'Complete Gold & 999 Pure Silver showcase at Raza Jewel, Tadipatri',
      metalGroup: 'All',
      category: 'All',
    });
  };

  const handleMetalTopClick = (group: 'GOLD' | 'SILVER') => {
    setHoveredMenu(null);
    setMobileMenuOpen(false);
    setMobileGoldOpen(false);
    setMobileSilverOpen(false);
    onNavigateCatalogPage({
      title: group === 'GOLD' ? 'Gold Jewellery Collection' : '999 Pure Silver Collection',
      subtitle:
        group === 'GOLD'
          ? 'Explore all 24K, 22K BIS 916 & 18K gold ornaments at Raza Jewel'
          : 'Explore all 999 pure silver ornaments, payals & pooja articles',
      metalGroup: group,
      category: 'All',
    });
  };

  const handleMenuItemClick = (group: 'GOLD' | 'SILVER', item: MenuItem) => {
    setHoveredMenu(null);
    setMobileMenuOpen(false);
    setMobileGoldOpen(false);
    setMobileSilverOpen(false);
    onNavigateCatalogPage({
      title: `${group === 'GOLD' ? 'Gold' : 'Silver'} ${item.label}`,
      subtitle: `Browse all ${group === 'GOLD' ? 'Gold' : '999 Pure Silver'} ${item.label} designs`,
      metalGroup: group,
      category: item.category,
      categoryId: item.id,
    });
  };

  const handleCoinsClick = () => {
    setHoveredMenu(null);
    setMobileMenuOpen(false);
    onNavigateCatalogPage({
      title: 'Gold Bars & Coins',
      subtitle: '24K 999.9 pure gold coins and investment silver bars',
      metalGroup: 'All',
      category: 'Coins & Bars',
    });
  };

  const handleContactClick = () => {
    setMobileMenuOpen(false);
    setHoveredMenu(null);
    document.getElementById('showroom-address')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && searchQuery.trim()) {
      e.preventDefault();
      setSearchFocused(false);
      onSearchSubmit(searchQuery);
    }
  };

  const goldCount = items.filter((i) => i.metalPurity !== '999_SILVER').length;
  const silverCount = items.filter((i) => i.metalPurity === '999_SILVER').length;

  const renderDropdown = (group: 'GOLD' | 'SILVER', menuItems: MenuItem[]) => (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.98 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="absolute left-1/2 -translate-x-1/2 top-full pt-3 w-[440px] z-50"
    >
      <div className="rounded-3xl bg-[#F5E8D5] border-2 border-[#C89B42] shadow-2xl p-5 overflow-hidden text-[#521621]">
        <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-[#C89B42]/40">
          <div>
            <span className="font-display text-2xl text-[#942134] font-bold">
              {group === 'GOLD' ? 'Pure Gold Collection' : '999 Pure Silver Edit'}
            </span>
            <p className="text-[11px] text-[#6E3A37]">
              {group === 'GOLD'
                ? `${goldCount} BIS Hallmarked 24K, 22K & 18K designs`
                : `${silverCount} Pure 999 Silver ornaments & pooja articles`}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#942134] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#F5E8D5]">
            <Sparkles className="w-3 h-3 text-[#EBC97D]" />
            {group === 'GOLD' ? 'Gold' : 'Silver'}
          </span>
        </div>

        {/* Purity & Audience Quick Filter Strip */}
        <div className="flex flex-wrap items-center gap-1.5 mb-3">
          {group === 'GOLD' ? (
            (['24K', '22K', '18K'] as MetalPurity[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setHoveredMenu(null);
                  onNavigateCatalogPage({
                    title: `${p} Gold Collection`,
                    subtitle: `All certified ${p} pure gold ornaments`,
                    metalGroup: 'GOLD',
                    category: 'All',
                    purity: p,
                  });
                }}
                className="px-2.5 py-1 rounded-full bg-[#EAD5B8] hover:bg-[#942134] text-[#831B2C] hover:text-[#F5E8D5] text-[11px] font-semibold transition"
              >
                {p} Gold
              </button>
            ))
          ) : (
            <button
              type="button"
              onClick={() => handleMetalTopClick('SILVER')}
              className="px-2.5 py-1 rounded-full bg-[#EAD5B8] hover:bg-[#942134] text-[#831B2C] hover:text-[#F5E8D5] text-[11px] font-semibold transition"
            >
              999 Pure Silver
            </button>
          )}
          <span className="text-[#C89B42] mx-1">•</span>
          {(['Women', 'Men', 'Kids'] as AudienceType[]).map((aud) => (
            <button
              key={aud}
              type="button"
              onClick={() => {
                setHoveredMenu(null);
                onNavigateCatalogPage({
                  title: `${aud}'s ${group === 'GOLD' ? 'Gold' : 'Silver'} Jewellery`,
                  subtitle: `Curated ${group === 'GOLD' ? 'Gold' : '999 Silver'} pieces for ${aud}`,
                  metalGroup: group,
                  category: 'All',
                  audience: aud,
                });
              }}
              className="px-2.5 py-1 rounded-full border border-[#C89B42]/60 hover:bg-[#942134] hover:text-[#F5E8D5] text-[11px] font-medium text-[#521621] transition"
            >
              {aud}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
          {menuItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleMenuItemClick(group, item)}
              className="text-left text-[13px] text-[#521621] hover:text-[#F5E8D5] hover:bg-[#942134] rounded-lg px-3 py-2 transition-colors flex items-center justify-between group/item"
            >
              <span>{item.label}</span>
              <span className="opacity-0 group-hover/item:opacity-100 text-[#EBC97D] text-xs transition-opacity">
                →
              </span>
            </button>
          ))}
        </div>

        <div className="mt-4 pt-3 border-t border-[#C89B42]/40 flex items-center justify-between">
          <button
            type="button"
            onClick={() => handleMetalTopClick(group)}
            className="text-xs font-bold tracking-wide text-[#942134] hover:underline transition"
          >
            VIEW ALL {group === 'GOLD' ? 'GOLD' : 'SILVER'} ITEMS →
          </button>
          <button
            type="button"
            onClick={handleAllJewelleryClick}
            className="text-[11px] text-[#6E3A37] hover:text-[#942134] transition"
          >
            All Jewellery
          </button>
        </div>
      </div>
    </motion.div>
  );

  return (
    <header className="sticky top-0 z-40 w-full max-w-full overflow-x-clip lg:overflow-visible bg-[#EAD5B8]/95 backdrop-blur-xl border-b border-[#C99D46]/55 shadow-sm text-[#731624]">
      <div className="max-w-7xl mx-auto px-2.5 sm:px-6 pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))]">
        <div className="h-14 sm:h-18 flex items-center justify-between gap-1.5 sm:gap-3 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 flex-1 lg:flex-initial">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle Menu"
              aria-expanded={mobileMenuOpen}
              className="lg:hidden p-1.5 rounded-lg text-[#8B1E2E] hover:bg-[#E3BEB8] transition shrink-0"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                onSearchChange('');
                onNavigateHome();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex items-center gap-2 sm:gap-2.5 group min-w-0"
            >
              <motion.div
                initial={{ rotate: -8, scale: 0.92 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
                whileHover={{ scale: 1.06, rotate: 3 }}
                className="shrink-0"
              >
                <RazaCrestLogo className="w-8 h-8 sm:w-12 sm:h-12 drop-shadow-sm" />
              </motion.div>

              <div className="min-w-0">
                <motion.div
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.5 }}
                  className="font-script text-[18px] min-[375px]:text-[21px] sm:text-[33px] text-[#731624] leading-none pt-0.5 truncate"
                >
                  {(shopName || 'Raza Jewellers').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())}
                </motion.div>
                <div className="text-[8px] sm:text-[10px] uppercase tracking-[0.12em] sm:tracking-[0.2em] text-[#8E1F32] font-semibold mt-0.5 truncate">
                  Tadipatri Main Bazar • 916 KDM
                </div>
              </div>
            </a>
          </div>

          {/* SEARCH, ACCOUNT, FAVOURITES AND ADMIN */}
          <div className="flex items-center gap-1 sm:gap-2.5 shrink-0 lg:flex-1 lg:justify-end lg:max-w-2xl">
            <div ref={searchRef} className="relative flex-1 max-w-md hidden lg:block">
              <Search className="w-4 h-4 text-[#942134] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />

              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onClick={() => setSearchFocused(true)}
                onKeyDown={handleSearchKeyDown}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Search necklace, haram, rings, payal..."
                className="w-full pl-10 pr-8 py-2 rounded-full bg-[#F5E8D5] border border-[#C89B42] text-sm text-[#521621] placeholder:text-[#6E3A37]/75 focus:outline-none focus:ring-2 focus:ring-[#EBC97D]/45 transition"
              />

              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E3A37] hover:text-[#942134]"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {renderSearchSuggestions()}
            </div>

            {/* Google / Customer Profile Sign-In Pill */}
            <button
              type="button"
              onClick={onOpenAuth}
              aria-label={customerUser ? `Account ${customerUser.email}` : 'Sign in'}
              title={customerUser ? `Signed in as ${customerUser.email}` : 'Sign in for your personal favourites'}
              className="flex items-center gap-1.5 p-1.5 sm:px-3 sm:py-2 rounded-full border border-[#C99D46]/65 bg-[#EAD5B8] text-[#7A1828] hover:bg-[#E3BEB8] transition text-xs font-semibold shrink-0"
            >
              {customerUser?.picture ? (
                <img
                  src={customerUser.picture}
                  alt={customerUser.name}
                  className="w-4 h-4 sm:w-5 sm:h-5 rounded-full border border-[#E7C882]"
                />
              ) : (
                <User className="w-3.5 h-3.5 text-[#8E1F32]" />
              )}
              <span className="hidden md:inline max-w-[90px] truncate">
                {customerUser ? customerUser.name.split(' ')[0] : 'Sign In'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenFavorites}
              aria-label={`Favourites (${favoritesCount})`}
              className="relative flex items-center gap-1 sm:gap-1.5 px-2 py-1 sm:px-3.5 sm:py-2 rounded-full bg-gradient-to-r from-[#D5A74F] to-[#EBC97D] text-[#5E1623] hover:brightness-105 transition shadow-sm font-bold shrink-0"
            >
              <Heart className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-[#942134]/25 text-[#7A1828]" />
              <span className="text-xs hidden sm:inline">Favourites</span>
              <span className="min-w-4 h-4 sm:min-w-5 sm:h-5 px-1 rounded-full bg-[#942134] text-[#F2E2C9] font-mono-num text-[10px] sm:text-[11px] font-bold flex items-center justify-center">
                {favoritesCount}
              </span>
            </button>

            <a
              href="/admin"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Jeweller Admin Portal"
              title="Open Jeweller Admin Portal in a new page"
              className="flex items-center gap-1 p-1.5 sm:px-2.5 sm:py-2 rounded-full border border-[#C99D46]/70 bg-[#942134] text-[#F2E2C9] hover:bg-[#8B1E2E] transition text-xs font-semibold shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#EBC97D]" />
              <span className="hidden md:inline">Admin</span>
            </a>
          </div>
        </div>

        {/* MOBILE & TABLET SEARCH */}
        <div ref={mobileSearchRef} className="lg:hidden pb-2 relative">
          <div className="relative flex gap-1.5">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[#942134] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onClick={() => setSearchFocused(true)}
                onKeyDown={handleSearchKeyDown}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Search gold or silver categories..."
                className="w-full pl-9 pr-7 py-2 rounded-full bg-[#F5E8D5] border border-[#C89B42] text-xs text-[#521621] placeholder:text-[#6E3A37]/75 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6E3A37]"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {searchQuery.trim().length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearchFocused(false);
                  onSearchSubmit(searchQuery);
                }}
                className="px-3 py-2 rounded-full bg-[#C89B42] text-[#521621] text-[11px] font-bold shrink-0"
              >
                View ({allMatches.length})
              </button>
            )}
          </div>
          {renderSearchSuggestions()}
        </div>

        {/* DESKTOP NAVIGATION */}
        <nav className="hidden lg:flex items-center justify-center gap-8 py-2.5 border-t border-[#C99D46]/30">
          <button
            type="button"
            onClick={() => onNavigateHome()}
            className={`text-[13px] tracking-wide transition py-1 ${
              activePageType === 'home'
                ? 'text-[#8E1F32] font-bold border-b-2 border-[#8E1F32]'
                : 'text-[#731624] hover:text-[#8E1F32]'
            }`}
          >
            Home
          </button>

          <button
            type="button"
            onClick={handleAllJewelleryClick}
            className="text-[13px] tracking-wide text-[#731624] hover:text-[#8E1F32] transition py-1"
          >
            All Jewellery
          </button>

          {/* GOLD DROPDOWN */}
          <div
            className="relative"
            onMouseEnter={() => setHoveredMenu('GOLD')}
            onMouseLeave={() => setHoveredMenu(null)}
          >
            <button
              type="button"
              onClick={() => handleMetalTopClick('GOLD')}
              className="flex items-center gap-1.5 text-[13px] tracking-wide text-[#731624] hover:text-[#8E1F32] transition py-1"
            >
              Gold
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  hoveredMenu === 'GOLD' ? 'rotate-180 text-[#8E1F32]' : ''
                }`}
              />
            </button>

            <AnimatePresence>
              {hoveredMenu === 'GOLD' && renderDropdown('GOLD', goldMenuItems.slice(0, 10))}
            </AnimatePresence>
          </div>

          {/* SILVER DROPDOWN */}
          <div
            className="relative"
            onMouseEnter={() => setHoveredMenu('SILVER')}
            onMouseLeave={() => setHoveredMenu(null)}
          >
            <button
              type="button"
              onClick={() => handleMetalTopClick('SILVER')}
              className="flex items-center gap-1.5 text-[13px] tracking-wide text-[#731624] hover:text-[#8E1F32] transition py-1"
            >
              Silver
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  hoveredMenu === 'SILVER' ? 'rotate-180 text-[#8E1F32]' : ''
                }`}
              />
            </button>

            <AnimatePresence>
              {hoveredMenu === 'SILVER' && renderDropdown('SILVER', silverMenuItems.slice(0, 10))}
            </AnimatePresence>
          </div>

          {/* SPOTLIGHT EDITS */}
          <div
            className="relative"
            onMouseEnter={() => setHoveredMenu('COLLECTIONS')}
            onMouseLeave={() => setHoveredMenu(null)}
          >
            <button
              type="button"
              onClick={() => onNavigateCollection('best-sellers')}
              className="flex items-center gap-1.5 text-[13px] tracking-wide text-[#731624] hover:text-[#8E1F32] transition py-1"
            >
              Collections
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  hoveredMenu === 'COLLECTIONS' ? 'rotate-180 text-[#8E1F32]' : ''
                }`}
              />
            </button>

            <AnimatePresence>
              {hoveredMenu === 'COLLECTIONS' && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.98 }}
                  transition={{ duration: 0.2 }}
                  className="absolute left-1/2 -translate-x-1/2 top-full pt-3 w-[300px] z-50"
                >
                  <div className="rounded-2xl bg-[#F5E8D5] border-2 border-[#C89B42] shadow-2xl p-4 space-y-1.5 text-[#521621]">
                    {COLLECTION_TAGS.map((col) => {
                      const count = items.filter(
                        (i) => Array.isArray(i.collections) && i.collections.includes(col.key as CollectionTag)
                      ).length;
                      return (
                        <button
                          key={col.key}
                          type="button"
                          onClick={() => {
                            setHoveredMenu(null);
                            onNavigateCollection(col.slug);
                          }}
                          className="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-[#942134] hover:text-[#F5E8D5] transition flex items-center justify-between group/col"
                        >
                          <div>
                            <div className="text-sm font-bold">{col.label}</div>
                            <div className="text-[11px] opacity-75">{count} curated items</div>
                          </div>
                          <span className="text-xs font-bold">View →</span>
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button
            type="button"
            onClick={handleCoinsClick}
            className="text-[13px] tracking-wide text-[#731624] hover:text-[#8E1F32] transition py-1"
          >
            Gold Bars &amp; Coins
          </button>

          <button
            type="button"
            onClick={handleContactClick}
            className="text-[13px] tracking-wide text-[#731624] hover:text-[#8E1F32] transition py-1"
          >
            Contact Us
          </button>
        </nav>
      </div>

      {/* MOBILE NAVIGATION DRAWER */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#F5E8D5] text-[#521621] border-t border-[#C89B42] px-4 py-3 pb-6 shadow-2xl max-h-[75vh] overflow-y-auto">
          <button
            type="button"
            onClick={handleAllJewelleryClick}
            className="w-full text-left px-3 py-2.5 text-sm font-bold text-[#942134] border-b border-[#C89B42]/40"
          >
            All Jewellery
          </button>

          <div className="border-b border-[#C89B42]/40 py-2.5 flex flex-wrap gap-1.5 px-2">
            {COLLECTION_TAGS.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigateCollection(c.slug);
                }}
                className="px-3 py-1 rounded-full bg-[#942134] text-[#F5E8D5] text-xs font-semibold"
              >
                {c.label}
              </button>
            ))}
          </div>

          {/* MOBILE GOLD */}
          <div className="border-b border-[#C89B42]/40">
            <button
              type="button"
              onClick={() => setMobileGoldOpen((v) => !v)}
              className="w-full flex items-center justify-between px-3 py-2.5 text-sm font-bold text-[#942134]"
            >
              <span>Gold Jewellery</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${mobileGoldOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {mobileGoldOpen && (
              <div className="grid grid-cols-2 gap-1 px-2 pb-3">
                <button
                  type="button"
                  onClick={() => handleMetalTopClick('GOLD')}
                  className="col-span-2 text-left text-xs font-bold text-[#F5E8D5] bg-[#942134] rounded-lg px-3 py-2"
                >
                  All Gold Items →
                </button>
                {goldMenuItems.map((item) => (
                  <button
                    key={item.id || item.label}
                    type="button"
                    onClick={() => handleMenuItemClick('GOLD', item)}
                    className="text-left text-xs text-[#521621] bg-[#EAD5B8] hover:bg-[#942134] hover:text-[#F5E8D5] rounded-lg px-3 py-2"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* MOBILE SILVER */}
          <div className="border-b border-[#C89B42]/40">
            <button
              type="button"
              onClick={() => setMobileSilverOpen((v) => !v)}
              className="w-full flex items-center justify-between px-3 py-2.5 text-sm font-bold text-[#942134]"
            >
              <span>Silver Jewellery</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${mobileSilverOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {mobileSilverOpen && (
              <div className="grid grid-cols-2 gap-1 px-2 pb-3">
                <button
                  type="button"
                  onClick={() => handleMetalTopClick('SILVER')}
                  className="col-span-2 text-left text-xs font-bold text-[#F5E8D5] bg-[#942134] rounded-lg px-3 py-2"
                >
                  All Silver Items →
                </button>
                {silverMenuItems.map((item) => (
                  <button
                    key={item.id || item.label}
                    type="button"
                    onClick={() => handleMenuItemClick('SILVER', item)}
                    className="text-left text-xs text-[#521621] bg-[#EAD5B8] hover:bg-[#942134] hover:text-[#F5E8D5] rounded-lg px-3 py-2"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleCoinsClick}
            className="w-full text-left px-3 py-2.5 text-sm font-bold text-[#942134] border-b border-[#C89B42]/40"
          >
            Gold Bars &amp; Coins
          </button>

          <button
            type="button"
            onClick={handleContactClick}
            className="w-full text-left px-3 py-2.5 text-sm font-bold text-[#942134] border-b border-[#C89B42]/40"
          >
            Contact Us
          </button>

          <a
            href="/admin"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setMobileMenuOpen(false)}
            className="w-full flex items-center justify-between px-3 py-2.5 text-sm font-bold text-[#831B2C] bg-[#EAD5B8]/60 rounded-xl mt-2"
          >
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#942134]" />
              Jeweller Admin Portal
            </span>
            <span className="text-[11px] font-semibold text-[#942134]">New Page ↗</span>
          </a>
        </div>
      )}
    </header>
  );
}
