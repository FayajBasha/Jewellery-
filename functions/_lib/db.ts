import type { Env, KVNamespaceLike } from "./cf-types";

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

export interface StoredRate {
  purityKey: "24K" | "22K" | "18K" | "999_SILVER" | "NONE";
  label: string;
  shortLabel: string;
  ratePerGram: number;
  updatedAt: string;
}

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

function getKV(env: Env): KVNamespaceLike {
  if (!env.RAZA_DATA) {
    throw new Error("Cloudflare KV binding RAZA_DATA is missing.");
  }
  return env.RAZA_DATA;
}

function defaultRates(): StoredRate[] {
  const now = new Date().toISOString();
  return [
    { purityKey: "24K", label: "24K Pure Gold (999)", shortLabel: "24K Gold", ratePerGram: 7980, updatedAt: now },
    { purityKey: "22K", label: "22K Hallmarked Gold (916 KDM)", shortLabel: "22K • 916", ratePerGram: 7315, updatedAt: now },
    { purityKey: "18K", label: "18K Gold (750)", shortLabel: "18K Gold", ratePerGram: 5985, updatedAt: now },
    { purityKey: "999_SILVER", label: "999 Pure Silver", shortLabel: "999 Silver", ratePerGram: 96, updatedAt: now },
  ];
}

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
          "From sleek daily-wear bangles to grand bridal kadas in 22K & 18K gold — inspect before visiting in person.",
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

function defaultItems(): StoredItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: 1,
      sku: "RJ-HRM-001",
      name: "Maharani Lakshmi Kasu Haram",
      category: "Harams",
      categoryId: "gold-harams",
      metalPurity: "22K",
      audience: "Women",
      occasion: "Wedding & Bridal",
      collections: ["best_seller", "trending"],
      grossWeight: 54.6,
      stoneWeight: 4.2,
      netWeight: 50.4,
      wastagePercent: 12,
      makingChargesType: "flat",
      makingCharges: 9500,
      stoneCharges: 14500,
      gstApplicable: false,
      discountType: "none",
      discountValue: 0,
      useLiveRate: true,
      customRatePerGram: 0,
      description: "Heirloom 22K antique temple kasu haram featuring handcrafted Lakshmi motifs and Kemp stones.",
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
      sku: "RJ-SLV-008",
      name: "Silver Ghungroo Bridal Payal",
      category: "Fancy Payal",
      categoryId: "silver-fancy-payal",
      metalPurity: "999_SILVER",
      audience: "Women",
      occasion: "Wedding & Bridal",
      collections: ["best_seller"],
      grossWeight: 94,
      stoneWeight: 4,
      netWeight: 90,
      wastagePercent: 5,
      makingChargesType: "flat",
      makingCharges: 2800,
      stoneCharges: 800,
      gstApplicable: false,
      discountType: "none",
      discountValue: 0,
      useLiveRate: true,
      customRatePerGram: 0,
      description: "Traditional bridal ankle payal crafted in pure hallmarked silver with sweet sounding ghungroo drops.",
      availability: "In Stock",
      coverImageUrl: "/images/silver-payal.svg",
      cutoutImageUrl: "/images/cutouts/silver-payal.svg",
      galleryImages: ["/images/silver-payal.svg"],
      featured: true,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function resolveItemCategoryId(item: Partial<StoredItem>, categories: StoredCategory[]): string | undefined {
  if (item.categoryId && categories.some((c) => c.id === item.categoryId)) return item.categoryId;
  const group: "GOLD" | "SILVER" = item.metalPurity === "999_SILVER" ? "SILVER" : "GOLD";
  const catLower = String(item.category || "").trim().toLowerCase();
  const match =
    categories.find((c) => c.metalGroup === group && c.name.trim().toLowerCase() === catLower) ||
    categories.find((c) => c.name.trim().toLowerCase() === catLower);
  return match?.id;
}

export async function readCategories(env: Env): Promise<StoredCategory[]> {
  const kv = getKV(env);
  const data = await kv.get<StoredCategory[]>("categories.json", "json");
  if (data && Array.isArray(data) && data.length > 0) {
    return [...data].sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name));
  }
  const seed = defaultCategories();
  await kv.put("categories.json", JSON.stringify(seed));
  return seed;
}

export async function writeCategories(env: Env, categories: StoredCategory[]): Promise<StoredCategory[]> {
  const sorted = [...categories].sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name));
  await getKV(env).put("categories.json", JSON.stringify(sorted));
  return sorted;
}

export async function readRates(env: Env): Promise<StoredRate[]> {
  const kv = getKV(env);
  const data = await kv.get<StoredRate[]>("rates.json", "json");
  if (data && Array.isArray(data) && data.length > 0) return data;
  const seed = defaultRates();
  await kv.put("rates.json", JSON.stringify(seed));
  return seed;
}

