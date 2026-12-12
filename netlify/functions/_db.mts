import { getStore } from "@netlify/blobs";

const DATA_STORE_NAME = "raza-jewel-data";

export interface StoredRate {
  purityKey: "24K" | "22K" | "18K" | "999_SILVER" | "NONE";
  label: string;
  shortLabel: string;
  ratePerGram: number;
  updatedAt: string;
}

export type AudienceType = "Women" | "Men" | "Kids" | "Unisex";
export type OccasionType =
  | "None"
  | "Wedding & Bridal"
  | "Daily Wear"
  | "Festive & Party"
  | "Office & Minimal"
  | "Temple & Traditional"
  | "Gifting & Pooja";
export type CollectionTag = "best_seller" | "new_arrival" | "trending";
export type MakingChargesType = "flat" | "percent";
export type DiscountType = "none" | "percent" | "flat";

export interface StoredCategory {
  id: string;
  name: string;
  slug: string;
  metalGroup: "GOLD" | "SILVER";
  isMainCircle: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface StoredItem {
  id: number;
  sku: string;
  name: string;
  category: string;
  categoryId?: string;
  metalPurity: "24K" | "22K" | "18K" | "999_SILVER" | "NONE";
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
  availability: "In Stock" | "Made to Order" | "Reserved";
  coverImageUrl: string;
  cutoutImageUrl: string | null;
  galleryImages: string[];
  featured: boolean;
  createdAt: string;
  updatedAt: string;
}

export type WeightPrecision = 2 | 3 | 4;

export interface StoredSettings {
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

export interface StoredCustomer {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  provider: "google" | "profile" | "phone";
  status: "active" | "archived";
  archivedAt?: string;
  favoriteCount: number;
  createdAt: string;
  lastSeenAt: string;
}

export interface StoredInquiry {
  id: number;
  customerName: string;
  phone: string;
  preferredDate: string;
  itemSkus: string[];
  notes: string;
  createdAt: string;
}

function defaultRates(): StoredRate[] {
  const now = new Date().toISOString();
  return [
    { purityKey: "24K", label: "24K Gold (999)", shortLabel: "24K Gold", ratePerGram: 7980, updatedAt: now },
    { purityKey: "22K", label: "22K Gold (916 BIS)", shortLabel: "22K • 916", ratePerGram: 7315, updatedAt: now },
    { purityKey: "18K", label: "18K Gold (750)", shortLabel: "18K Gold", ratePerGram: 5985, updatedAt: now },
    { purityKey: "999_SILVER", label: "999 Pure Silver", shortLabel: "999 Silver", ratePerGram: 96, updatedAt: now },
  ];
}

function defaultSettings(): StoredSettings {
  return {
    shopName: "Raza Jewel",
    tagline: "Heritage Gold, Bridal Temple Craftsmanship & Pure 999 Silver",
    addressLine1: "Main Bazar, Near Clock Tower Circle",
    addressLine2: "Tadipatri Main Bazar",
    cityStatePin: "Tadipatri, Anantapur Dist., Andhra Pradesh - 515411",
    phone: "+91 98765 43210",
    whatsapp: "919876543210",
    openingHours: "Mon - Sun: 10:00 AM - 8:30 PM",
    mapUrl: "https://www.google.com/maps/search/?api=1&query=Tadipatri+Main+Bazar+Andhra+Pradesh+515411",
    websiteUrl: "",
    weightPrecision: 3,
    footerCreditText: "Designed & Developed by Fayaj",
    footerPhone: "+91 98765 43210",
    reminderTemplate: "Come and Visit Our Shop!",
    updatedAt: new Date().toISOString(),
  };
}

function defaultItems(): StoredItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: 1,
      sku: "RJ-HRM-001",
      name: "Maharani Lakshmi Kasu Haram",
      category: "Harams",
      metalPurity: "22K",
      audience: "Women",
      occasion: "Wedding & Bridal",
      collections: ["best_seller", "trending"],
      grossWeight: 54.6,
      stoneWeight: 4.2,
      netWeight: 50.4,
      wastagePercent: 12.0,
      makingChargesType: "flat",
      makingCharges: 4500,
      stoneCharges: 6800,
      gstApplicable: false,
      discountType: "none",
      discountValue: 0,
      useLiveRate: true,
      customRatePerGram: 0,
      description:
        "Handcrafted South Indian bridal Kasu Haram sculpted in BIS 916 22K antique gold with finely embossed Goddess Lakshmi coins and natural Kemp ruby & emerald drops. Designed for grand weddings and auspicious occasions.",
      availability: "In Stock",
      coverImageUrl: "/images/kasu-haram.svg",
      cutoutImageUrl: "/images/cutouts/kasu-haram.svg",
      galleryImages: ["/images/kasu-haram.svg"],
      featured: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 2,
      sku: "RJ-NCK-002",
      name: "Nizam Bridal Choker Necklace",
      category: "Necklaces",
      metalPurity: "22K",
      audience: "Women",
      occasion: "Wedding & Bridal",
      collections: ["new_arrival", "trending"],
      grossWeight: 38.4,
      stoneWeight: 3.1,
      netWeight: 35.3,
      wastagePercent: 11.5,
      makingChargesType: "flat",
      makingCharges: 3200,
      stoneCharges: 4200,
      gstApplicable: false,
      discountType: "none",
      discountValue: 0,
      useLiveRate: true,
      customRatePerGram: 0,
      description:
        "Royal Hyderabadi-inspired 22K gold collar necklace featuring delicate filigree arches, freshwater pearl drops, and vibrant ruby accents.",
      availability: "In Stock",
      coverImageUrl: "/images/bridal-choker.svg",
      cutoutImageUrl: "/images/cutouts/bridal-choker.svg",
      galleryImages: ["/images/bridal-choker.svg"],
      featured: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 3,
      sku: "RJ-EAR-003",
      name: "Mayuri Temple Jhumka Earrings",
      category: "Earrings",
      metalPurity: "22K",
      audience: "Women",
      occasion: "Temple & Traditional",
      collections: ["best_seller"],
      grossWeight: 16.8,
      stoneWeight: 1.3,
      netWeight: 15.5,
      wastagePercent: 10.5,
      makingChargesType: "flat",
      makingCharges: 1800,
      stoneCharges: 1400,
      gstApplicable: false,
      discountType: "none",
      discountValue: 0,
      useLiveRate: true,
      customRatePerGram: 0,
      description:
        "Traditional peacock-motif 22K temple jhumkas finished with golden ghungroo droplets and antique nakshi detailing.",
      availability: "In Stock",
      coverImageUrl: "/images/temple-jhumka.svg",
      cutoutImageUrl: "/images/cutouts/temple-jhumka.svg",
      galleryImages: ["/images/temple-jhumka.svg"],
      featured: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 4,
      sku: "RJ-BNG-004",
      name: "Nakshi Floral Bridal Kadas (Pair)",
      category: "Bangles & Bracelets",
      metalPurity: "22K",
      audience: "Women",
      occasion: "Festive & Party",
      collections: ["best_seller", "new_arrival"],
      grossWeight: 32.0,
      stoneWeight: 0.0,
      netWeight: 32.0,
      wastagePercent: 10.0,
      makingChargesType: "flat",
      makingCharges: 2600,
      stoneCharges: 0,
      gstApplicable: false,
      discountType: "none",
      discountValue: 0,
      useLiveRate: true,
      customRatePerGram: 0,
      description:
        "Pair of solid 22K 916 gold bridal kadas featuring deep-carved lotus and floral motifs with screw-lock clasp for comfortable daily or festive wear.",
      availability: "In Stock",
      coverImageUrl: "/images/gold-bangles.svg",
      cutoutImageUrl: "/images/cutouts/gold-bangles.svg",
      galleryImages: ["/images/gold-bangles.svg"],
      featured: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 5,
      sku: "RJ-RNG-005",
      name: "Solitaire Halo 18K Gold Ring",
      category: "Rings",
      metalPurity: "18K",
      audience: "Women",
      occasion: "Office & Minimal",
      collections: ["trending"],
      grossWeight: 5.4,
      stoneWeight: 0.45,
      netWeight: 4.95,
      wastagePercent: 14.0,
      makingChargesType: "flat",
      makingCharges: 1900,
      stoneCharges: 3500,
      gstApplicable: false,
      discountType: "none",
      discountValue: 0,
      useLiveRate: true,
      customRatePerGram: 0,
      description:
        "Contemporary 18K hallmark gold engagement & occasion ring crowned with precision-cut cubic zirconia halo brilliance.",
      availability: "In Stock",
      coverImageUrl: "/images/gold-ring.svg",
      cutoutImageUrl: "/images/cutouts/gold-ring.svg",
      galleryImages: ["/images/gold-ring.svg"],
      featured: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 6,
      sku: "RJ-MNG-006",
      name: "Sowbhagya Gold Mangalsutra",
      category: "Mangalsutra",
      metalPurity: "22K",
      audience: "Women",
      occasion: "Wedding & Bridal",
      collections: ["best_seller"],
      grossWeight: 21.2,
      stoneWeight: 1.8,
      netWeight: 19.4,
      wastagePercent: 9.5,
      makingChargesType: "flat",
      makingCharges: 1600,
      stoneCharges: 900,
      gstApplicable: false,
      discountType: "none",
      discountValue: 0,
      useLiveRate: true,
      customRatePerGram: 0,
      description:
        "Auspicious double-strand black-bead mangalsutra with handcrafted 22K twin gold vati pendant and traditional filigree border.",
      availability: "In Stock",
      coverImageUrl: "/images/mangalsutra.svg",
      cutoutImageUrl: "/images/cutouts/mangalsutra.svg",
      galleryImages: ["/images/mangalsutra.svg"],
      featured: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 7,
      sku: "RJ-COIN-007",
      name: "24K Lakshmi Gold Coin (8g)",
      category: "Coins & Bars",
      metalPurity: "24K",
      audience: "Unisex",
      occasion: "Gifting & Pooja",
      collections: ["new_arrival"],
      grossWeight: 8.0,
      stoneWeight: 0.0,
      netWeight: 8.0,
      wastagePercent: 3.0,
      makingChargesType: "flat",
      makingCharges: 450,
      stoneCharges: 0,
      gstApplicable: false,
      discountType: "none",
      discountValue: 0,
      useLiveRate: true,
      customRatePerGram: 0,
      description:
        "999.9 purity 24K pure gold investment coin minted with sacred Lakshmi-Ganesh engraving in sealed tamper-proof blister card.",
      availability: "In Stock",
      coverImageUrl: "/images/gold-coin.svg",
      cutoutImageUrl: "/images/cutouts/gold-coin.svg",
      galleryImages: ["/images/gold-coin.svg"],
      featured: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 8,
      sku: "RJ-SLV-008",
      name: "999 Pure Silver Kamakshi Pooja Kalash & Diya Set",
      category: "Silver Articles & Idols",
      metalPurity: "999_SILVER",
      audience: "Unisex",
      occasion: "Gifting & Pooja",
      collections: ["best_seller", "trending"],
      grossWeight: 240.0,
      stoneWeight: 0.0,
      netWeight: 240.0,
      wastagePercent: 8.0,
      makingChargesType: "flat",
      makingCharges: 2200,
      stoneCharges: 0,
      gstApplicable: false,
      discountType: "none",
      discountValue: 0,
      useLiveRate: true,
      customRatePerGram: 0,
      description:
        "Heirloom-grade 999 pure silver pooja ensemble featuring embossed mango-leaf kalash and twin Kamakshi deepam lamps for housewarming and gifting.",
      availability: "In Stock",
      coverImageUrl: "/images/silver-pooja.svg",
      cutoutImageUrl: "/images/cutouts/silver-pooja.svg",
      galleryImages: ["/images/silver-pooja.svg"],
      featured: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 9,
      sku: "RJ-ANK-009",
      name: "Ghungroo Bridal Silver Payal (Pair)",
      category: "Silver Anklets & Toe Rings",
      metalPurity: "999_SILVER",
      audience: "Women",
      occasion: "Wedding & Bridal",
      collections: ["new_arrival"],
      grossWeight: 85.0,
      stoneWeight: 2.0,
      netWeight: 83.0,
      wastagePercent: 10.0,
      makingChargesType: "flat",
      makingCharges: 1100,
      stoneCharges: 250,
      gstApplicable: false,
      discountType: "none",
      discountValue: 0,
      useLiveRate: true,
      customRatePerGram: 0,
      description:
        "Melodious pure silver bridal anklets crafted with traditional woven chain links, subtle meenakari accents, and soft silver bells.",
      availability: "In Stock",
      coverImageUrl: "/images/silver-payal.svg",
      cutoutImageUrl: "/images/cutouts/silver-payal.svg",
      galleryImages: ["/images/silver-payal.svg"],
      featured: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 10,
      sku: "RJ-MEN-010",
      name: "Maharaja 22K Gold Kada & Signet Ring Style",
      category: "Bangles & Bracelets",
      metalPurity: "22K",
      audience: "Men",
      occasion: "Daily Wear",
      collections: ["best_seller", "trending"],
      grossWeight: 28.5,
      stoneWeight: 0.0,
      netWeight: 28.5,
      wastagePercent: 8.5,
      makingChargesType: "flat",
      makingCharges: 2100,
      stoneCharges: 0,
      gstApplicable: false,
      discountType: "none",
      discountValue: 0,
      useLiveRate: true,
      customRatePerGram: 0,
      description:
        "Bold men's BIS 916 22K gold solid kada bracelet with brushed satin finish and bevelled mirror edges for timeless everyday luxury.",
      availability: "In Stock",
      coverImageUrl: "/images/gold-bangles.svg",
      cutoutImageUrl: "/images/cutouts/gold-bangles.svg",
      galleryImages: ["/images/gold-bangles.svg"],
      featured: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 11,
      sku: "RJ-KID-011",
      name: "Little Blessing 999 Silver Ghungroo Baby Payal",
      category: "Silver Anklets & Toe Rings",
      metalPurity: "999_SILVER",
      audience: "Kids",
      occasion: "Gifting & Pooja",
      collections: ["new_arrival"],
      grossWeight: 26.0,
      stoneWeight: 0.5,
      netWeight: 25.5,
      wastagePercent: 9.0,
      makingChargesType: "flat",
      makingCharges: 650,
      stoneCharges: 100,
      gstApplicable: false,
      discountType: "none",
      discountValue: 0,
      useLiveRate: true,
      customRatePerGram: 0,
      description:
        "Gentle, smooth-edged 999 pure silver baby anklets with soft musical ghungroos, crafted specially for infants and kids.",
      availability: "In Stock",
      coverImageUrl: "/images/silver-payal.svg",
      cutoutImageUrl: "/images/cutouts/silver-payal.svg",
      galleryImages: ["/images/silver-payal.svg"],
      featured: false,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function store() {
  return getStore(DATA_STORE_NAME);
}

let ratesCache: StoredRate[] | null = null;
let itemsCache: StoredItem[] | null = null;
let settingsCache: StoredSettings | null = null;
let inquiriesCache: StoredInquiry[] | null = null;
let visualsCache: StoredVisuals | null = null;
let categoriesCache: StoredCategory[] | null = null;

function defaultCategories(): StoredCategory[] {
  const now = new Date().toISOString();
  const defs: Array<[string, string, "GOLD" | "SILVER", boolean, number]> = [
    ["gold-necklaces", "Necklaces", "GOLD", true, 1],
    ["gold-chains", "Chains", "GOLD", true, 2],
    ["gold-rings", "Rings", "GOLD", true, 3],
    ["gold-earrings", "Earrings", "GOLD", true, 4],
    ["gold-bangles", "Bangles & Bracelets", "GOLD", true, 5],
    ["gold-harams", "Harams", "GOLD", true, 6],
    ["gold-chokers", "Chokers", "GOLD", false, 7],
    ["gold-mangalsutra", "Mangalsutra", "GOLD", false, 8],
    ["gold-temple", "Temple Jewellery", "GOLD", false, 9],
    ["gold-vaddanam", "Vaddanam & Oddiyanam", "GOLD", false, 10],
    ["gold-studs", "Studs", "GOLD", false, 11],
    ["gold-pendants", "Pendants", "GOLD", false, 12],
    ["gold-nose-pins", "Nose Pins", "GOLD", false, 13],
    ["gold-watches", "Watches", "GOLD", false, 14],
    ["gold-coins-bars", "Coins & Bars", "GOLD", false, 15],
    ["silver-fancy-payal", "Fancy Payal", "SILVER", true, 101],
    ["silver-payal", "Payal", "SILVER", true, 102],
    ["silver-toe-rings", "Toe Rings", "SILVER", true, 103],
    ["silver-chains", "Chains", "SILVER", true, 104],
    ["silver-pooja-sets", "Pooja Sets", "SILVER", true, 105],
    ["silver-deepam", "Deepam", "SILVER", true, 106],
    ["silver-rings", "Rings", "SILVER", false, 107],
    ["silver-bracelets", "Bangles & Bracelets", "SILVER", false, 108],
    ["silver-anklets", "Silver Anklets & Toe Rings", "SILVER", false, 109],
    ["silver-jodve", "Jodve", "SILVER", false, 110],
    ["silver-fancy-foil", "Fancy Foil", "SILVER", false, 111],
    ["silver-idols", "Idols", "SILVER", false, 112],
    ["silver-plates", "Plates", "SILVER", false, 113],
    ["silver-kumkumbarni", "Kumkumbarni", "SILVER", false, 114],
    ["silver-articles", "Silver Articles & Idols", "SILVER", false, 115],
    ["silver-coins-bars", "Coins & Bars", "SILVER", false, 116],
  ];
  return defs.map(([id, name, metalGroup, isMainCircle, displayOrder]) => ({
    id,
    name,
    slug: id,
    metalGroup,
    isMainCircle,
    displayOrder,
    createdAt: now,
    updatedAt: now,
  }));
}

export async function readCategories(): Promise<StoredCategory[]> {
  if (categoriesCache) return categoriesCache;
  const s = store();
  const data = (await s.get("categories.json", { type: "json" })) as StoredCategory[] | null;
  if (data && Array.isArray(data) && data.length > 0) {
    categoriesCache = [...data].sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name));
    return categoriesCache;
  }
  const seed = defaultCategories();
  await s.setJSON("categories.json", seed);
  categoriesCache = seed;
  return seed;
}

