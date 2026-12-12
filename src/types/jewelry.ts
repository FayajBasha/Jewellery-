export type MetalPurity = '24K' | '22K' | '18K' | '999_SILVER' | 'NONE';

export type MetalGroup = 'All' | 'GOLD' | 'SILVER';

export type AudienceType = 'Women' | 'Men' | 'Kids' | 'Unisex';

export type OccasionType =
  | 'None'
  | 'Wedding & Bridal'
  | 'Daily Wear'
  | 'Festive & Party'
  | 'Office & Minimal'
  | 'Temple & Traditional'
  | 'Gifting & Pooja';

export type CollectionTag = 'best_seller' | 'new_arrival' | 'trending';

export type MakingChargesType = 'flat' | 'percent';

export type DiscountType = 'none' | 'percent' | 'flat';

export type JewelryCategory = string;

export interface DynamicCategory {
  id: string;
  name: string;
  slug: string;
  metalGroup: 'GOLD' | 'SILVER';
  isMainCircle: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export type AvailabilityStatus = 'In Stock' | 'Made to Order' | 'Reserved';

export interface MetalRate {
  purityKey: MetalPurity;
  label: string;
  shortLabel: string;
  ratePerGram: number;
  updatedAt: string;
}

export interface JewelryItem {
  id: number;
  sku: string;
  name: string;
  category: JewelryCategory;
  categoryId?: string;
  metalPurity: MetalPurity;
  audience: AudienceType;
  occasion: OccasionType;
  collections: CollectionTag[];
  grossWeight: number;
  stoneWeight: number;
  netWeight: number;
  wastagePercent: number;
  makingChargesType: MakingChargesType;
  makingCharges: number;
  stoneCharges: number;
  gstApplicable: boolean;
  discountType: DiscountType;
  discountValue: number;
  useLiveRate: boolean;
  customRatePerGram: number;
  description: string;
  availability: AvailabilityStatus;
  coverImageUrl: string;
  cutoutImageUrl: string | null;
  galleryImages: string[];
  featured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface JewelryItemInput {
  sku?: string;
  name: string;
  category: JewelryCategory;
  categoryId?: string;
  metalPurity: MetalPurity;
  audience: AudienceType;
  occasion: OccasionType;
  collections: CollectionTag[];
  grossWeight: number;
  stoneWeight: number;
  netWeight: number;
  wastagePercent: number;
  makingChargesType: MakingChargesType;
  makingCharges: number;
  stoneCharges: number;
  gstApplicable: boolean;
  discountType: DiscountType;
  discountValue: number;
  useLiveRate: boolean;
  customRatePerGram: number;
  description: string;
  availability: AvailabilityStatus;
  coverImageUrl: string;
  cutoutImageUrl?: string | null;
  galleryImages: string[];
  featured: boolean;
}

export type WeightPrecision = 2 | 3 | 4;

export interface StoreSettings {
  shopName: string;
  tagline: string;
  addressLine1: string;
  addressLine2: string;
  cityStatePin: string;
  phone: string;
  whatsapp: string;
  openingHours: string;
  mapUrl: string;
  websiteUrl?: string;
  weightPrecision?: WeightPrecision;
  footerCreditText?: string;
  footerPhone?: string;
  reminderTemplate?: string;
  updatedAt: string;
}

export interface VisitInquiry {
  id: number;
  customerName: string;
  phone: string;
  preferredDate: string;
  itemSkus: string[];
  notes: string;
  createdAt: string;
}

export interface CustomerUser {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  picture?: string;
  provider: 'google' | 'profile' | 'phone';
}

export interface RegisteredCustomer {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  provider: 'google' | 'profile' | 'phone';
  status: 'active' | 'archived';
  archivedAt?: string;
  favoriteCount: number;
  favoriteIds?: number[];
  createdAt: string;
  lastSeenAt: string;
}

export interface CustomerDirectoryResponse {
  customers: RegisteredCustomer[];
  total: number;
  activeCount?: number;
  archivedCount?: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ReminderCapabilities {
  whatsappCloudConfigured: boolean;
  twilioConfigured: boolean;
}

export interface ReminderSendResult {
  ok: boolean;
  status: 'accepted' | 'sent' | 'delivered' | 'read' | 'failed' | 'unconfigured';
  provider?: string;
  channel: 'whatsapp' | 'sms';
  toPhone?: string;
  messageId?: string;
  sentAt?: string;
  error?: string;
}

export interface HeroSlideConfig {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  image: string;
  category: JewelryCategory | 'All';
  badge: string;
}

export interface StorefrontVisuals {
  goldCircles: Record<string, string>;
  silverCircles: Record<string, string>;
  audienceImages: Record<'Women' | 'Men' | 'Kids', string>;
  occasionImages: Record<string, string>;
  heroSlides: HeroSlideConfig[];
  updatedAt: string;
}

export const DEFAULT_HERO_SLIDES: HeroSlideConfig[] = [
  {
    id: 'bridal-haram',
    eyebrow: 'Bridal Temple Heritage • 22K BIS 916',
    title: 'Royal Lakshmi Kasu Harams',
    subtitle:
      'Sculpted in pure 22K antique gold with Kemp rubies and South Indian artistry. Shortlist online & visit our Tadipatri Main Bazar showroom.',
    image: '/images/kasu-haram.svg',
    category: 'Harams',
    badge: 'Bridal Signature',
  },
  {
    id: 'temple-jhumka',
    eyebrow: 'Festive Elegance • Handcrafted Filigree',
    title: 'Mayuri Jhumkas & Bridal Chokers',
    subtitle:
      'Delicate peacock nakshi craftsmanship, Nizam chokers, and heirloom bridal sets crafted for grand celebrations.',
    image: '/images/temple-jhumka.svg',
    category: 'Earrings',
    badge: '916 Hallmarked',
  },
  {
    id: 'gold-bangles',
    eyebrow: 'Everyday & Wedding Radiance',
    title: 'Nakshi Kadas & Gold Bangles',
    subtitle:
      'From sleek daily-wear bangles to grand bridal kadas in 22K & 18K gold — inspect 360° before visiting in person.',
    image: '/images/gold-bangles.svg',
    category: 'Bangles & Bracelets',
    badge: '22K BIS Gold',
  },
  {
    id: 'silver-heritage',
    eyebrow: 'Pure 999 Silver Collection',
    title: 'Sacred Pooja Kalash & Bridal Payals',
    subtitle:
      'Auspicious 999 pure silver Kamakshi lamps, pooja articles, and melodious ghungroo payals crafted for every milestone.',
    image: '/images/silver-pooja.svg',
    category: 'Pooja Sets',
    badge: '999 Pure Silver',
  },
];

export const DEFAULT_STOREFRONT_VISUALS: StorefrontVisuals = {
  goldCircles: {
    Necklace: '/images/bridal-choker.svg',
    Chains: '/images/mangalsutra.svg',
    Rings: '/images/gold-ring.svg',
    Earrings: '/images/temple-jhumka.svg',
    Bangles: '/images/gold-bangles.svg',
    Harams: '/images/kasu-haram.svg',
  },
  silverCircles: {
    'Fancy Payal': '/images/silver-payal.svg',
    Payal: '/images/silver-payal.svg',
    'Toe Rings': '/images/silver-payal.svg',
    Chains: '/images/mangalsutra.svg',
    'Pooja Sets': '/images/silver-pooja.svg',
    Deepam: '/images/silver-pooja.svg',
  },
  audienceImages: {
    Women: '/images/kasu-haram.svg',
    Men: '/images/mangalsutra.svg',
    Kids: '/images/gold-bangles.svg',
  },
  occasionImages: {
    'Wedding & Bridal': '/images/kasu-haram.svg',
    'Daily Wear': '/images/temple-jhumka.svg',
    'Festive & Party': '/images/temple-jhumka.svg',
    'Office & Minimal': '/images/gold-ring.svg',
    'Temple & Traditional': '/images/gold-bangles.svg',
    'Gifting & Pooja': '/images/silver-pooja.svg',
  },
  heroSlides: DEFAULT_HERO_SLIDES,
  updatedAt: '',
};

export const METAL_PURITIES: {
  key: MetalPurity;
  label: string;
  shortLabel: string;
  badgeClass: string;
  group: 'GOLD' | 'SILVER';
}[] = [
  {
    key: '24K',
    label: '24K Gold (999)',
    shortLabel: '24K Gold',
    badgeClass: 'bg-[#EAD5B8] text-[#7A1828] border-[#C99D46]/60',
    group: 'GOLD',
  },
  {
    key: '22K',
    label: '22K Gold (916 BIS)',
    shortLabel: '22K • 916',
    badgeClass: 'bg-[#8E1F32] text-[#F2E2C9] border-[#C99D46]/60',
    group: 'GOLD',
  },
  {
    key: '18K',
    label: '18K Gold (750)',
    shortLabel: '18K Gold',
    badgeClass: 'bg-[#E3BDB7] text-[#7A2332] border-[#C99D46]/55',
    group: 'GOLD',
  },
  {
    key: '999_SILVER',
    label: '999 Pure Silver',
    shortLabel: '999 Silver',
    badgeClass: 'bg-[#F2EAE4] text-[#5E1623] border-[#C4AEB1]',
    group: 'SILVER',
  },
];

export const AUDIENCE_OPTIONS: {
  key: AudienceType;
  label: string;
  shortLabel: string;
  tagline: string;
}[] = [
  {
    key: 'Women',
    label: "Women's Jewelry",
    shortLabel: 'Women',
    tagline: 'Bridal Harams, Necklaces, Jhumkas & Bangles',
  },
  {
    key: 'Men',
    label: "Men's Jewelry",
    shortLabel: 'Men',
    tagline: 'Chains, Signet Rings, Kadas & Gold Watches',
  },
  {
    key: 'Kids',
    label: "Kids' Jewelry",
    shortLabel: 'Kids',
    tagline: 'Baby Bangles, Nazariya, Cute Studs & Payals',
  },
  {
    key: 'Unisex',
    label: 'Unisex & Pooja / Coins',
    shortLabel: 'Unisex',
    tagline: '24K Coins, Bars & 999 Silver Pooja Articles',
  },
];

export const OCCASION_OPTIONS: {
  key: Exclude<OccasionType, 'None'>;
  shortLabel: string;
  subtitle: string;
}[] = [
  {
    key: 'Wedding & Bridal',
    shortLabel: 'Wedding',
    subtitle: 'Grand Bridal Harams, Chokers & Mangalsutras',
  },
  {
    key: 'Daily Wear',
    shortLabel: 'Daily Wear',
    subtitle: 'Lightweight Chains, Studs, Rings & Everyday Bangles',
  },
  {
    key: 'Festive & Party',
    shortLabel: 'Festive',
    subtitle: 'Statement Jhumkas, Kemp Sets & Designer Kadas',
  },
  {
    key: 'Office & Minimal',
    shortLabel: 'Office Wear',
    subtitle: 'Sleek 18K & 22K Minimal Pendants, Rings & Bracelets',
  },
  {
    key: 'Temple & Traditional',
    shortLabel: 'Traditional',
    subtitle: 'Lakshmi Kasu, Nakshi Artistry & Heritage Silver Payals',
  },
  {
    key: 'Gifting & Pooja',
    shortLabel: 'Gifting',
    subtitle: '24K Coins, Silver Idols, Kamakshi Lamps & Plates',
  },
];

export const COLLECTION_TAGS: {
  key: CollectionTag;
  label: string;
  slug: string;
  subtitle: string;
}[] = [
  {
    key: 'best_seller',
    label: 'Best Sellers',
    slug: 'best-sellers',
    subtitle: 'Most loved heirloom ornaments chosen by Tadipatri families',
  },
  {
    key: 'new_arrival',
    label: 'New Arrivals',
    slug: 'new-arrivals',
    subtitle: 'Freshly crafted 22K gold & 999 silver arrivals just in showroom',
  },
  {
    key: 'trending',
    label: 'Trending Collections',
    slug: 'trending',
    subtitle: 'Signature bridal and contemporary pieces everyone is admiring',
  },
];

export const DEFAULT_CATEGORIES: DynamicCategory[] = [
  { id: 'gold-necklaces', name: 'Necklaces', slug: 'gold-necklaces', metalGroup: 'GOLD', isMainCircle: true, displayOrder: 1, createdAt: '', updatedAt: '' },
  { id: 'gold-chains', name: 'Chains', slug: 'gold-chains', metalGroup: 'GOLD', isMainCircle: true, displayOrder: 2, createdAt: '', updatedAt: '' },
  { id: 'gold-rings', name: 'Rings', slug: 'gold-rings', metalGroup: 'GOLD', isMainCircle: true, displayOrder: 3, createdAt: '', updatedAt: '' },
  { id: 'gold-earrings', name: 'Earrings', slug: 'gold-earrings', metalGroup: 'GOLD', isMainCircle: true, displayOrder: 4, createdAt: '', updatedAt: '' },
  { id: 'gold-bangles', name: 'Bangles & Bracelets', slug: 'gold-bangles', metalGroup: 'GOLD', isMainCircle: true, displayOrder: 5, createdAt: '', updatedAt: '' },
  { id: 'gold-harams', name: 'Harams', slug: 'gold-harams', metalGroup: 'GOLD', isMainCircle: true, displayOrder: 6, createdAt: '', updatedAt: '' },
  { id: 'gold-chokers', name: 'Chokers', slug: 'gold-chokers', metalGroup: 'GOLD', isMainCircle: false, displayOrder: 7, createdAt: '', updatedAt: '' },
  { id: 'gold-mangalsutra', name: 'Mangalsutra', slug: 'gold-mangalsutra', metalGroup: 'GOLD', isMainCircle: false, displayOrder: 8, createdAt: '', updatedAt: '' },
  { id: 'gold-temple', name: 'Temple Jewellery', slug: 'gold-temple', metalGroup: 'GOLD', isMainCircle: false, displayOrder: 9, createdAt: '', updatedAt: '' },
  { id: 'gold-vaddanam', name: 'Vaddanam & Oddiyanam', slug: 'gold-vaddanam', metalGroup: 'GOLD', isMainCircle: false, displayOrder: 10, createdAt: '', updatedAt: '' },
  { id: 'gold-studs', name: 'Studs', slug: 'gold-studs', metalGroup: 'GOLD', isMainCircle: false, displayOrder: 11, createdAt: '', updatedAt: '' },
  { id: 'gold-pendants', name: 'Pendants', slug: 'gold-pendants', metalGroup: 'GOLD', isMainCircle: false, displayOrder: 12, createdAt: '', updatedAt: '' },
  { id: 'gold-nose-pins', name: 'Nose Pins', slug: 'gold-nose-pins', metalGroup: 'GOLD', isMainCircle: false, displayOrder: 13, createdAt: '', updatedAt: '' },
  { id: 'gold-watches', name: 'Watches', slug: 'gold-watches', metalGroup: 'GOLD', isMainCircle: false, displayOrder: 14, createdAt: '', updatedAt: '' },
  { id: 'gold-coins-bars', name: 'Coins & Bars', slug: 'gold-coins-bars', metalGroup: 'GOLD', isMainCircle: false, displayOrder: 15, createdAt: '', updatedAt: '' },
  { id: 'silver-fancy-payal', name: 'Fancy Payal', slug: 'silver-fancy-payal', metalGroup: 'SILVER', isMainCircle: true, displayOrder: 101, createdAt: '', updatedAt: '' },
  { id: 'silver-payal', name: 'Payal', slug: 'silver-payal', metalGroup: 'SILVER', isMainCircle: true, displayOrder: 102, createdAt: '', updatedAt: '' },
  { id: 'silver-toe-rings', name: 'Toe Rings', slug: 'silver-toe-rings', metalGroup: 'SILVER', isMainCircle: true, displayOrder: 103, createdAt: '', updatedAt: '' },
  { id: 'silver-chains', name: 'Chains', slug: 'silver-chains', metalGroup: 'SILVER', isMainCircle: true, displayOrder: 104, createdAt: '', updatedAt: '' },
  { id: 'silver-pooja-sets', name: 'Pooja Sets', slug: 'silver-pooja-sets', metalGroup: 'SILVER', isMainCircle: true, displayOrder: 105, createdAt: '', updatedAt: '' },
  { id: 'silver-deepam', name: 'Deepam', slug: 'silver-deepam', metalGroup: 'SILVER', isMainCircle: true, displayOrder: 106, createdAt: '', updatedAt: '' },
  { id: 'silver-rings', name: 'Rings', slug: 'silver-rings', metalGroup: 'SILVER', isMainCircle: false, displayOrder: 107, createdAt: '', updatedAt: '' },
  { id: 'silver-bracelets', name: 'Bangles & Bracelets', slug: 'silver-bracelets', metalGroup: 'SILVER', isMainCircle: false, displayOrder: 108, createdAt: '', updatedAt: '' },
  { id: 'silver-anklets', name: 'Silver Anklets & Toe Rings', slug: 'silver-anklets', metalGroup: 'SILVER', isMainCircle: false, displayOrder: 109, createdAt: '', updatedAt: '' },
  { id: 'silver-jodve', name: 'Jodve', slug: 'silver-jodve', metalGroup: 'SILVER', isMainCircle: false, displayOrder: 110, createdAt: '', updatedAt: '' },
  { id: 'silver-fancy-foil', name: 'Fancy Foil', slug: 'silver-fancy-foil', metalGroup: 'SILVER', isMainCircle: false, displayOrder: 111, createdAt: '', updatedAt: '' },
  { id: 'silver-idols', name: 'Idols', slug: 'silver-idols', metalGroup: 'SILVER', isMainCircle: false, displayOrder: 112, createdAt: '', updatedAt: '' },
  { id: 'silver-plates', name: 'Plates', slug: 'silver-plates', metalGroup: 'SILVER', isMainCircle: false, displayOrder: 113, createdAt: '', updatedAt: '' },
  { id: 'silver-kumkumbarni', name: 'Kumkumbarni', slug: 'silver-kumkumbarni', metalGroup: 'SILVER', isMainCircle: false, displayOrder: 114, createdAt: '', updatedAt: '' },
  { id: 'silver-articles', name: 'Silver Articles & Idols', slug: 'silver-articles', metalGroup: 'SILVER', isMainCircle: false, displayOrder: 115, createdAt: '', updatedAt: '' },
  { id: 'silver-coins-bars', name: 'Coins & Bars', slug: 'silver-coins-bars', metalGroup: 'SILVER', isMainCircle: false, displayOrder: 116, createdAt: '', updatedAt: '' },
];

export const GOLD_EDIT_CATEGORIES: { label: string; category: JewelryCategory }[] = [
  { label: 'Necklace', category: 'Necklaces' },
  { label: 'Chains', category: 'Chains' },
  { label: 'Rings', category: 'Rings' },
  { label: 'Earrings', category: 'Earrings' },
  { label: 'Bangles', category: 'Bangles & Bracelets' },
  { label: 'Harams', category: 'Harams' },
];

export const SILVER_EDIT_CATEGORIES: { label: string; category: JewelryCategory }[] = [
  { label: 'Fancy Payal', category: 'Fancy Payal' },
  { label: 'Payal', category: 'Payal' },
  { label: 'Toe Rings', category: 'Toe Rings' },
  { label: 'Chains', category: 'Chains' },
  { label: 'Pooja Sets', category: 'Pooja Sets' },
  { label: 'Deepam', category: 'Deepam' },
];

export const JEWELRY_CATEGORIES: JewelryCategory[] = [
  'Necklaces',
  'Chains',
  'Rings',
  'Earrings',
  'Bangles & Bracelets',
  'Harams',
  'Fancy Payal',
  'Payal',
  'Toe Rings',
  'Pooja Sets',
  'Deepam',
  'Chokers',
  'Studs',
  'Pendants',
  'Nose Pins',
  'Mangalsutra',
  'Vaddanam & Oddiyanam',
  'Temple Jewellery',
  'Watches',
  'Silver Anklets & Toe Rings',
  'Jodve',
  'Fancy Foil',
  'Silver Articles & Idols',
  'Idols',
  'Plates',
  'Kumkumbarni',
  'Coins & Bars',
];
