import { motion } from 'framer-motion';
import {
  ArrowRight,
  Baby,
  Crown,
  Flame,
  Gem,
  Heart,
  Home,
  LayoutGrid,
  ShieldCheck,
  Sparkles,
  Store,
  User,
} from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
const CollectionPage = lazy(() =>
  import('./components/CollectionPage').then((m) => ({ default: m.CollectionPage }))
);
import { CollectionShowcases } from './components/CollectionShowcases';
const CustomerAuthModal = lazy(() =>
  import('./components/CustomerAuthModal').then((m) => ({ default: m.CustomerAuthModal }))
);
const FavoritesDrawer = lazy(() =>
  import('./components/FavoritesDrawer').then((m) => ({ default: m.FavoritesDrawer }))
);
import { Header, type CatalogViewConfig } from './components/Header';
import { HeroShowcase } from './components/HeroShowcase';
const ItemDetailModal = lazy(() =>
  import('./components/ItemDetailModal').then((m) => ({ default: m.ItemDetailModal }))
);
import { MetalRatesBar } from './components/MetalRatesBar';
import { ShowroomSection } from './components/ShowroomSection';
import { SplashIntro } from './components/SplashIntro';
import { setActiveWeightPrecision } from './utils/pricing';

const AdminPortal = lazy(() =>
  import('./components/AdminPortal').then((m) => ({ default: m.AdminPortal }))
);
import { api } from './services/api';
import {
  AUDIENCE_OPTIONS,
  COLLECTION_TAGS,
  DEFAULT_CATEGORIES,
  DEFAULT_STOREFRONT_VISUALS,
  OCCASION_OPTIONS,
  type AudienceType,
  type CustomerUser,
  type DynamicCategory,
  type JewelryCategory,
  type JewelryItem,
  type MetalGroup,
  type MetalRate,
  type OccasionType,
  type StoreSettings,
  type StorefrontVisuals,
} from './types/jewelry';

const GUEST_FAVORITES_KEY = 'raza_jewel_favorites';
const CUSTOMER_USER_KEY = 'raza_customer_user_v1';
const STORE_CACHE_KEY = 'raza_store_cache_v1';

interface CachedStorePayload {
  items: JewelryItem[];
  rates: MetalRate[];
  settings: StoreSettings;
  visuals: StorefrontVisuals;
  categories?: DynamicCategory[];
}

function readStoreCache(): CachedStorePayload | null {
  try {
    const raw = localStorage.getItem(STORE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      Array.isArray(parsed.items) &&
      Array.isArray(parsed.rates) &&
      parsed.settings &&
      typeof parsed.settings.shopName === 'string' &&
      parsed.visuals &&
      typeof parsed.visuals === 'object' &&
      parsed.visuals.goldCircles
    ) {
      return parsed as CachedStorePayload;
    }
    localStorage.removeItem(STORE_CACHE_KEY);
    return null;
  } catch {
    return null;
  }
}