export async function writeCategories(categories: StoredCategory[]): Promise<StoredCategory[]> {
  const sorted = [...categories].sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name));
  categoriesCache = sorted;
  const s = store();
  await s.setJSON("categories.json", sorted);
  return sorted;
}

export function resolveItemCategoryId(item: Partial<StoredItem>, categories: StoredCategory[]): string | undefined {
  if (item.categoryId && categories.some((c) => c.id === item.categoryId)) {
    return item.categoryId;
  }
  const group: "GOLD" | "SILVER" = item.metalPurity === "999_SILVER" ? "SILVER" : "GOLD";
  const catLower = String(item.category || "").trim().toLowerCase();
  const match =
    categories.find((c) => c.metalGroup === group && c.name.trim().toLowerCase() === catLower) ||
    categories.find((c) => c.name.trim().toLowerCase() === catLower);
  return match?.id;
}

export async function readRates(): Promise<StoredRate[]> {
  if (ratesCache) return ratesCache;
  const s = store();
  const data = (await s.get("rates.json", { type: "json" })) as StoredRate[] | null;
  if (data && Array.isArray(data) && data.length > 0) {
    ratesCache = data;
    return data;
  }
  const seed = defaultRates();
  await s.setJSON("rates.json", seed);
  ratesCache = seed;
  return seed;
}