export async function writeRates(env: Env, rates: StoredRate[]): Promise<StoredRate[]> {
  await getKV(env).put("rates.json", JSON.stringify(rates));
  return rates;
}

export async function readItems(env: Env): Promise<StoredItem[]> {
  const kv = getKV(env);
  const [data, cats] = await Promise.all([kv.get<StoredItem[]>("items.json", "json"), readCategories(env)]);
  if (data && Array.isArray(data)) {
    return data.map((item) => ({
      ...item,
      categoryId: resolveItemCategoryId(item, cats),
      audience: item.audience || "Women",
      occasion: item.occasion || "None",
      collections: Array.isArray(item.collections) ? item.collections : [],
      makingChargesType: (item.makingChargesType === "percent" ? "percent" : "flat") as MakingChargesType,
      discountType: (item.discountType || "none") as DiscountType,
      discountValue: Number(item.discountValue) || 0,
      useLiveRate: true,
    }));
  }
  const seed = defaultItems();
  await kv.put("items.json", JSON.stringify(seed));
  return seed;
}

export async function writeItems(env: Env, items: StoredItem[]): Promise<StoredItem[]> {
  await getKV(env).put("items.json", JSON.stringify(items));
  return items;
}

export function normalizeWeightPrecision(val: unknown): WeightPrecision {
  const num = Number(val);
  if (num === 2 || num === 4) return num;
  return 3;
}

export async function readSettings(env: Env): Promise<StoredSettings> {
  const kv = getKV(env);
  const data = await kv.get<StoredSettings>("settings.json", "json");
  const fallback = defaultSettings();
  if (data && data.shopName) {
    return {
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
  }
  await kv.put("settings.json", JSON.stringify(fallback));
  return fallback;
}

export async function writeSettings(env: Env, settings: StoredSettings): Promise<StoredSettings> {
  await getKV(env).put("settings.json", JSON.stringify(settings));
  return settings;
}

export async function readInquiries(env: Env): Promise<StoredInquiry[]> {
  const data = await getKV(env).get<StoredInquiry[]>("inquiries.json", "json");
  return Array.isArray(data) ? data : [];
}

export async function writeInquiries(env: Env, inquiries: StoredInquiry[]): Promise<StoredInquiry[]> {
  await getKV(env).put("inquiries.json", JSON.stringify(inquiries));
  return inquiries;
}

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

export async function readCustomers(env: Env): Promise<StoredCustomer[]> {
  const data = await getKV(env).get<StoredCustomer[]>("customers.json", "json");
  if (!Array.isArray(data)) return [];
  return data.map((c) => ({
    ...c,
    status: normalizeCustomerStatus(c.status),
  }));
}

export async function writeCustomers(env: Env, customers: StoredCustomer[]): Promise<StoredCustomer[]> {
  await getKV(env).put("customers.json", JSON.stringify(customers));
  return customers;
}

export async function setCustomerArchiveStatus(
  env: Env,
  customerIds: string[],
  action: "archive" | "restore"
): Promise<{ updatedCount: number; activeCount: number; archivedCount: number }> {
  const idSet = new Set(customerIds.map((id) => String(id || "").trim()).filter(Boolean));
  const customers = await readCustomers(env);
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
    await writeCustomers(env, next);
  }
  const activeCount = next.filter((c) => normalizeCustomerStatus(c.status) !== "archived").length;
  return {
    updatedCount,
    activeCount,
    archivedCount: next.length - activeCount,
  };
}