function writeStoreCache(payload: CachedStorePayload) {
  try {
    localStorage.setItem(STORE_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

const DEFAULT_SETTINGS: StoreSettings = {
  shopName: 'Raza Jewel',
  tagline: 'Pure 24K, 22K & 18K Gold & 999 Silver Heritage Showroom',
  addressLine1: 'Tadipatri Main Bazar',
  addressLine2: 'Near Clock Tower, Main Road, Tadipatri',
  cityStatePin: 'Anantapur District, Andhra Pradesh - 515411',
  phone: '+91 98480 00000',
  whatsapp: '919848000000',
  openingHours: 'Mon - Sun: 10:00 AM - 8:30 PM',
  mapUrl: 'https://maps.google.com/?q=Tadipatri+Main+Bazar+Andhra+Pradesh',
  weightPrecision: 3,
  footerCreditText: 'Designed & Developed by Fayaj',
  footerPhone: '+91 98480 00000',
  reminderTemplate: 'Come and Visit Our Shop!',
  updatedAt: new Date().toISOString(),
};

interface CircleItem {
  label: string;
  visualKey?: string;
  category: JewelryCategory;
  subtitle: string;
  image: string;
  metalGroup: MetalGroup;
}

const GOLD_CIRCLES: CircleItem[] = [
  {
    label: 'Necklace',
    visualKey: 'Necklace',
    category: 'Necklaces',
    subtitle: '22K Gold & Kemp Sets',
    image: '/images/bridal-choker.svg',
    metalGroup: 'GOLD',
  },
  {
    label: 'Chains',
    visualKey: 'Chains',
    category: 'Chains',
    subtitle: '22K Daily & Men',
    image: '/images/mangalsutra.svg',
    metalGroup: 'GOLD',
  },
  {
    label: 'Rings',
    visualKey: 'Rings',
    category: 'Rings',
    subtitle: 'Bridal & Daily Rings',
    image: '/images/gold-ring.svg',
    metalGroup: 'GOLD',
  },
  {
    label: 'Earrings',
    visualKey: 'Earrings',
    category: 'Earrings',
    subtitle: 'Jhumkas & Drops',
    image: '/images/temple-jhumka.svg',
    metalGroup: 'GOLD',
  },
  {
    label: 'Bangles',
    visualKey: 'Bangles',
    category: 'Bangles & Bracelets',
    subtitle: 'Nakshi Kadas & Sets',
    image: '/images/gold-bangles.svg',
    metalGroup: 'GOLD',
  },
  {
    label: 'Harams',
    visualKey: 'Harams',
    category: 'Harams',
    subtitle: '22K Bridal Harams',
    image: '/images/kasu-haram.svg',
    metalGroup: 'GOLD',
  },
];

const SILVER_CIRCLES: CircleItem[] = [
  {
    label: 'Fancy Payal',
    visualKey: 'Fancy Payal',
    category: 'Fancy Payal',
    subtitle: 'Designer Bridal Anklets',
    image: '/images/silver-payal.svg',
    metalGroup: 'SILVER',
  },
  {
    label: 'Payal',
    visualKey: 'Payal',
    category: 'Payal',
    subtitle: 'Pure Silver Ghungroo',
    image: '/images/silver-payal.svg',
    metalGroup: 'SILVER',
  },
  {
    label: 'Toe Rings',
    visualKey: 'Toe Rings',
    category: 'Toe Rings',
    subtitle: 'Jodve & Silver Sets',
    image: '/images/silver-payal.svg',
    metalGroup: 'SILVER',
  },
  {
    label: 'Chains',
    visualKey: 'Chains',
    category: 'Chains',
    subtitle: '999 Daily Silver',
    image: '/images/gold-coin.svg',
    metalGroup: 'SILVER',
  },
  {
    label: 'Pooja Sets',
    visualKey: 'Pooja Sets',
    category: 'Pooja Sets',
    subtitle: 'Plates, Kalash & Idols',
    image: '/images/silver-pooja.svg',
    metalGroup: 'SILVER',
  },
  {
    label: 'Deepam',
    visualKey: 'Deepam',
    category: 'Deepam',
    subtitle: 'Kamakshi & Kutthu Lamps',
    image: '/images/silver-pooja.svg',
    metalGroup: 'SILVER',
  },
];

const AUDIENCE_CARDS: {
  key: AudienceType;
  title: string;
  subtitle: string;
  badge: string;
  accent: string;
  image: string;
  icon: typeof Crown;
}[] = [
  {
    key: 'Women',
    title: "Women's Jewelry",
    subtitle: 'Bridal Harams, Necklaces, Jhumkas, Chokers & Nakshi Bangles',
    badge: 'Bridal & Everyday',
    accent: 'from-[#9B2438] via-[#8E1F32] to-[#7A1828]',
    image: '/images/kasu-haram.svg',
    icon: Crown,
  },
  {
    key: 'Men',
    title: "Men's Jewelry",
    subtitle: 'Bold 22K Gold Chains, Signet Rings, Heavy Kadas & Watches',
    badge: 'Bold Heritage',
    accent: 'from-[#A32B3E] via-[#912033] to-[#7E1929]',
    image: '/images/mangalsutra.svg',
    icon: ShieldCheck,
  },
  {
    key: 'Kids',
    title: "Kids' Jewelry",
    subtitle: 'Baby Gold Bangles, Nazariya Bracelets, Studs & Silver Payals',
    badge: 'Blessings & Gifts',
    accent: 'from-[#942134] via-[#8B1E2E] to-[#781727]',
    image: '/images/gold-bangles.svg',
    icon: Baby,
  },
];

const OCCASION_VISUALS: Record<
  Exclude<OccasionType, 'None'>,
  { badge: string; image: string; accent: string; icon: typeof Sparkles }
> = {
  'Wedding & Bridal': {
    badge: 'Bridal Muhurtham',
    image: '/images/kasu-haram.svg',
    accent: 'from-[#982235] to-[#831B2C]',
    icon: Crown,
  },
  'Daily Wear': {
    badge: 'Lightweight 22K & 18K',
    image: '/images/temple-jhumka.svg',
    accent: 'from-[#A32B3E] to-[#8B1E2E]',
    icon: Sparkles,
  },
  'Festive & Party': {
    badge: 'Statement Glamour',
    image: '/images/temple-jhumka.svg',
    accent: 'from-[#9B2438] to-[#871C2D]',
    icon: Flame,
  },
  'Office & Minimal': {
    badge: 'Modern Sleek',
    image: '/images/gold-ring.svg',
    accent: 'from-[#A32B3E] to-[#8E1F32]',
    icon: Gem,
  },
  'Temple & Traditional': {
    badge: 'Nakshi Heritage',
    image: '/images/gold-bangles.svg',
    accent: 'from-[#B24456] to-[#7E1929]',
    icon: Store,
  },
  'Gifting & Pooja': {
    badge: 'Auspicious Pure',
    image: '/images/silver-pooja.svg',
    accent: 'from-[#9E273B] to-[#8B1E2E]',
    icon: Heart,
  },
};

const DEFAULT_CATEGORY_CONFIG: CatalogViewConfig = {
  title: 'Complete Jewellery Catalog',
  subtitle: 'Filter by category, metal, purity, weight in grams, price range, and occasion.',
  metalGroup: 'All',
  category: 'All',
  purity: 'All',
  audience: 'All',
  occasion: 'All',
};

type ActivePage =
  | { type: 'home' }
  | { type: 'collection'; slug: string }
  | { type: 'category'; config: CatalogViewConfig }
  | { type: 'admin' };

function slugifyCategory(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function parseCatalogPath(path: string, cats: DynamicCategory[]): CatalogViewConfig {
  if (!path.startsWith('/category/')) return DEFAULT_CATEGORY_CONFIG;
  const slug = path.replace('/category/', '').split('/')[0].toLowerCase();
  if (!slug || slug === 'all') return DEFAULT_CATEGORY_CONFIG;
  if (slug === 'gold') {
    return {
      title: 'All Gold Jewellery',
      subtitle: '24K, 22K BIS 916 & 18K gold ornaments handcrafted in Tadipatri',
      metalGroup: 'GOLD',
      category: 'All',
      purity: 'All',
      audience: 'All',
      occasion: 'All',
    };
  }
  if (slug === 'silver') {
    return {
      title: '999 Pure Silver Edit',
      subtitle: 'Anklets, Jodve, Idols, Pooja Plates & Silver Gifts',
      metalGroup: 'SILVER',
      category: 'All',
      purity: '999_SILVER',
      audience: 'All',
      occasion: 'All',
    };
  }
  const audMatch = AUDIENCE_OPTIONS.find((a) => slugifyCategory(a.key) === slug);
  if (audMatch) {
    return {
      title: audMatch.label,
      subtitle: `Curated ${audMatch.label.toLowerCase()} in 24K, 22K, 18K gold & 999 silver`,
      metalGroup: 'All',
      category: 'All',
      purity: 'All',
      audience: audMatch.key,
      occasion: 'All',
    };
  }
  const occMatch = OCCASION_OPTIONS.find((o) => slugifyCategory(o.key) === slug);
  if (occMatch) {
    return {
      title: `${occMatch.key} Collection`,
      subtitle: occMatch.subtitle,
      metalGroup: 'All',
      category: 'All',
      purity: 'All',
      audience: 'All',
      occasion: occMatch.key,
    };
  }
  const catMatch = cats.find((c) => slugifyCategory(c.name) === slug || c.id.toLowerCase() === slug);
  if (catMatch) {
    return {
      title: `${catMatch.metalGroup === 'GOLD' ? 'Gold' : 'Silver'} ${catMatch.name}`,
      subtitle: `Explore our ${catMatch.name.toLowerCase()} collection • Raza Jewel, Tadipatri`,
      metalGroup: catMatch.metalGroup,
      category: catMatch.name,
      categoryId: catMatch.id,
      purity: 'All',
      audience: 'All',
      occasion: 'All',
    };
  }
  return DEFAULT_CATEGORY_CONFIG;
}

function readGuestFavorites(): number[] {
  try {
    const raw = localStorage.getItem(GUEST_FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'number') : [];
  } catch {
    return [];
  }
}

function writeGuestFavorites(ids: number[]) {
  try {
    localStorage.setItem(GUEST_FAVORITES_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}

function readSavedUser(): CustomerUser | null {
  try {
    const raw = localStorage.getItem(CUSTOMER_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.id === 'string' &&
      (typeof parsed.email === 'string' || typeof parsed.phone === 'string')
    ) {
      return parsed as CustomerUser;
    }
    return null;
  } catch {
    return null;
  }
}

export function App() {
  const cachedInit = useMemo(() => readStoreCache(), []);
  const [items, setItems] = useState<JewelryItem[]>(() => cachedInit?.items || []);
  const [rates, setRates] = useState<MetalRate[]>(() => cachedInit?.rates || []);
  const [settings, setSettings] = useState<StoreSettings>(() => cachedInit?.settings || DEFAULT_SETTINGS);
  const [visuals, setVisuals] = useState<StorefrontVisuals>(
    () => cachedInit?.visuals || DEFAULT_STOREFRONT_VISUALS
  );
  const [categories, setCategories] = useState<DynamicCategory[]>(
    () => (cachedInit?.categories && cachedInit.categories.length > 0 ? cachedInit.categories : DEFAULT_CATEGORIES)
  );
  // Keep global display precision synchronized before child weight renders
  useMemo(() => setActiveWeightPrecision(settings.weightPrecision), [settings.weightPrecision]);
  const [loading, setLoading] = useState(() => !cachedInit);
  const [loadError, setLoadError] = useState('');

  const hasInitialDeepLinkItem = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const q = new URLSearchParams(window.location.search).get('item');
    return Boolean(q) || window.location.pathname.startsWith('/item/');
  }, []);

  // Customer Auth & Per-User Favorites
  const [customerUser, setCustomerUser] = useState<CustomerUser | null>(() => readSavedUser());
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Navigation page state (Home vs dedicated Collection/Category/Admin page)
  const [activePage, setActivePage] = useState<ActivePage>(() => {
    const path = typeof window !== 'undefined' ? window.location.pathname : '/';
    if (path === '/admin' || path.startsWith('/admin/')) {
      return { type: 'admin' };
    }
    if (path.startsWith('/collections/')) {
      const slug = path.replace('/collections/', '').split('/')[0];
      if (COLLECTION_TAGS.some((t) => t.slug === slug)) {
        return { type: 'collection', slug };
      }
    }
    if (path === '/catalog' || path.startsWith('/category/')) {
      const initCats =
        cachedInit?.categories && cachedInit.categories.length > 0
          ? cachedInit.categories
          : DEFAULT_CATEGORIES;
      return { type: 'category', config: parseCatalogPath(path, initCats) };
    }
    return { type: 'home' };
  });

  // Search query shared with Header and dedicated Catalog view
  const [searchQuery, setSearchQuery] = useState('');

  // Favorites & detail modal
  const [favoriteIds, setFavoriteIds] = useState<number[]>(() => readGuestFavorites());
  const [selectedItem, setSelectedItem] = useState<JewelryItem | null>(null);
  const [favoritesOpen, setFavoritesOpen] = useState(false);

  const initialLoadDone = useRef(false);
  const deepLinkOpenedRef = useRef(false);
  const lastMutationAtRef = useRef(0);
  const categoriesRef = useRef(categories);
  categoriesRef.current = categories;
  const storeRef = useRef({ items, rates, settings, visuals, categories });
  storeRef.current = { items, rates, settings, visuals, categories };

  const patchCache = useCallback((partial: Partial<{
    items: JewelryItem[];
    rates: MetalRate[];
    settings: StoreSettings;
    visuals: StorefrontVisuals;
    categories: DynamicCategory[];
  }>) => {
    lastMutationAtRef.current = Date.now();
    const cur = storeRef.current;
    writeStoreCache({
      items: partial.items ?? cur.items,
      rates: partial.rates ?? cur.rates,
      settings: partial.settings ?? cur.settings,
      visuals: partial.visuals ?? cur.visuals,
      categories: partial.categories ?? cur.categories,
    });
  }, []);

  const handleItemsUpdated = useCallback(
    (nextItems: JewelryItem[]) => {
      setItems(nextItems);
      patchCache({ items: nextItems });
    },
    [patchCache],
  );

  const handleCategoriesUpdated = useCallback(
    (nextCats: DynamicCategory[]) => {
      setCategories(nextCats);
      setActivePage((prev) => {
        if (prev.type !== 'category' || !prev.config.categoryId) return prev;
        const matched = nextCats.find((c) => c.id === prev.config.categoryId);
        if (!matched) return prev;
        if (matched.name === prev.config.category) return prev;
        return {
          ...prev,
          config: {
            ...prev.config,
            category: matched.name,
            title: `${matched.metalGroup === 'GOLD' ? 'Gold' : 'Silver'} ${matched.name}`,
          },
        };
      });
      patchCache({ categories: nextCats });
    },
    [patchCache],
  );

  const handleRatesUpdated = useCallback(
    (nextRates: MetalRate[]) => {
      setRates(nextRates);
      patchCache({ rates: nextRates });
    },
    [patchCache],
  );

  const handleSettingsUpdated = useCallback(
    (nextSettings: StoreSettings) => {
      setActiveWeightPrecision(nextSettings.weightPrecision);
      setSettings(nextSettings);
      patchCache({ settings: nextSettings });
    },
    [patchCache],
  );

  const handleVisualsUpdated = useCallback(
    (nextVisuals: StorefrontVisuals) => {
      setVisuals(nextVisuals);
      patchCache({ visuals: nextVisuals });
    },
    [patchCache],
  );

  const fetchData = useCallback(async () => {
    const startedAt = Date.now();
    try {
      setLoadError('');
      const [itemsRes, ratesRes, settingsRes, visualsRes, categoriesRes] = await Promise.all([
        api.getItems(),
        api.getRates(),
        api.getSettings(),
        api.getVisuals().catch(() => null),
        api.getCategories().catch(() => null),
      ]);
      // Never allow an older in-flight GET or edge replica to overwrite a fresh admin mutation
      if (lastMutationAtRef.current > startedAt - 10000) {
        return;
      }
      setItems(itemsRes);
      setRates(ratesRes);
      setActiveWeightPrecision(settingsRes.weightPrecision);
      setSettings(settingsRes);
      if (visualsRes) setVisuals(visualsRes);
      const nextCats =
        Array.isArray(categoriesRes) && categoriesRes.length > 0
          ? categoriesRes
          : storeRef.current.categories;
      if (Array.isArray(categoriesRes) && categoriesRes.length > 0) {
        setCategories(categoriesRes);
      }
      writeStoreCache({
        items: itemsRes,
        rates: ratesRes,
        settings: settingsRes,
        visuals: visualsRes || storeRef.current.visuals,
        categories: nextCats,
      });
    } catch (err) {
      if (!cachedInit) {
        setLoadError(err instanceof Error ? err.message : 'Unable to connect to showroom database');
      }
    } finally {
      setLoading(false);
      initialLoadDone.current = true;
    }
  }, [cachedInit]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Open shared WhatsApp item link automatically (?item=ID or /item/ID)
  useEffect(() => {
    if (deepLinkOpenedRef.current || items.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const paramId = Number(params.get('item'));
    const pathMatch = window.location.pathname.match(/^\/item\/(\d+)/);
    const targetId = Number.isFinite(paramId) && paramId > 0 ? paramId : pathMatch ? Number(pathMatch[1]) : 0;
    if (targetId > 0) {
      const match = items.find((i) => i.id === targetId);
      if (match) {
        setSelectedItem(match);
        deepLinkOpenedRef.current = true;
      }
    }
  }, [items]);

  // Load user-specific favorites from cloud storage when customerUser changes
  useEffect(() => {
    if (!customerUser) {
      setFavoriteIds(readGuestFavorites());
      return;
    }
    let cancelled = false;
    api
      .getUserFavorites(customerUser.id)
      .then((cloudIds) => {
        if (cancelled) return;
        const guestIds = readGuestFavorites();
        const merged = Array.from(new Set([...(cloudIds || []), ...guestIds]));
        setFavoriteIds(merged);
        if (guestIds.length > 0 && merged.length > (cloudIds?.length || 0)) {
          api.saveUserFavorites(customerUser.id, merged).catch(() => undefined);
          writeGuestFavorites([]);
        }
      })
      .catch(() => {
        // fallback to guest if offline
      });
    return () => {
      cancelled = true;
    };
  }, [customerUser]);

  // Keep selected item refreshed when live rates or items update
  useEffect(() => {
    if (selectedItem) {
      const updated = items.find((i) => i.id === selectedItem.id);
      if (updated) {
        setSelectedItem(updated);
      }
    }
  }, [items, selectedItem]);

  // Handle browser Back/Forward buttons cleanly
  useEffect(() => {
    const handlePop = () => {
      const path = window.location.pathname;
      if (path === '/admin' || path.startsWith('/admin/')) {
        setActivePage({ type: 'admin' });
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }
      if (path.startsWith('/collections/')) {
        const slug = path.replace('/collections/', '').split('/')[0];
        if (COLLECTION_TAGS.some((t) => t.slug === slug)) {
          setActivePage({ type: 'collection', slug });
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
      }
      if (path === '/catalog' || path.startsWith('/category/')) {
        setActivePage({
          type: 'category',
          config: parseCatalogPath(path, categoriesRef.current),
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      setActivePage({ type: 'home' });
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  const navigateHome = useCallback(() => {
    setActivePage({ type: 'home' });
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateAdmin = useCallback(() => {
    setActivePage({ type: 'admin' });
    if (window.location.pathname !== '/admin') {
      window.history.pushState({ admin: true }, '', '/admin');
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const navigateCollection = useCallback((slug: string) => {
    setActivePage({ type: 'collection', slug });
    window.history.pushState({ collection: slug }, '', `/collections/${slug}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateCatalogPage = useCallback((cfg: CatalogViewConfig) => {
    setSearchQuery(cfg.search || '');
    setActivePage({ type: 'category', config: cfg });
    const slugPart =
      cfg.category !== 'All'
        ? slugifyCategory(cfg.category)
        : cfg.occasion && cfg.occasion !== 'All'
          ? slugifyCategory(cfg.occasion)
          : cfg.audience && cfg.audience !== 'All'
            ? slugifyCategory(cfg.audience)
            : cfg.metalGroup !== 'All'
              ? cfg.metalGroup.toLowerCase()
              : 'all';
    const nextUrl = slugPart === 'all' ? '/catalog' : `/category/${slugPart}`;
    window.history.pushState({ category: cfg }, '', nextUrl);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSearchChange = useCallback((q: string) => {
    setSearchQuery(q);
  }, []);

  const handleSearchSubmit = useCallback(
    (q: string) => {
      const clean = q.trim();
      setSearchQuery(clean);
      navigateCatalogPage({
        title: clean ? `Search: "${clean}"` : 'Complete Jewellery Catalog',
        subtitle: clean
          ? `Showing all matching ornaments & collections for "${clean}"`
          : 'Browse every ornament in 24K, 22K, 18K Gold & 999 Silver',
        metalGroup: 'All',
        category: 'All',
        purity: 'All',
        audience: 'All',
        occasion: 'All',
        search: clean,
      });
    },
    [navigateCatalogPage],
  );

  const activeItemIdSet = useMemo(() => new Set(items.map((item) => item.id)), [items]);

  const toggleFavorite = useCallback(
    (item: JewelryItem) => {
      setFavoriteIds((prev) => {
        const cleanPrev = Array.from(new Set(prev)).filter(
          (id) => activeItemIdSet.size === 0 || activeItemIdSet.has(id)
        );
        const next = cleanPrev.includes(item.id)
          ? cleanPrev.filter((id) => id !== item.id)
          : [item.id, ...cleanPrev];
        if (customerUser) {
          api.saveUserFavorites(customerUser.id, next).catch(() => undefined);
        } else {
          writeGuestFavorites(next);
        }
        return next;
      });
    },
    [customerUser, activeItemIdSet],
  );

  const removeFavorite = useCallback(
    (id: number) => {
      setFavoriteIds((prev) => {
        const cleanPrev = Array.from(new Set(prev)).filter(
          (fid) => activeItemIdSet.size === 0 || activeItemIdSet.has(fid)
        );
        const next = cleanPrev.filter((f) => f !== id);
        if (customerUser) {
          api.saveUserFavorites(customerUser.id, next).catch(() => undefined);
        } else {
          writeGuestFavorites(next);
        }
        return next;
      });
    },
    [customerUser, activeItemIdSet],
  );

  const handleSignedIn = useCallback((user: CustomerUser) => {
    setCustomerUser(user);
    try {
      localStorage.setItem(CUSTOMER_USER_KEY, JSON.stringify(user));
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleSignOut = useCallback(() => {
    setCustomerUser(null);
    try {
      localStorage.removeItem(CUSTOMER_USER_KEY);
    } catch {
      // ignore
    }
  }, []);

  const favoriteItems = useMemo(() => {
    const seen = new Set<number>();
    const out: JewelryItem[] = [];
    for (const item of items) {
      if (favoriteIds.includes(item.id) && !seen.has(item.id)) {
        seen.add(item.id);
        out.push(item);
      }
    }
    return out;
  }, [items, favoriteIds]);

  const openCircleItem = (circle: CircleItem & { categoryId?: string }) => {
    navigateCatalogPage({
      title: `${circle.metalGroup === 'GOLD' ? 'Gold' : 'Silver'} ${circle.label}`,
      subtitle: `${circle.subtitle} • Crafted in Tadipatri Main Bazar`,
      metalGroup: circle.metalGroup,
      category: circle.category,
      categoryId: circle.categoryId,
      purity: 'All',
      audience: 'All',
      occasion: 'All',
    });
  };

  const openAudiencePage = (audience: AudienceType) => {
    const labelMap: Record<AudienceType, string> = {
      Women: "Women's Jewellery",
      Men: "Men's Jewellery",
      Kids: "Kids' Jewellery",
      Unisex: 'Unisex & Pooja Silver',
    };
    navigateCatalogPage({
      title: labelMap[audience],
      subtitle: `Curated ${labelMap[audience].toLowerCase()} in 24K, 22K, 18K gold & 999 silver`,
      metalGroup: 'All',
      category: 'All',
      purity: 'All',
      audience,
      occasion: 'All',
    });
  };

  const openOccasionPage = (occasion: OccasionType, subtitle: string) => {
    navigateCatalogPage({
      title: `${occasion} Collection`,
      subtitle,
      metalGroup: 'All',
      category: 'All',
      purity: 'All',
      audience: 'All',
      occasion,
    });
  };

  const syncedGoldCircles = useMemo(() => {
    const goldCats = categories.filter((c) => c.metalGroup === 'GOLD');
    const defaultGolds = DEFAULT_CATEGORIES.filter((c) => c.metalGroup === 'GOLD');
    return GOLD_CIRCLES.flatMap((circle, i) => {
      const byDefaultId = goldCats.find((c) => c.id === defaultGolds[i]?.id);
      const byName = goldCats.find((c) => c.name.toLowerCase() === circle.category.toLowerCase());
      const resolved = byDefaultId || byName;
      if (resolved) {
        return [
          {
            ...circle,
            label: resolved.name,
            category: resolved.name,
            categoryId: resolved.id,
            visualKey: circle.label,
          },
        ];
      }
      return goldCats.length === 0 ? [{ ...circle, visualKey: circle.label }] : [];
    });
  }, [categories]);

  const syncedSilverCircles = useMemo(() => {
    const silverCats = categories.filter((c) => c.metalGroup === 'SILVER');
    const defaultSilvers = DEFAULT_CATEGORIES.filter((c) => c.metalGroup === 'SILVER');
    return SILVER_CIRCLES.flatMap((circle, i) => {
      const byDefaultId = silverCats.find((c) => c.id === defaultSilvers[i]?.id);
      const byName = silverCats.find((c) => c.name.toLowerCase() === circle.category.toLowerCase());
      const resolved = byDefaultId || byName;
      if (resolved) {
        return [
          {
            ...circle,
            label: resolved.name,
            category: resolved.name,
            categoryId: resolved.id,
            visualKey: circle.label,
          },
        ];
      }
      return silverCats.length === 0 ? [{ ...circle, visualKey: circle.label }] : [];
    });
  }, [categories]);

  if (activePage.type === 'admin') {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#DFC39D] flex items-center justify-center text-[#8E1F32] font-display text-xl">
            Loading Raza Jewel Admin Studio...
          </div>
        }
      >
        <AdminPortal
          onClose={navigateHome}
          items={items}
          rates={rates}
          settings={settings}
          visuals={visuals}
          categories={categories}
          onDataChanged={fetchData}
          onItemsUpdated={handleItemsUpdated}
          onCategoriesUpdated={handleCategoriesUpdated}
          onRatesUpdated={handleRatesUpdated}
          onSettingsUpdated={handleSettingsUpdated}
          onVisualsUpdated={handleVisualsUpdated}
        />
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip flex flex-col bg-[#EAD5B8] text-[#5E1623] pb-16 lg:pb-0">
      {!hasInitialDeepLinkItem && <SplashIntro shopName={settings.shopName} />}
      {/* Live Metal Rates Top Ribbon */}
      <MetalRatesBar rates={rates} shopLocation={settings.addressLine1} />

      {/* Main Sticky Header */}
      <Header
        shopName={settings.shopName}
        searchQuery={searchQuery}
        onSearchSubmit={handleSearchSubmit}
        onSearchChange={handleSearchChange}
        activePageType={activePage.type}
        onNavigateHome={navigateHome}
        onNavigateCollection={navigateCollection}
        onNavigateCatalogPage={navigateCatalogPage}
        favoritesCount={favoriteItems.length}
        onOpenFavorites={() => setFavoritesOpen(true)}
        onOpenAdmin={navigateAdmin}
        customerUser={customerUser}
        onOpenAuth={() => setAuthModalOpen(true)}
        items={items}
        categories={categories}
        onSelectItem={setSelectedItem}
      />

      {activePage.type !== 'home' ? (
        <main className="flex-1 min-w-0 w-full">
          <CollectionPage
            mode={activePage.type}
            slug={activePage.type === 'collection' ? activePage.slug : undefined}
            categoryConfig={activePage.type === 'category' ? activePage.config : undefined}
            searchQuery={searchQuery}
            items={items}
            categories={categories}
            settings={settings}
            favoriteIds={favoriteIds}
            onToggleFavorite={toggleFavorite}
            onOpenItem={setSelectedItem}
            onBackHome={navigateHome}
            onSwitchCollection={navigateCollection}
          />
          <ShowroomSection settings={settings} onOpenAdmin={navigateAdmin} />
        </main>
      ) : (
        <main className="flex-1 min-w-0 w-full">
          {/* 1. The Gold Edit (6 Circular Categories) ON TOP right above scrolling Hero */}
          <section className="py-5 sm:py-7 bg-gradient-to-b from-[#E4C2BC] via-[#EAD5B8] to-[#DFC39D] border-b border-[#C99D46]/45">
            <div className="max-w-7xl mx-auto px-3 sm:px-6">
              <div className="rounded-3xl bg-[#EAD5B8] border border-[#C99D46]/55 p-4 sm:p-5 shadow-sm">
                <div className="flex flex-wrap min-[360px]:flex-nowrap items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-full bg-[#942134] border border-[#E7C882] text-[#EBC97D] flex items-center justify-center shadow-sm">
                      <Gem className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="font-display text-lg sm:text-2xl font-bold text-[#731624]">
                        The Gold Edit 
                      </h2>
                      <p className="text-[11px] sm:text-xs text-[#6E3236]">
                        {syncedGoldCircles.map((c) => c.label).join(' • ')}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      navigateCatalogPage({
                        title: 'All Gold Jewellery',
                        subtitle: 'All 24K, 22K BIS 916 KDM & 18K gold ornaments, coins & bridal sets',
                        metalGroup: 'GOLD',
                        category: 'All',
                        purity: 'All',
                        audience: 'All',
                        occasion: 'All',
                      })
                    }
                    className="text-xs font-bold text-[#7A1828] hover:text-[#731624] flex items-center gap-1 bg-[#E3BDB7] px-3 py-1.5 rounded-full border border-[#C99D46]/50 transition shrink-0 whitespace-nowrap"
                  >
                    All Gold <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 sm:gap-5">
                  {syncedGoldCircles.map((circle, idx) => (
                    <motion.button
                      key={`gold-${circle.label}`}
                      onClick={() => openCircleItem(circle)}
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: idx * 0.04, duration: 0.3 }}
                      whileHover={{ y: -4 }}
                      whileTap={{ scale: 0.96 }}
                      className="group flex flex-col items-center text-center focus:outline-none min-w-0"
                    >
                      <div className="relative w-16 h-16 min-[360px]:w-18 min-[360px]:h-18 sm:w-24 sm:h-24 rounded-full p-1 bg-gradient-to-br from-[#C99D46] via-[#EBC97D] to-[#A67B28] shadow-md group-hover:shadow-xl transition">
                        <div className="w-full h-full rounded-full overflow-hidden bg-[#EAD5B8] border-2 border-[#942134]/25">
                          <img
                            src={visuals?.goldCircles?.[circle.label] || visuals?.goldCircles?.[circle.visualKey || ''] || circle.image}
                            onError={(e) => {
                              if (e.currentTarget.src !== window.location.origin + circle.image) {
                                e.currentTarget.src = circle.image;
                              }
                            }}
                            alt={circle.label}
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                          />
                        </div>
                      </div>
                      <span className="mt-1.5 font-display text-xs sm:text-sm font-bold text-[#731624] group-hover:text-[#8E1F32] transition leading-tight">
                        {circle.label}
                      </span>
                      <span className="text-[10px] text-[#6E3236] hidden sm:block line-clamp-1">
                        {circle.subtitle}
                      </span>
                    </motion.button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Animated Editorial Hero Banner (Disappearing & Scrolling Showcase) */}
          <HeroShowcase
            slides={visuals?.heroSlides || []}
            onSelectCategory={(cat: string) =>
              navigateCatalogPage({
                title: cat === 'All' ? 'Complete Jewellery Catalog' : `${cat} Collection`,
                subtitle: `Browse every ${cat === 'All' ? 'ornament' : cat.toLowerCase()} in our Tadipatri Main Bazar showroom`,
                metalGroup: 'All',
                category: cat,
                purity: 'All',
                audience: 'All',
                occasion: 'All',
              })
            }
          />

          {/* Explore Silver Edit + Audience + Occasions */}
          <section className="py-10 sm:py-14 bg-gradient-to-b from-[#E4C2BC] via-[#EAD5B8] to-[#DFC39D] border-b border-[#C99D46]/40 overflow-hidden">
            <div className="max-w-7xl mx-auto px-3 sm:px-6 space-y-10">
              {/* 2. The Silver Edit - Circular Grid (Exact 6 Categories, No Horizontal Scroll) */}
              <div className="rounded-3xl bg-[#E3BDB7]/75 border border-[#C99D46]/50 p-4 sm:p-6 shadow-sm">
                <div className="flex flex-wrap min-[360px]:flex-nowrap items-center justify-between gap-2 mb-5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-full bg-[#8E1F32] border border-[#E7C882] text-[#EBC97D] flex items-center justify-center shadow-sm">
                      <Sparkles className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-display text-lg sm:text-2xl font-bold text-[#731624]">
                        The Silver Edit 
                      </h3>
                      <p className="text-[11px] sm:text-xs text-[#6E3236]">
                        {syncedSilverCircles.map((c) => c.label).join(' • ')}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      navigateCatalogPage({
                        title: '999 Pure Silver Edit',
                        subtitle: 'All 999 Silver Payals, Toe Rings, Chains, Pooja Sets, Idols & Deepam',
                        metalGroup: 'SILVER',
                        category: 'All',
                        purity: '999_SILVER',
                        audience: 'All',
                        occasion: 'All',
                      })
                    }
                    className="text-xs font-bold text-[#7A1828] hover:text-[#731624] flex items-center gap-1 bg-[#EAD5B8] px-3 py-1.5 rounded-full border border-[#C99D46]/45 transition shrink-0 whitespace-nowrap"
                  >
                    All Silver <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 sm:gap-5">
                  {syncedSilverCircles.map((circle, idx) => (
                    <motion.button
                      key={`silver-${circle.label}`}
                      onClick={() => openCircleItem(circle)}
                      initial={{ opacity: 0, scale: 0.9 }}
                      whileInView={{ opacity: 1, scale: 1 }}
                      viewport={{ once: true, amount: 0.2 }}
                      transition={{ delay: idx * 0.04, duration: 0.35 }}
                      whileHover={{ y: -4 }}
                      whileTap={{ scale: 0.96 }}
                      className="group flex flex-col items-center text-center focus:outline-none min-w-0"
                    >
                      <div className="relative w-16 h-16 min-[360px]:w-18 min-[360px]:h-18 sm:w-24 sm:h-24 rounded-full p-1 bg-gradient-to-br from-[#C99D46] via-[#EBC97D] to-[#A67B28] shadow-md group-hover:shadow-xl transition">
                        <div className="w-full h-full rounded-full overflow-hidden bg-[#EAD5B8] border-2 border-[#942134]/25">
                          <img
                            src={visuals?.silverCircles?.[circle.label] || visuals?.silverCircles?.[circle.visualKey || ''] || circle.image}
                            onError={(e) => {
                              if (e.currentTarget.src !== window.location.origin + circle.image) {
                                e.currentTarget.src = circle.image;
                              }
                            }}
                            alt={circle.label}
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                          />
                        </div>
                      </div>
                      <span className="mt-2 font-display text-xs sm:text-sm font-bold text-[#731624] group-hover:text-[#8E1F32] transition leading-tight">
                        {circle.label}
                      </span>
                      <span className="text-[10px] text-[#6E3236] hidden sm:block line-clamp-1">
                        {circle.subtitle}
                      </span>
                    </motion.button>
                  ))}
                </div>
              </div>

              {/* Women / Men / Kids Interactive Spotlight Cards */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-display text-lg sm:text-2xl font-bold text-[#5E1623] flex items-center gap-2">
                    <span className="w-6 h-0.5 bg-[#C89B42] inline-block" />
                    Shop by Who You Celebrate
                  </h3>
                  <span className="text-[11px] font-semibold text-[#942134] hidden sm:inline">
                    Women • Men • Kids
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
                  {AUDIENCE_CARDS.map((card, idx) => {
                    const Icon = card.icon;
                    return (
                      <motion.button
                        key={card.key}
                        onClick={() => openAudiencePage(card.key)}
                        initial={{ opacity: 0, y: 18 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.25 }}
                        transition={{ delay: idx * 0.08, duration: 0.4 }}
                        whileHover={{ y: -4 }}
                        whileTap={{ scale: 0.99 }}
                        className={`group relative overflow-hidden rounded-2xl bg-gradient-to-br ${card.accent} text-[#F5E8D5] p-4 sm:p-5 text-left border border-[#C89B42]/45 shadow-lg hover:shadow-xl transition`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="space-y-1.5 z-10 min-w-0">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#C89B42]/20 border border-[#C89B42]/45 text-[10px] font-bold uppercase tracking-wider text-[#EBC97D]">
                              <Icon className="w-3 h-3" /> {card.badge}
                            </span>
                            <h4 className="font-display text-xl sm:text-2xl font-bold text-[#F5E8D5]">
                              {card.title}
                            </h4>
                            <p className="text-xs text-[#EAD5B8]/85 line-clamp-2 max-w-[240px]">
                              {card.subtitle}
                            </p>
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#EBC97D] pt-1 group-hover:translate-x-1 transition-transform">
                              Explore {card.key} <ArrowRight className="w-3.5 h-3.5" />
                            </span>
                          </div>
                          <div className="w-20 h-20 sm:w-24 sm:h-24 shrink-0 rounded-full bg-[#F5E8D5] border-2 border-[#C89B42]/65 p-1 shadow-inner group-hover:scale-105 transition-transform duration-500 overflow-hidden">
                            <img
                              src={visuals?.audienceImages?.[card.key as 'Women' | 'Men' | 'Kids'] || card.image}
                              alt={card.title}
                              onError={(e) => {
                                if (!e.currentTarget.dataset.fb) {
                                  e.currentTarget.dataset.fb = '1';
                                  e.currentTarget.src = card.image;
                                }
                              }}
                              className="w-full h-full object-cover rounded-full"
                            />
                          </div>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Shop by Occasion Grid */}
              <div>
                <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 mb-4">
                  <div className="min-w-0">
                    <h3 className="font-display text-lg sm:text-2xl font-bold text-[#5E1623] flex items-center gap-2">
                      <span className="w-6 h-0.5 bg-[#C89B42] inline-block shrink-0" />
                      Shop by Occasion
                    </h3>
                    <p className="text-xs text-[#6E3440] mt-0.5">
                      Wedding Muhurtham, Daily Wear, Festive Glamour, Office &amp; Temple Heritage
                    </p>
                  </div>
                  <button
                    onClick={() => navigateCatalogPage(DEFAULT_CATEGORY_CONFIG)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#942134] hover:bg-[#8B1E2E] text-[#F2E2C9] border border-[#E7C882]/70 text-xs font-bold transition shadow-sm shrink-0 whitespace-nowrap"
                  >
                    All Jewellery <ArrowRight className="w-3.5 h-3.5 text-[#EBC97D]" />
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
                  {OCCASION_OPTIONS.map((occ, idx) => {
                    const visual = OCCASION_VISUALS[occ.key];
                    const OccIcon = visual.icon;
                    return (
                      <motion.button
                        key={occ.key}
                        onClick={() => openOccasionPage(occ.key, occ.subtitle)}
                        initial={{ opacity: 0, y: 16 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.15 }}
                        transition={{ delay: idx * 0.05, duration: 0.35 }}
                        whileHover={{ y: -4 }}
                        whileTap={{ scale: 0.98 }}
                        className={`group rounded-2xl bg-gradient-to-b ${visual.accent} border border-[#C89B42]/45 p-3 sm:p-3.5 text-left text-[#F5E8D5] shadow-md hover:shadow-xl transition flex flex-col justify-between`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-[#EBC97D] bg-[#781727]/80 px-2 py-0.5 rounded-full border border-[#C89B42]/30">
                            <OccIcon className="w-2.5 h-2.5" />
                            {visual.badge.split(' ')[0]}
                          </span>
                          <div className="w-10 h-10 rounded-full bg-[#F5E8D5] border border-[#C89B42] p-0.5 shrink-0 group-hover:scale-105 transition overflow-hidden">
                            <img
                              src={visuals?.occasionImages?.[occ.key] || visual.image}
                              alt={occ.key}
                              onError={(e) => {
                                if (!e.currentTarget.dataset.fb) {
                                  e.currentTarget.dataset.fb = '1';
                                  e.currentTarget.src = visual.image;
                                }
                              }}
                              className="w-full h-full object-cover rounded-full"
                            />
                          </div>
                        </div>
                        <div>
                          <div className="font-display text-sm sm:text-base font-bold text-[#F5E8D5] group-hover:text-[#EBC97D] transition leading-tight">
                            {occ.key}
                          </div>
                          <p className="text-[11px] text-[#EAD5B8]/80 line-clamp-2 mt-1 leading-snug">
                            {occ.subtitle}
                          </p>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {loading ? (
            <div className="max-w-7xl mx-auto px-4 py-12 grid grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-[#EAD5B8] rounded-2xl border border-[#C89B42]/40 overflow-hidden animate-pulse"
                >
                  <div className="aspect-square bg-[#DFC39D]" />
                  <div className="p-4 space-y-2.5">
                    <div className="h-3 w-1/3 bg-[#C89B42]/35 rounded" />
                    <div className="h-4 w-3/4 bg-[#C89B42]/40 rounded" />
                    <div className="h-6 w-1/2 bg-[#C89B42]/35 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : loadError ? (
            <div className="max-w-xl mx-auto px-4 my-10">
              <div className="bg-[#942134] border border-[#C89B42] rounded-2xl p-6 text-center text-[#F5E8D5] shadow-lg">
                <p className="font-semibold">{loadError}</p>
                <button
                  onClick={fetchData}
                  className="mt-3 px-4 py-2 rounded-lg bg-[#C89B42] text-[#521621] text-xs font-bold hover:bg-[#EBC97D]"
                >
                  Retry Connection
                </button>
              </div>
            </div>
          ) : (
            <CollectionShowcases
              items={items}
              settings={settings}
              favoriteIds={favoriteIds}
              onToggleFavorite={toggleFavorite}
              onOpenItem={setSelectedItem}
              onOpenCollectionPage={navigateCollection}
            />
          )}

          {/* Call to Browse All CTA Banner (Light Rose-Red Velvet & Gold) */}
          <section className="py-10 bg-gradient-to-r from-[#DFB6B0] via-[#E4C2BC] to-[#DFC39D] text-[#731624] border-y border-[#C99D46]/50">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-center justify-between gap-6 text-center md:text-left">
              <div>
                <span className="text-[11px] uppercase tracking-[0.2em] text-[#8B1E2E] font-bold">
                  Organized Weight, Price &amp; Occasion Filters
                </span>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold mt-1 text-[#731624]">
                  Looking for a specific gram weight or budget?
                </h2>
                <p className="text-xs sm:text-sm text-[#6E3236] mt-1">
                  Switch seamlessly between Necklaces, Rings, Chains, Harams &amp; Silverware inside our dedicated Showroom Catalog.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
                <button
                  onClick={() => navigateCatalogPage(DEFAULT_CATEGORY_CONFIG)}
                  className="px-6 py-3 rounded-full bg-[#942134] hover:bg-[#8B1E2E] text-[#F2E2C9] text-sm font-bold shadow-md transition flex items-center gap-2"
                >
                  <LayoutGrid className="w-4 h-4 text-[#EBC97D]" /> Browse All Ornaments
                </button>
                <button
                  onClick={() => setFavoritesOpen(true)}
                  className="px-5 py-3 rounded-full bg-[#EAD5B8] hover:bg-[#DFC39D] border border-[#C99D46] text-[#7A1828] text-sm font-semibold transition flex items-center gap-2"
                >
                  <Heart className="w-4 h-4 text-[#942134]" /> Shortlist ({favoriteItems.length})
                </button>
              </div>
            </div>
          </section>

          {/* Showroom Location & Promises */}
          <ShowroomSection settings={settings} onOpenAdmin={navigateAdmin} />
        </main>
      )}

      {/* Mobile Sticky Bottom Quick Bar (safe-area aware for iPhone & Android nav bars) */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 w-full max-w-full bg-[#E3BDB7]/95 backdrop-blur-md border-t border-[#C99D46]/55 pl-[max(0.25rem,env(safe-area-inset-left))] pr-[max(0.25rem,env(safe-area-inset-right))] pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] flex items-center justify-around shadow-[0_-4px_20px_rgba(142,42,59,0.12)] text-[#521621]">
        <button
          onClick={navigateHome}
          className={`flex flex-col items-center gap-0.5 text-[9px] min-[375px]:text-[10px] font-semibold px-0.5 min-[375px]:px-1 py-0.5 min-w-0 ${
            activePage.type === 'home' ? 'text-[#942134]' : 'text-[#521621]/80'
          }`}
        >
          <Home className="w-4 h-4 shrink-0" />
          <span>Home</span>
        </button>
        <button
          onClick={() =>
            navigateCatalogPage({
              title: 'All Gold Jewellery',
              subtitle: '24K, 22K BIS 916 & 18K gold ornaments',
              metalGroup: 'GOLD',
              category: 'All',
              purity: 'All',
              audience: 'All',
              occasion: 'All',
            })
          }
          className="flex flex-col items-center gap-0.5 text-[9px] min-[375px]:text-[10px] font-semibold text-[#521621]/85 px-0.5 min-[375px]:px-1 py-0.5 min-w-0"
        >
          <Gem className="w-4 h-4 shrink-0 text-[#942134]" />
          <span>Gold</span>
        </button>
        <button
          onClick={() =>
            navigateCatalogPage({
              title: '999 Pure Silver Edit',
              subtitle: 'Anklets, Jodve, Idols, Pooja Plates & Silver Gifts',
              metalGroup: 'SILVER',
              category: 'All',
              purity: '999_SILVER',
              audience: 'All',
              occasion: 'All',
            })
          }
          className="flex flex-col items-center gap-0.5 text-[9px] min-[375px]:text-[10px] font-semibold text-[#521621]/85 px-0.5 min-[375px]:px-1 py-0.5 min-w-0"
        >
          <Sparkles className="w-4 h-4 shrink-0 text-[#731624]" />
          <span>Silver</span>
        </button>
        <button
          onClick={() => navigateCatalogPage(DEFAULT_CATEGORY_CONFIG)}
          className={`flex flex-col items-center gap-0.5 text-[9px] min-[375px]:text-[10px] font-semibold px-0.5 min-[375px]:px-1 py-0.5 min-w-0 ${
            activePage.type === 'category' ? 'text-[#942134]' : 'text-[#521621]/85'
          }`}
        >
          <LayoutGrid className="w-4 h-4 shrink-0" />
          <span>Catalog</span>
        </button>
        <button
          onClick={() => setFavoritesOpen(true)}
          className="relative flex flex-col items-center gap-0.5 text-[9px] min-[375px]:text-[10px] font-semibold text-[#521621] px-0.5 min-[375px]:px-1 py-0.5 min-w-0"
        >
          <Heart
            className={`w-4 h-4 shrink-0 ${
              favoriteItems.length > 0 ? 'fill-[#942134] text-[#942134]' : 'text-[#731624]'
            }`}
          />
          <span className="truncate">List ({favoriteItems.length})</span>
        </button>
        <button
          onClick={() => setAuthModalOpen(true)}
          className="flex flex-col items-center gap-0.5 text-[9px] min-[375px]:text-[10px] font-semibold text-[#521621]/85 px-0.5 min-[375px]:px-1 py-0.5 min-w-0"
        >
          <User className={`w-4 h-4 shrink-0 ${customerUser ? 'text-[#942134]' : ''}`} />
          <span className="truncate max-w-[46px] min-[375px]:max-w-[54px]">{customerUser ? customerUser.name.split(' ')[0] : 'Sign In'}</span>
        </button>
      </div>

      {/* Item Full Detail Modal (Touch/Pinch Zoom + Net/Gross/Stone Weight + Hallmark KDM) */}
      <Suspense fallback={null}>
        {selectedItem && (
          <ItemDetailModal
            item={selectedItem}
            settings={settings}
            isFavorite={selectedItem ? favoriteIds.includes(selectedItem.id) : false}
            onToggleFavorite={toggleFavorite}
            onClose={() => {
              setSelectedItem(null);
              if (typeof window !== 'undefined' && window.location.search.includes('item=')) {
                window.history.replaceState({}, '', window.location.pathname || '/');
              }
            }}
          />
        )}

        {/* Favorites / Showroom Shortlist Drawer */}
        {favoritesOpen && (
          <FavoritesDrawer
            open={favoritesOpen}
            onClose={() => setFavoritesOpen(false)}
            favorites={favoriteItems}
            settings={settings}
            customerUser={customerUser}
            onOpenAuth={() => setAuthModalOpen(true)}
            onRemoveFavorite={removeFavorite}
            onOpenItem={(item) => {
              setFavoritesOpen(false);
              setSelectedItem(item);
            }}
          />
        )}

        {/* Customer Mobile / Email / Google Sign-In Modal */}
        {authModalOpen && (
          <CustomerAuthModal
            open={authModalOpen}
            onClose={() => setAuthModalOpen(false)}
            user={customerUser}
            onSignedIn={handleSignedIn}
            onSignOut={handleSignOut}
          />
        )}
      </Suspense>
    </div>
  );
}

export default App;