export async function writeRates(rates: StoredRate[]): Promise<StoredRate[]> {
  ratesCache = rates;
  const s = store();
  await s.setJSON("rates.json", rates);
  return rates;
}

function inferAudience(item: Partial<StoredItem>): AudienceType {
  if (item.audience === "Women" || item.audience === "Men" || item.audience === "Kids" || item.audience === "Unisex") {
    return item.audience;
  }
  if (item.category === "Coins & Bars" || item.category === "Silver Articles & Idols") return "Unisex";
  return "Women";
}

function inferCollections(item: Partial<StoredItem>): CollectionTag[] {
  if (Array.isArray(item.collections)) return item.collections;
  return item.featured ? ["best_seller", "trending"] : ["new_arrival"];
}

function inferOccasion(item: Partial<StoredItem>): OccasionType {
  if (item.occasion) return item.occasion;
  return "None";
}

export async function readItems(): Promise<StoredItem[]> {
  if (itemsCache) return itemsCache;
  const s = store();
  const [data, cats] = await Promise.all([
    s.get("items.json", { type: "json" }) as Promise<StoredItem[] | null>,
    readCategories(),
  ]);
  if (data && Array.isArray(data)) {
    const normalized = data.map((item) => ({
      ...item,
      categoryId: resolveItemCategoryId(item, cats),
      audience: inferAudience(item),
      occasion: inferOccasion(item),
      collections: inferCollections(item),
      makingChargesType: (item.makingChargesType === "percent" ? "percent" : "flat") as MakingChargesType,
      discountType: (item.discountType || "none") as DiscountType,
      discountValue: Number(item.discountValue) || 0,
      useLiveRate: true,
    }));
    itemsCache = normalized;
    return normalized;
  }
  const seed = defaultItems().map((item) => ({
    ...item,
    categoryId: resolveItemCategoryId(item, cats),
    occasion: inferOccasion(item),
    makingChargesType: "flat" as MakingChargesType,
    discountType: "none" as DiscountType,
    discountValue: 0,
    useLiveRate: true,
  }));
  await s.setJSON("items.json", seed);
  itemsCache = seed;
  return seed;
}