export async function findExistingCustomer(
  env: Env,
  input: { email?: string; phone?: string }
): Promise<StoredCustomer | null> {
  const customers = await readCustomers(env);
  const email = normalizeCustomerEmail(input.email);
  const phone = normalizeIndianMobile(input.phone);
  const validEmail = email && isValidCustomerEmail(email) ? email : "";
  const validPhone = phone && isValidIndianMobile(phone) ? phone : "";

  if (validEmail) {
    const match = customers.find((c) => c.email && normalizeCustomerEmail(c.email) === validEmail);
    if (match) return match;
    const legacyFavs = await readUserFavorites(env, `user:${validEmail}`);
    if (legacyFavs.length > 0) {
      const items = await readItems(env);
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

export async function upsertCustomerRecord(
  env: Env,
  input: {
    id?: string;
    name?: string;
    email?: string;
    phone?: string;
    provider: "google" | "profile" | "phone";
  }
): Promise<StoredCustomer> {
  const customers = await readCustomers(env);
  const email = normalizeCustomerEmail(input.email);
  const phone = normalizeIndianMobile(input.phone);
  const validEmail = email && isValidCustomerEmail(email) ? email : "";
  const validPhone = phone && isValidIndianMobile(phone) ? phone : "";
  const now = new Date().toISOString();

  let existingIdx = -1;
  if (input.id) {
    existingIdx = customers.findIndex((c) => c.id === input.id);
  }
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
    await writeCustomers(env, next);
    return updated;
  }

  const derivedId =
    input.id ||
    (validEmail ? `user:${validEmail}` : validPhone ? `phone:${validPhone}` : `user:${Date.now()}`);
  const favs = await readUserFavorites(env, derivedId);
  const items = await readItems(env);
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
  await writeCustomers(env, [created, ...customers]);
  return created;
}

export async function syncCustomerFavoriteCount(
  env: Env,
  userId: string,
  count: number
): Promise<void> {
  if (!userId) return;
  const customers = await readCustomers(env);
  const idx = customers.findIndex((c) => c.id === userId);
  const now = new Date().toISOString();
  if (idx >= 0) {
    if (customers[idx].favoriteCount === count) return;
    const next = [...customers];
    next[idx] = { ...next[idx], favoriteCount: count, lastSeenAt: now };
    await writeCustomers(env, next);
    return;
  }

  // Lazy non-destructive backfill for pre-existing user:<email> / google:<sub > sessions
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
    await writeCustomers(env, [created, ...customers]);
  }
}

export async function readUserFavorites(env: Env, userId: string): Promise<number[]> {
  if (!userId) return [];
  const encoded = btoa(unescape(encodeURIComponent(userId))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const data = await getKV(env).get<number[]>(`favorites:${encoded}`, "json");
  return Array.isArray(data)
    ? filterValidUniqueFavoriteIds(data)
    : [];
}

export async function writeUserFavorites(env: Env, userId: string, favoriteIds: number[]): Promise<number[]> {
  if (!userId) return [];
  const encoded = btoa(unescape(encodeURIComponent(userId))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const clean = filterValidUniqueFavoriteIds(favoriteIds);
  const items = await readItems(env);
  const validSet = new Set(items.map((i) => i.id));
  const activeClean = validSet.size > 0 ? filterValidUniqueFavoriteIds(clean, validSet) : clean;
  await getKV(env).put(`favorites:${encoded}`, JSON.stringify(clean));
  await syncCustomerFavoriteCount(env, userId, activeClean.length);
  return activeClean;
}

const LEGACY_BROKEN_IMAGE_MAP: Record<string, string> = {
  "/images/pearl-choker.svg": "/images/bridal-choker.svg",
  "/images/mens-chain.svg": "/images/mangalsutra.svg",
  "/images/signet-ring.svg": "/images/gold-ring.svg",
  "/images/nakshi-bangles.svg": "/images/gold-bangles.svg",
  "/images/silver-kamakshi.svg": "/images/silver-pooja.svg",
  "/images/gold-drops.svg": "/images/temple-jhumka.svg",
};

function sanitizeVisualMap(
  defaults: Record<string, string>,
  incoming?: Record<string, string>
): Record<string, string> {
  const merged = { ...defaults, ...(incoming || {}) };
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(merged)) {
    out[k] = (v && LEGACY_BROKEN_IMAGE_MAP[v]) || v || defaults[k] || "/images/kasu-haram.svg";
  }
  return out;
}

export async function readVisuals(env: Env): Promise<StoredVisuals> {
  const kv = getKV(env);
  const data = await kv.get<Partial<StoredVisuals>>("visuals.json", "json");
  const fallback = defaultVisuals();
  if (!data || typeof data !== "object") {
    await kv.put("visuals.json", JSON.stringify(fallback));
    return fallback;
  }
  return {
    goldCircles: sanitizeVisualMap(fallback.goldCircles, data.goldCircles),
    silverCircles: sanitizeVisualMap(fallback.silverCircles, data.silverCircles),
    audienceImages: sanitizeVisualMap(fallback.audienceImages, data.audienceImages),
    occasionImages: sanitizeVisualMap(fallback.occasionImages, data.occasionImages),
    heroSlides:
      Array.isArray(data.heroSlides) && data.heroSlides.length > 0
        ? data.heroSlides.map((s) => ({
            ...s,
            image: (s.image && LEGACY_BROKEN_IMAGE_MAP[s.image]) || s.image || "/images/kasu-haram.svg",
          }))
        : fallback.heroSlides,
    updatedAt: data.updatedAt || fallback.updatedAt,
  };
}

export async function writeVisuals(env: Env, visuals: StoredVisuals): Promise<StoredVisuals> {
  await getKV(env).put("visuals.json", JSON.stringify(visuals));
  return visuals;
}