export async function writeItems(items: StoredItem[]): Promise<StoredItem[]> {
  itemsCache = items;
  const s = store();
  await s.setJSON("items.json", items);
  return items;
}

export function normalizeWeightPrecision(val: unknown): WeightPrecision {
  const num = Number(val);
  if (num === 2 || num === 4) return num;
  return 3;
}

export async function readSettings(): Promise<StoredSettings> {
  if (settingsCache) return settingsCache;
  const s = store();
  const data = (await s.get("settings.json", { type: "json" })) as StoredSettings | null;
  const fallback = defaultSettings();
  if (data && data.shopName) {
    const merged: StoredSettings = {
      ...fallback,
      ...data,
      weightPrecision: normalizeWeightPrecision(data.weightPrecision),
      footerCreditText:
        typeof data.footerCreditText === "string" && data.footerCreditText.trim()
          ? data.footerCreditText
          : fallback.footerCreditText,
      footerPhone:
        typeof data.footerPhone === "string"
          ? data.footerPhone
          : data.phone || fallback.phone,
      reminderTemplate:
        typeof data.reminderTemplate === "string"
          ? data.reminderTemplate
          : fallback.reminderTemplate,
    };
    settingsCache = merged;
    return merged;
  }
  await s.setJSON("settings.json", fallback);
  settingsCache = fallback;
  return fallback;
}

export async function writeSettings(settings: StoredSettings): Promise<StoredSettings> {
  settingsCache = settings;
  const s = store();
  await s.setJSON("settings.json", settings);
  return settings;
}

export async function readInquiries(): Promise<StoredInquiry[]> {
  if (inquiriesCache) return inquiriesCache;
  const s = store();
  const data = (await s.get("inquiries.json", { type: "json" })) as StoredInquiry[] | null;
  const parsed = Array.isArray(data) ? data : [];
  inquiriesCache = parsed;
  return parsed;
}

export async function writeInquiries(inquiries: StoredInquiry[]): Promise<StoredInquiry[]> {
  inquiriesCache = inquiries;
  const s = store();
  await s.setJSON("inquiries.json", inquiries);
  return inquiries;
}

function safeUserKey(userId: string): string {
  return `favorites/${Buffer.from(userId, "utf8").toString("base64url")}.json`;
}

let customersCache: StoredCustomer[] | null = null;

export function normalizeCustomerEmail(value: unknown): string {
  return String(value || "").trim().toLowerCase();
}

export function isValidCustomerEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function normalizeIndianMobile(value: unknown): string {
  const digits = String(value || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

export function isValidIndianMobile(phone10: string): boolean {
  return /^[6-9]\d{9}$/.test(phone10);
}

export function normalizeCustomerStatus(status: unknown): "active" | "archived" {
  return status === "archived" ? "archived" : "active";
}

export function filterValidUniqueFavoriteIds(
  favoriteIds: number[],
  validItemIds?: Set<number>
): number[] {
  const unique = Array.from(
    new Set(favoriteIds.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0))
  );
  if (!validItemIds) return unique;
  return unique.filter((id) => validItemIds.has(id));
}

export async function readCustomers(): Promise<StoredCustomer[]> {
  if (customersCache) return customersCache;
  const s = store();
  const data = (await s.get("customers.json", { type: "json" })) as StoredCustomer[] | null;
  customersCache = Array.isArray(data)
    ? data.map((c) => ({ ...c, status: normalizeCustomerStatus(c.status) }))
    : [];
  return customersCache;
}

export async function writeCustomers(customers: StoredCustomer[]): Promise<StoredCustomer[]> {
  customersCache = customers;
  await store().setJSON("customers.json", customers);
  return customers;
}

export async function setCustomerArchiveStatus(
  customerIds: string[],
  action: "archive" | "restore"
): Promise<{ updatedCount: number; activeCount: number; archivedCount: number }> {
  const idSet = new Set(customerIds.map((id) => String(id || "").trim()).filter(Boolean));
  const customers = await readCustomers();
  if (idSet.size === 0) {
    const activeCount = customers.filter((c) => normalizeCustomerStatus(c.status) !== "archived").length;
    return { updatedCount: 0, activeCount, archivedCount: customers.length - activeCount };
  }
  const now = new Date().toISOString();
  let updatedCount = 0;
  const next = customers.map((c) => {
    if (!idSet.has(c.id)) return c;
    if (action === "archive") {
      if (normalizeCustomerStatus(c.status) === "archived") return c;
      updatedCount += 1;
      return { ...c, status: "archived" as const, archivedAt: now };
    }
    if (normalizeCustomerStatus(c.status) === "active") return c;
    updatedCount += 1;
    const restored: StoredCustomer = { ...c, status: "active" as const };
    delete restored.archivedAt;
    return restored;
  });
  if (updatedCount > 0) {
    await writeCustomers(next);
  }
  const activeCount = next.filter((c) => normalizeCustomerStatus(c.status) !== "archived").length;
  return {
    updatedCount,
    activeCount,
    archivedCount: next.length - activeCount,
  };
}

export async function findExistingCustomer(input: {
  email?: string;
  phone?: string;
}): Promise<StoredCustomer | null> {
  const customers = await readCustomers();
  const email = normalizeCustomerEmail(input.email);
  const phone = normalizeIndianMobile(input.phone);
  const validEmail = email && isValidCustomerEmail(email) ? email : "";
  const validPhone = phone && isValidIndianMobile(phone) ? phone : "";

  if (validEmail) {
    const match = customers.find((c) => c.email && normalizeCustomerEmail(c.email) === validEmail);
    if (match) return match;
    const legacyFavs = await readUserFavorites(`user:${validEmail}`);
    if (legacyFavs.length > 0) {
      const items = await readItems();
      const validSet = new Set(items.map((i) => i.id));
      const activeFavs = filterValidUniqueFavoriteIds(legacyFavs, validSet);
      return {
        id: `user:${validEmail}`,
        name: validEmail.split("@")[0],
        email: validEmail,
        provider: "profile",
        status: "active",
        favoriteCount: activeFavs.length,
        createdAt: new Date().toISOString(),
        lastSeenAt: new Date().toISOString(),
      };
    }
  }

  if (validPhone) {
    const match = customers.find((c) => c.phone && normalizeIndianMobile(c.phone) === validPhone);
    if (match) return match;
  }

  return null;
}

export async function upsertCustomerRecord(input: {
  id?: string;
  name?: string;
  email?: string;
  phone?: string;
  provider: "google" | "profile" | "phone";
}): Promise<StoredCustomer> {
  const customers = await readCustomers();
  const email = normalizeCustomerEmail(input.email);
  const phone = normalizeIndianMobile(input.phone);
  const validEmail = email && isValidCustomerEmail(email) ? email : "";
  const validPhone = phone && isValidIndianMobile(phone) ? phone : "";
  const now = new Date().toISOString();

  let existingIdx = -1;
  if (input.id) existingIdx = customers.findIndex((c) => c.id === input.id);
  if (existingIdx === -1 && validEmail) {
    existingIdx = customers.findIndex((c) => c.email && normalizeCustomerEmail(c.email) === validEmail);
  }
  if (existingIdx === -1 && validPhone) {
    existingIdx = customers.findIndex((c) => c.phone && normalizeIndianMobile(c.phone) === validPhone);
  }

  if (existingIdx >= 0) {
    const cur = customers[existingIdx];
    const nextEmail = cur.email || (validEmail || undefined);
    const nextPhone = cur.phone || (validPhone || undefined);
    const nextName = String(input.name || "").trim() || cur.name;
    const updated: StoredCustomer = {
      ...cur,
      name: nextName,
      ...(nextEmail ? { email: nextEmail } : {}),
      ...(nextPhone ? { phone: nextPhone } : {}),
      lastSeenAt: now,
    };
    const next = [...customers];
    next[existingIdx] = updated;
    await writeCustomers(next);
    return updated;
  }

  const derivedId =
    input.id ||
    (validEmail ? `user:${validEmail}` : validPhone ? `phone:${validPhone}` : `user:${Date.now()}`);
  const favs = await readUserFavorites(derivedId);
  const items = await readItems();
  const validSet = new Set(items.map((i) => i.id));
  const activeFavs = filterValidUniqueFavoriteIds(favs, validSet);
  const created: StoredCustomer = {
    id: derivedId,
    name:
      String(input.name || "").trim() ||
      (validEmail ? validEmail.split("@")[0] : validPhone ? `Customer ${validPhone.slice(-4)}` : "Valued Customer"),
    ...(validEmail ? { email: validEmail } : {}),
    ...(validPhone ? { phone: validPhone } : {}),
    provider: input.provider,
    status: "active",
    favoriteCount: activeFavs.length,
    createdAt: now,
    lastSeenAt: now,
  };
  await writeCustomers([created, ...customers]);
  return created;
}

export async function syncCustomerFavoriteCount(userId: string, count: number): Promise<void> {
  if (!userId) return;
  const customers = await readCustomers();
  const idx = customers.findIndex((c) => c.id === userId);
  const now = new Date().toISOString();
  if (idx >= 0) {
    if (customers[idx].favoriteCount === count) return;
    const next = [...customers];
    next[idx] = { ...next[idx], favoriteCount: count, lastSeenAt: now };
    await writeCustomers(next);
    return;
  }
  const emailFromId = userId.startsWith("user:") ? normalizeCustomerEmail(userId.slice(5)) : "";
  const phoneFromId = userId.startsWith("phone:") ? normalizeIndianMobile(userId.slice(6)) : "";
  if (emailFromId || phoneFromId || userId.startsWith("google:")) {
    const created: StoredCustomer = {
      id: userId,
      name: emailFromId
        ? emailFromId.split("@")[0]
        : phoneFromId
          ? `Customer ${phoneFromId.slice(-4)}`
          : "Google Customer",
      ...(emailFromId ? { email: emailFromId } : {}),
      ...(phoneFromId ? { phone: phoneFromId } : {}),
      provider: userId.startsWith("google:") ? "google" : phoneFromId ? "phone" : "profile",
      status: "active",
      favoriteCount: count,
      createdAt: now,
      lastSeenAt: now,
    };
    await writeCustomers([created, ...customers]);
  }
}

export async function readUserFavorites(userId: string): Promise<number[]> {
  if (!userId) return [];
  const s = store();
  const data = (await s.get(safeUserKey(userId), { type: "json" })) as number[] | null;
  return Array.isArray(data) ? filterValidUniqueFavoriteIds(data) : [];
}

export async function writeUserFavorites(userId: string, favoriteIds: number[]): Promise<number[]> {
  if (!userId) return [];
  const s = store();
  const clean = filterValidUniqueFavoriteIds(favoriteIds);
  const items = await readItems();
  const validSet = new Set(items.map((i) => i.id));
  const activeClean = validSet.size > 0 ? filterValidUniqueFavoriteIds(clean, validSet) : clean;
  await s.setJSON(safeUserKey(userId), clean);
  await syncCustomerFavoriteCount(userId, activeClean.length);
  return activeClean;
}

export interface StoredHeroSlide {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  image: string;
  category: string;
  badge: string;
}

export interface StoredVisuals {
  goldCircles: Record<string, string>;
  silverCircles: Record<string, string>;
  audienceImages: Record<string, string>;
  occasionImages: Record<string, string>;
  heroSlides: StoredHeroSlide[];
  updatedAt: string;
}

function defaultVisuals(): StoredVisuals {
  return {
    goldCircles: {
      Necklace: "/images/bridal-choker.svg",
      Chains: "/images/mangalsutra.svg",
      Rings: "/images/gold-ring.svg",
      Earrings: "/images/temple-jhumka.svg",
      Bangles: "/images/gold-bangles.svg",
      Harams: "/images/kasu-haram.svg",
    },
    silverCircles: {
      "Fancy Payal": "/images/silver-payal.svg",
      Payal: "/images/silver-payal.svg",
      "Toe Rings": "/images/silver-payal.svg",
      Chains: "/images/mangalsutra.svg",
      "Pooja Sets": "/images/silver-pooja.svg",
      Deepam: "/images/silver-pooja.svg",
    },
    audienceImages: {
      Women: "/images/kasu-haram.svg",
      Men: "/images/mangalsutra.svg",
      Kids: "/images/gold-bangles.svg",
    },
    occasionImages: {
      "Wedding & Bridal": "/images/kasu-haram.svg",
      "Daily Wear": "/images/temple-jhumka.svg",
      "Festive & Party": "/images/temple-jhumka.svg",
      "Office & Minimal": "/images/gold-ring.svg",
      "Temple & Traditional": "/images/gold-bangles.svg",
      "Gifting & Pooja": "/images/silver-pooja.svg",
    },
    heroSlides: [
      {
        id: "bridal-haram",
        eyebrow: "Bridal Temple Heritage • 22K BIS 916",
        title: "Royal Lakshmi Kasu Harams",
        subtitle:
          "Sculpted in pure 22K antique gold with Kemp rubies and South Indian artistry. Shortlist online & visit our Tadipatri Main Bazar showroom.",
        image: "/images/kasu-haram.svg",
        category: "Harams",
        badge: "Bridal Signature",
      },
      {
        id: "temple-jhumka",
        eyebrow: "Festive Elegance • Handcrafted Filigree",
        title: "Mayuri Jhumkas & Bridal Chokers",
        subtitle:
          "Delicate peacock nakshi craftsmanship, Nizam chokers, and heirloom bridal sets crafted for grand celebrations.",
        image: "/images/temple-jhumka.svg",
        category: "Earrings",
        badge: "916 Hallmarked",
      },
      {
        id: "gold-bangles",
        eyebrow: "Everyday & Wedding Radiance",
        title: "Nakshi Kadas & Gold Bangles",
        subtitle:
          "From sleek daily-wear bangles to grand bridal kadas in 22K & 18K gold — inspect 360° before visiting in person.",
        image: "/images/gold-bangles.svg",
        category: "Bangles & Bracelets",
        badge: "22K BIS Gold",
      },
      {
        id: "silver-heritage",
        eyebrow: "Pure 999 Silver Collection",
        title: "Sacred Pooja Kalash & Bridal Payals",
        subtitle:
          "Auspicious 999 pure silver Kamakshi lamps, pooja articles, and melodious ghungroo payals crafted for every milestone.",
        image: "/images/silver-pooja.svg",
        category: "Pooja Sets",
        badge: "999 Pure Silver",
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export async function readVisuals(): Promise<StoredVisuals> {
  if (visualsCache) return visualsCache;
  const s = store();
  const data = (await s.get("visuals.json", { type: "json" })) as Partial<StoredVisuals> | null;
  const fallback = defaultVisuals();
  if (!data || typeof data !== "object") {
    await s.setJSON("visuals.json", fallback);
    visualsCache = fallback;
    return fallback;
  }
  const merged = {
    goldCircles: { ...fallback.goldCircles, ...(data.goldCircles || {}) },
    silverCircles: { ...fallback.silverCircles, ...(data.silverCircles || {}) },
    audienceImages: { ...fallback.audienceImages, ...(data.audienceImages || {}) },
    occasionImages: { ...fallback.occasionImages, ...(data.occasionImages || {}) },
    heroSlides:
      Array.isArray(data.heroSlides) && data.heroSlides.length > 0
        ? data.heroSlides
        : fallback.heroSlides,
    updatedAt: data.updatedAt || fallback.updatedAt,
  };
  visualsCache = merged;
  return merged;
}

export async function writeVisuals(visuals: StoredVisuals): Promise<StoredVisuals> {
  visualsCache = visuals;
  const s = store();
  await s.setJSON("visuals.json", visuals);
  return visuals;
}
