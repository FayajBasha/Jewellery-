import {
  checkAuthRateLimit,
  clearFailedAuthAttempts,
  createAdminToken,
  parseAdminToken,
  readCustomAdminCreds,
  recordFailedAuthAttempt,
  saveCustomAdminCreds,
  unauthorizedResponse,
  verifyAdminCredentials,
  verifyAdminToken,
} from "./auth";
import type { CFContext } from "./cf-types";
import {
  filterValidUniqueFavoriteIds,
  findExistingCustomer,
  isValidCustomerEmail,
  isValidIndianMobile,
  normalizeCustomerEmail,
  normalizeCustomerStatus,
  normalizeIndianMobile,
  normalizeWeightPrecision,
  readCategories,
  readCustomers,
  readInquiries,
  readItems,
  readRates,
  readSettings,
  readUserFavorites,
  readVisuals,
  resolveItemCategoryId,
  setCustomerArchiveStatus,
  upsertCustomerRecord,
  writeCategories,
  writeCustomers,
  writeInquiries,
  writeItems,
  writeRates,
  writeSettings,
  writeUserFavorites,
  writeVisuals,
  type StoredCategory,
  type StoredCustomer,
  type StoredInquiry,
  type StoredItem,
  type StoredVisuals,
} from "./db";

const PUBLIC_CACHE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  "CDN-Cache-Control": "no-store",
};

function toSlug(metalGroup: "GOLD" | "SILVER", name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${metalGroup.toLowerCase()}-${base || "category"}`;
}

function escHtml(val: string): string {
  return String(val || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatPurityForShare(purity: string): string {
  switch (purity) {
    case "24K":
      return "24K • 999 Hallmark";
    case "22K":
      return "22K KDM • 916 Hallmark";
    case "18K":
      return "18K KDM • 750 Hallmark";
    case "999_SILVER":
      return "999 Pure Silver";
    case "NONE":
      return "";
    default:
      return purity;
  }
}

export async function handleAdminAuth(ctx: CFContext): Promise<Response> {
  const { request: req, env } = ctx;
  if (req.method === "GET") {
    const [status, custom] = await Promise.all([parseAdminToken(req, env), readCustomAdminCreds(env)]);
    return Response.json({
      authenticated: status.authenticated,
      username: status.username,
      hasCustomCredentials: Boolean(custom),
    });
  }

  if (req.method === "POST") {
    const limit = await checkAuthRateLimit(req, env);
    if (limit.blocked) {
      return Response.json(
        { error: "Too many failed login attempts. Please wait 15 minutes and try again." },
        { status: 429 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const username = typeof body?.username === "string" ? body.username : undefined;
    const passcode = typeof body?.passcode === "string" ? body.passcode : "";
    const result = await verifyAdminCredentials(env, username, passcode);

    if (!result.valid) {
      await recordFailedAuthAttempt(req, env);
      return Response.json({ error: "Invalid Admin ID or Password. Access denied." }, { status: 401 });
    }

    await clearFailedAuthAttempts(req, env);
    const token = await createAdminToken(env, result.resolvedUsername);
    return Response.json({ token, authenticated: true, username: result.resolvedUsername });
  }

  if (req.method === "PUT") {
    const status = await parseAdminToken(req, env);
    if (!status.authenticated) return unauthorizedResponse();

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const currentPassword = String(body?.currentPassword || "");
    const newUsername = String(body?.newUsername || "").trim();
    const newPassword = String(body?.newPassword || "");

    if (newUsername.length < 3) {
      return Response.json({ error: "Admin username must be at least 3 characters." }, { status: 400 });
    }
    if (newPassword.length < 6) {
      return Response.json({ error: "New password must be at least 6 characters." }, { status: 400 });
    }

    const currentCheck = await verifyAdminCredentials(env, status.username || undefined, currentPassword);
    if (!currentCheck.valid) {
      return Response.json({ error: "Current password is incorrect." }, { status: 401 });
    }

    const saved = await saveCustomAdminCreds(env, newUsername, newPassword);
    const nextToken = await createAdminToken(env, saved.username);
    return Response.json({ updated: true, username: saved.username, token: nextToken });
  }

  return new Response("Method not allowed", { status: 405 });
}

export async function handleUserAuth(ctx: CFContext): Promise<Response> {
  const { request: req, env } = ctx;
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const credential = String(body?.credential || "").trim();

  if (credential) {
    try {
      const verifyRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
      );
      if (verifyRes.ok) {
        const info = (await verifyRes.json()) as Record<string, unknown>;
        if (info.sub && info.email) {
          const email = normalizeCustomerEmail(info.email);
          const name = String(info.name || email.split("@")[0]);
          const record = await upsertCustomerRecord(env, {
            id: `google:${info.sub}`,
            name,
            email,
            provider: "google",
          });
          return Response.json({
            user: {
              id: record.id,
              name: record.name,
              email,
              picture: typeof info.picture === "string" ? info.picture : undefined,
              provider: "google",
            },
          });
        }
      }
    } catch {
      // ignore offline
    }

    try {
      const parts = credential.split(".");
      if (parts.length === 3) {
        const padded = parts[1].replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (parts[1].length % 4)) % 4);
        const decoded = JSON.parse(atob(padded));
        if (decoded?.sub && decoded?.email) {
          const email = normalizeCustomerEmail(decoded.email);
          const name = String(decoded.name || email.split("@")[0]);
          const record = await upsertCustomerRecord(env, {
            id: `google:${decoded.sub}`,
            name,
            email,
            provider: "google",
          });
          return Response.json({
            user: {
              id: record.id,
              name: record.name,
              email,
              picture: decoded.picture || undefined,
              provider: "google",
            },
          });
        }
      }
    } catch {
      // invalid token
    }
    return Response.json({ error: "Invalid Google credential." }, { status: 401 });
  }

  const rawEmail = String(body?.email || "").trim();
  const rawPhone = String(body?.phone ?? body?.mobile ?? "").trim();
  const submittedName = String(body?.name || "").trim();

  const email = rawEmail ? normalizeCustomerEmail(rawEmail) : "";
  const phone = rawPhone ? normalizeIndianMobile(rawPhone) : "";

  if (!email && !phone) {
    return Response.json(
      { error: "Please enter either an email address or a 10-digit Indian mobile number." },
      { status: 400 }
    );
  }
  if (email && !isValidCustomerEmail(email)) {
    return Response.json({ error: "Please enter a valid email address." }, { status: 400 });
  }
  if (phone && !isValidIndianMobile(phone)) {
    return Response.json(
      { error: "Please enter a valid 10-digit Indian mobile number (starting with 6-9)." },
      { status: 400 }
    );
  }

  const existing = await findExistingCustomer(env, {
    email: email || undefined,
    phone: phone || undefined,
  });

  // Only ask for Name when this is a brand-new customer who has not registered yet
  if (!existing && !submittedName) {
    return Response.json({
      needsName: true,
      identifierType: phone ? "phone" : "email",
    });
  }

  const provider: "profile" | "phone" = email ? "profile" : "phone";
  const record = await upsertCustomerRecord(env, {
    id: existing?.id,
    name: submittedName || existing?.name || undefined,
    email: email || undefined,
    phone: phone || undefined,
    provider,
  });

  // Security: return only the contact identifier supplied in this request so unverified
  // lookup cannot expose an unentered email or mobile number from another customer record.
  return Response.json({
    user: {
      id: record.id,
      name: submittedName || record.name,
      ...(email ? { email } : {}),
      ...(phone ? { phone } : {}),
      provider: record.provider,
    },
  });
}

export async function handleCategories(ctx: CFContext, idParam?: string): Promise<Response> {
  const { request: req, env } = ctx;
  const categories = await readCategories(env);

  if (req.method === "GET") {
    const groupFilter = new URL(req.url).searchParams.get("metalGroup");
    const list =
      groupFilter === "GOLD" || groupFilter === "SILVER"
        ? categories.filter((c) => c.metalGroup === groupFilter)
        : categories;
    return Response.json(list, { headers: PUBLIC_CACHE_HEADERS });
  }

  if (req.method === "POST") {
    if (!(await verifyAdminToken(req, env))) return unauthorizedResponse();
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const name = String(body?.name || "").trim();
    const metalGroup = body?.metalGroup === "SILVER" ? "SILVER" : body?.metalGroup === "GOLD" ? "GOLD" : null;

    if (!metalGroup) return Response.json({ error: "Select Gold Jewellery or Silver Jewellery." }, { status: 400 });
    if (name.length < 2 || name.length > 60) {
      return Response.json({ error: "Category name must be 2 to 60 characters." }, { status: 400 });
    }
    if (categories.some((c) => c.metalGroup === metalGroup && c.name.trim().toLowerCase() === name.toLowerCase())) {
      return Response.json({ error: `Category "${name}" already exists.` }, { status: 409 });
    }

    const now = new Date().toISOString();
    const baseSlug = toSlug(metalGroup, name);
    let uniqueId = baseSlug;
    let suffix = 2;
    while (categories.some((c) => c.id === uniqueId)) uniqueId = `${baseSlug}-${suffix++}`;
    const maxOrder = categories
      .filter((c) => c.metalGroup === metalGroup)
      .reduce((m, c) => Math.max(m, c.displayOrder), metalGroup === "SILVER" ? 100 : 0);

    const created: StoredCategory = {
      id: uniqueId,
      name,
      slug: uniqueId,
      metalGroup,
      isMainCircle: Boolean(body?.isMainCircle),
      displayOrder: maxOrder + 1,
      createdAt: now,
      updatedAt: now,
    };
    await writeCategories(env, [...categories, created]);
    return Response.json(created, { status: 201 });
  }

  if (req.method === "PUT") {
    if (!(await verifyAdminToken(req, env))) return unauthorizedResponse();
    if (!idParam) return Response.json({ error: "Category ID required." }, { status: 400 });

    const idx = categories.findIndex((c) => c.id === idParam);
    if (idx === -1) return Response.json({ error: "Category not found." }, { status: 404 });

    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const current = categories[idx];
    const nextName = String(body?.name ?? current.name).trim();
    const nextGroup: "GOLD" | "SILVER" =
      body?.metalGroup === "SILVER" ? "SILVER" : body?.metalGroup === "GOLD" ? "GOLD" : current.metalGroup;

    if (nextName.length < 2 || nextName.length > 60) {
      return Response.json({ error: "Category name must be 2 to 60 characters." }, { status: 400 });
    }
    if (
      categories.some(
        (c) => c.id !== idParam && c.metalGroup === nextGroup && c.name.trim().toLowerCase() === nextName.toLowerCase()
      )
    ) {
      return Response.json({ error: `Category "${nextName}" already exists.` }, { status: 409 });
    }

    const now = new Date().toISOString();
    const updated: StoredCategory = {
      ...current,
      name: nextName,
      metalGroup: nextGroup,
      isMainCircle: body?.isMainCircle !== undefined ? Boolean(body.isMainCircle) : current.isMainCircle,
      updatedAt: now,
    };
    await writeCategories(
      env,
      categories.map((c, i) => (i === idx ? updated : c))
    );

    if (nextName !== current.name) {
      const items = await readItems(env);
      let changed = false;
      const synced = items.map((it) => {
        if (resolveItemCategoryId(it, categories) === current.id) {
          changed = true;
          return { ...it, categoryId: current.id, category: nextName, updatedAt: now };
        }
        return it;
      });
      if (changed) await writeItems(env, synced);
    }

    return Response.json(updated);
  }

  if (req.method === "DELETE") {
    if (!(await verifyAdminToken(req, env))) return unauthorizedResponse();
    if (!idParam) return Response.json({ error: "Category ID required." }, { status: 400 });

    const target = categories.find((c) => c.id === idParam);
    if (!target) return Response.json({ error: "Category not found." }, { status: 404 });

    const url = new URL(req.url);
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const reassignTo = String(url.searchParams.get("reassignTo") || body?.reassignTo || "").trim();

    const items = await readItems(env);
    const linked = items.filter((it) => resolveItemCategoryId(it, categories) === target.id);

    if (linked.length > 0) {
      if (!reassignTo || reassignTo === target.id) {
        return Response.json(
          {
            error: `"${target.name}" has ${linked.length} product(s). Select another category to reassign them first.`,
            linkedCount: linked.length,
            categoryName: target.name,
          },
          { status: 409 }
        );
      }
      const dest = categories.find((c) => c.id === reassignTo);
      if (!dest) return Response.json({ error: "Reassignment category not found." }, { status: 400 });

      const now = new Date().toISOString();
      await writeItems(
        env,
        items.map((it) =>
          resolveItemCategoryId(it, categories) === target.id
            ? { ...it, categoryId: dest.id, category: dest.name, updatedAt: now }
            : it
        )
      );
    }

    await writeCategories(
      env,
      categories.filter((c) => c.id !== target.id)
    );
    return Response.json({ deleted: true, id: target.id, reassignedCount: linked.length });
  }

  return new Response("Method not allowed", { status: 405 });
}

export async function handleItems(ctx: CFContext, idParam?: number | null): Promise<Response> {
  const { request: req, env } = ctx;
  const items = await readItems(env);

  if (req.method === "GET") {
    if (idParam && Number.isFinite(idParam)) {
      const found = items.find((i) => i.id === idParam);
      return found
        ? Response.json(found, { headers: PUBLIC_CACHE_HEADERS })
        : Response.json({ error: "Item not found" }, { status: 404 });
    }

    const url = new URL(req.url);
    const category = url.searchParams.get("category") || "";
    const categoryId = url.searchParams.get("categoryId") || "";
    const purity = url.searchParams.get("purity") || "";
    const audience = url.searchParams.get("audience") || "";
    const occasion = url.searchParams.get("occasion") || "";
    const collection = url.searchParams.get("collection") || "";
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();

    let result = [...items].sort((a, b) => Number(b.featured) - Number(a.featured) || b.id - a.id);
    if (categoryId) result = result.filter((i) => i.categoryId === categoryId);
    if (category && category !== "All") result = result.filter((i) => i.category === category);
    if (purity && purity !== "All") result = result.filter((i) => i.metalPurity === purity);
    if (audience && audience !== "All") {
      result = result.filter((i) => i.audience === audience || i.audience === "Unisex");
    }
    if (collection && collection !== "All") {
      result = result.filter((i) => Array.isArray(i.collections) && i.collections.includes(collection as never));
    }
    if (occasion && occasion !== "All") result = result.filter((i) => i.occasion === occasion);
    if (q) {
      result = result.filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q) ||
          i.sku.toLowerCase().includes(q) ||
          i.description.toLowerCase().includes(q) ||
          i.metalPurity.toLowerCase().includes(q) ||
          i.audience.toLowerCase().includes(q)
      );
    }
    return Response.json(result, { headers: PUBLIC_CACHE_HEADERS });
  }

  if (req.method === "POST") {
    if (!(await verifyAdminToken(req, env))) return unauthorizedResponse();
    const body = (await req.json().catch(() => null)) as Record<string, any> | null;
    if (!body || !body.name || !body.category || !body.metalPurity || !body.coverImageUrl) {
      return Response.json({ error: "Name, category, metal purity, and cover image are required." }, { status: 400 });
    }

    const grossWeight = Math.max(0, Number(body.grossWeight) || 0);
    const stoneWeight = Math.max(0, Number(body.stoneWeight) || 0);
    const netWeight = Math.max(0, Math.round((grossWeight - stoneWeight) * 100000) / 100000);
    const nextId = items.reduce((m, i) => Math.max(m, i.id), 0) + 1;
    const now = new Date().toISOString();
    const sku =
      (body.sku && String(body.sku).trim().toUpperCase()) ||
      `RJ-${String(body.category).slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-4)}`;
    const gallery = Array.isArray(body.galleryImages) && body.galleryImages.length > 0 ? body.galleryImages : [body.coverImageUrl];

    const categories = await readCategories(env);
    const matchedCat =
      (body.categoryId && categories.find((c) => c.id === String(body.categoryId))) ||
      categories.find((c) => c.id === resolveItemCategoryId({ category: String(body.category), metalPurity: body.metalPurity }, categories));

    const created: StoredItem = {
      id: nextId,
      sku,
      name: String(body.name).trim(),
      category: matchedCat ? matchedCat.name : String(body.category).trim(),
      categoryId: matchedCat?.id,
      metalPurity: body.metalPurity,
      audience: body.audience || "Women",
      occasion: body.occasion || "None",
      collections: Array.isArray(body.collections) ? body.collections : [],
      grossWeight,
      stoneWeight,
      netWeight,
      wastagePercent: Math.max(0, Number(body.wastagePercent) || 0),
      makingChargesType: body.makingChargesType === "percent" ? "percent" : "flat",
      makingCharges: Math.max(0, Number(body.makingCharges) || 0),
      stoneCharges: Math.max(0, Number(body.stoneCharges) || 0),
      gstApplicable: Boolean(body.gstApplicable),
      discountType: body.discountType === "percent" || body.discountType === "flat" ? body.discountType : "none",
      discountValue: Math.max(0, Number(body.discountValue) || 0),
      useLiveRate: true,
      customRatePerGram: 0,
      description: String(body.description || "").trim(),
      availability: body.availability || "In Stock",
      coverImageUrl: String(body.coverImageUrl),
      cutoutImageUrl: body.cutoutImageUrl ? String(body.cutoutImageUrl) : null,
      galleryImages: gallery,
      featured: Boolean(body.featured),
      createdAt: now,
      updatedAt: now,
    };
    await writeItems(env, [created, ...items]);
    return Response.json(created, { status: 201 });
  }

  if (req.method === "PUT") {
    if (!(await verifyAdminToken(req, env))) return unauthorizedResponse();
    if (!idParam || !Number.isFinite(idParam)) return Response.json({ error: "Item ID required" }, { status: 400 });

    const idx = items.findIndex((i) => i.id === idParam);
    if (idx === -1) return Response.json({ error: "Item not found" }, { status: 404 });

    const body = (await req.json().catch(() => null)) as Record<string, any> | null;
    if (!body || !body.name || !body.category || !body.metalPurity || !body.coverImageUrl) {
      return Response.json({ error: "Missing required fields" }, { status: 400 });
    }

    const grossWeight = Math.max(0, Number(body.grossWeight) || 0);
    const stoneWeight = Math.max(0, Number(body.stoneWeight) || 0);
    const netWeight = Math.max(0, Math.round((grossWeight - stoneWeight) * 100000) / 100000);
    const gallery = Array.isArray(body.galleryImages) && body.galleryImages.length > 0 ? body.galleryImages : [body.coverImageUrl];

    const categories = await readCategories(env);
    const matchedCat =
      (body.categoryId && categories.find((c) => c.id === String(body.categoryId))) ||
      categories.find((c) => c.id === resolveItemCategoryId({ category: String(body.category), metalPurity: body.metalPurity }, categories));

    const updated: StoredItem = {
      ...items[idx],
      sku: String(body.sku || items[idx].sku).trim().toUpperCase(),
      name: String(body.name).trim(),
      category: matchedCat ? matchedCat.name : String(body.category).trim(),
      categoryId: matchedCat?.id ?? items[idx].categoryId,
      metalPurity: body.metalPurity,
      audience: body.audience || items[idx].audience || "Women",
      occasion: body.occasion || items[idx].occasion || "None",
      collections: Array.isArray(body.collections) ? body.collections : items[idx].collections || [],
      grossWeight,
      stoneWeight,
      netWeight,
      wastagePercent: Math.max(0, Number(body.wastagePercent) || 0),
      makingChargesType: body.makingChargesType === "percent" ? "percent" : "flat",
      makingCharges: Math.max(0, Number(body.makingCharges) || 0),
      stoneCharges: Math.max(0, Number(body.stoneCharges) || 0),
      gstApplicable: Boolean(body.gstApplicable),
      discountType: body.discountType === "percent" || body.discountType === "flat" ? body.discountType : "none",
      discountValue: Math.max(0, Number(body.discountValue) || 0),
      useLiveRate: true,
      customRatePerGram: 0,
      description: String(body.description || "").trim(),
      availability: body.availability || items[idx].availability,
      coverImageUrl: String(body.coverImageUrl),
      cutoutImageUrl: body.cutoutImageUrl ? String(body.cutoutImageUrl) : null,
      galleryImages: gallery,
      featured: body.featured !== undefined ? Boolean(body.featured) : items[idx].featured,
      updatedAt: new Date().toISOString(),
    };

    const nextItems = [...items];
    nextItems[idx] = updated;
    await writeItems(env, nextItems);
    return Response.json(updated);
  }

  if (req.method === "DELETE") {
    if (!(await verifyAdminToken(req, env))) return unauthorizedResponse();
    if (!idParam || !Number.isFinite(idParam)) return Response.json({ error: "Item ID required" }, { status: 400 });
    const next = items.filter((i) => i.id !== idParam);
    if (next.length === items.length) return Response.json({ error: "Item not found" }, { status: 404 });
    await writeItems(env, next);
    return Response.json({ deleted: true, id: idParam });
  }

  return new Response("Method not allowed", { status: 405 });
}

export async function handleRates(ctx: CFContext): Promise<Response> {
  const { request: req, env } = ctx;
  if (req.method === "GET") {
    return Response.json(await readRates(env), { headers: PUBLIC_CACHE_HEADERS });
  }
  if (req.method === "PUT") {
    if (!(await verifyAdminToken(req, env))) return unauthorizedResponse();
    const body = (await req.json().catch(() => null)) as { rates?: Array<{ purityKey: string; ratePerGram: number }> } | null;
    const updates = Array.isArray(body?.rates) ? body.rates : [];
    if (updates.length === 0) return Response.json({ error: "No rates provided." }, { status: 400 });

    const current = await readRates(env);
    const now = new Date().toISOString();
    for (const upd of updates) {
      const purityKey = String(upd.purityKey || "");
      const ratePerGram = Number(upd.ratePerGram);
      if (!["24K", "22K", "18K", "999_SILVER"].includes(purityKey)) continue;
      if (!Number.isFinite(ratePerGram) || ratePerGram <= 0) {
        return Response.json({ error: `Invalid rate for ${purityKey}` }, { status: 400 });
      }
      const target = current.find((r) => r.purityKey === purityKey);
      if (target) {
        target.ratePerGram = ratePerGram;
        target.updatedAt = now;
      }
    }
    await writeRates(env, current);
    return Response.json(current);
  }
  return new Response("Method not allowed", { status: 405 });
}

export async function handleSettings(ctx: CFContext): Promise<Response> {
  const { request: req, env } = ctx;
  if (req.method === "GET") return Response.json(await readSettings(env), { headers: PUBLIC_CACHE_HEADERS });
  if (req.method === "PUT") {
    if (!(await verifyAdminToken(req, env))) return unauthorizedResponse();
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return Response.json({ error: "Invalid request" }, { status: 400 });
    const current = await readSettings(env);
    const updated = {
      shopName: String(body.shopName || current.shopName),
      tagline: String(body.tagline ?? current.tagline),
      addressLine1: String(body.addressLine1 ?? current.addressLine1),
      addressLine2: String(body.addressLine2 ?? current.addressLine2),
      cityStatePin: String(body.cityStatePin ?? current.cityStatePin),
      phone: String(body.phone ?? current.phone),
      whatsapp: String(body.whatsapp ?? current.whatsapp),
      openingHours: String(body.openingHours ?? current.openingHours),
      mapUrl: String(body.mapUrl ?? current.mapUrl),
      websiteUrl: String(body.websiteUrl ?? current.websiteUrl ?? ""),
      weightPrecision:
        body.weightPrecision !== undefined
          ? normalizeWeightPrecision(body.weightPrecision)
          : normalizeWeightPrecision(current.weightPrecision),
      footerCreditText:
        body.footerCreditText !== undefined
          ? String(body.footerCreditText).trim() || "Designed & Developed by Fayaj"
          : current.footerCreditText || "Designed & Developed by Fayaj",
      footerPhone:
        body.footerPhone !== undefined
          ? String(body.footerPhone).trim()
          : current.footerPhone ?? current.phone,
      reminderTemplate:
        body.reminderTemplate !== undefined
          ? String(body.reminderTemplate).trim()
          : current.reminderTemplate ?? "Come and Visit Our Shop!",
      updatedAt: new Date().toISOString(),
    };
    await writeSettings(env, updated);
    return Response.json(updated);
  }
  return new Response("Method not allowed", { status: 405 });
}

export async function handleVisuals(ctx: CFContext): Promise<Response> {
  const { request: req, env } = ctx;
  if (req.method === "GET") return Response.json(await readVisuals(env), { headers: PUBLIC_CACHE_HEADERS });
  if (req.method === "PUT") {
    if (!(await verifyAdminToken(req, env))) return unauthorizedResponse();
    const body = (await req.json().catch(() => null)) as Partial<StoredVisuals> | null;
    if (!body || typeof body !== "object") return Response.json({ error: "Invalid request" }, { status: 400 });
    const current = await readVisuals(env);
    const updated: StoredVisuals = {
      goldCircles: body.goldCircles ? { ...current.goldCircles, ...body.goldCircles } : current.goldCircles,
      silverCircles: body.silverCircles ? { ...current.silverCircles, ...body.silverCircles } : current.silverCircles,
      audienceImages: body.audienceImages ? { ...current.audienceImages, ...body.audienceImages } : current.audienceImages,
      occasionImages: body.occasionImages ? { ...current.occasionImages, ...body.occasionImages } : current.occasionImages,
      heroSlides: Array.isArray(body.heroSlides) && body.heroSlides.length > 0 ? body.heroSlides : current.heroSlides,
      updatedAt: new Date().toISOString(),
    };
    await writeVisuals(env, updated);
    return Response.json(updated);
  }
  return new Response("Method not allowed", { status: 405 });
}

export async function handleInquiries(ctx: CFContext, idParam?: number | null): Promise<Response> {
  const { request: req, env } = ctx;
  if (req.method === "GET") {
    if (!(await verifyAdminToken(req, env))) return unauthorizedResponse();
    return Response.json(await readInquiries(env));
  }
  if (req.method === "POST") {
    const body = (await req.json().catch(() => null)) as Record<string, any> | null;
    if (!body?.customerName || !body?.phone) {
      return Response.json({ error: "Name and phone number are required." }, { status: 400 });
    }
    const list = await readInquiries(env);
    const nextId = list.reduce((m, i) => Math.max(m, i.id), 0) + 1;
    const created: StoredInquiry = {
      id: nextId,
      customerName: String(body.customerName).trim(),
      phone: String(body.phone).trim(),
      preferredDate: String(body.preferredDate || "").trim(),
      itemSkus: Array.isArray(body.itemSkus) ? body.itemSkus : [],
      notes: String(body.notes || "").trim(),
      createdAt: new Date().toISOString(),
    };
    await writeInquiries(env, [created, ...list].slice(0, 200));
    return Response.json(created, { status: 201 });
  }
  if (req.method === "DELETE") {
    if (!(await verifyAdminToken(req, env))) return unauthorizedResponse();
    if (!idParam || !Number.isFinite(idParam)) return Response.json({ error: "Visit ID is required." }, { status: 400 });
    const list = await readInquiries(env);
    const next = list.filter((inq) => inq.id !== idParam);
    if (next.length === list.length) return Response.json({ error: "Visit inquiry not found." }, { status: 404 });
    await writeInquiries(env, next);
    return Response.json({ deleted: true, id: idParam });
  }
  return new Response("Method not allowed", { status: 405 });
}

export async function handleFavorites(ctx: CFContext): Promise<Response> {
  const { request: req, env } = ctx;
  if (req.method === "GET") {
    const userId = new URL(req.url).searchParams.get("userId") || "";
    const [rawFavs, items] = await Promise.all([readUserFavorites(env, userId), readItems(env)]);
    const validSet = new Set(items.map((i) => i.id));
    const activeFavs = validSet.size > 0 ? filterValidUniqueFavoriteIds(rawFavs, validSet) : rawFavs;
    return Response.json({ favoriteIds: activeFavs });
  }
  if (req.method === "PUT") {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const userId = String(body?.userId || "").trim();
    const favoriteIds = Array.isArray(body?.favoriteIds) ? (body?.favoriteIds as number[]) : [];
    if (!userId) return Response.json({ error: "userId required" }, { status: 400 });
    const saved = await writeUserFavorites(env, userId, favoriteIds);
    return Response.json({ favoriteIds: saved });
  }
  return new Response("Method not allowed", { status: 405 });
}

const ALLOWED_IMAGE_MIME = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp", "image/avif"]);
const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;

export async function handleUploadImage(ctx: CFContext): Promise<Response> {
  const { request: req, env } = ctx;
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!(await verifyAdminToken(req, env))) return unauthorizedResponse();

  let contentType = "";
  let bytes: Uint8Array;
  const reqType = (req.headers.get("content-type") || "").toLowerCase();
  const baseMime = reqType.split(";")[0].trim();

  if (baseMime.startsWith("image/")) {
    contentType = baseMime === "image/jpg" ? "image/jpeg" : baseMime;
    if (!ALLOWED_IMAGE_MIME.has(contentType)) {
      return Response.json({ error: "Unsupported image format. Use JPEG, PNG, WebP, or AVIF." }, { status: 400 });
    }
    const rawBuf = await req.arrayBuffer();
    if (rawBuf.byteLength <= 0 || rawBuf.byteLength > MAX_UPLOAD_BYTES) {
      return Response.json({ error: "Image file must be between 1 byte and 12 MB." }, { status: 400 });
    }
    bytes = new Uint8Array(rawBuf);
  } else if (reqType.includes("multipart/form-data")) {
    const formData = await req.formData().catch(() => null);
    const fileEntry = formData?.get("file");
    if (!fileEntry || typeof fileEntry === "string") {
      return Response.json({ error: "Image file is required." }, { status: 400 });
    }
    const rawMime = String(fileEntry.type || "").toLowerCase();
    contentType = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
    if (!ALLOWED_IMAGE_MIME.has(rawMime)) {
      return Response.json({ error: "Unsupported image format. Use JPEG, PNG, WebP, or AVIF." }, { status: 400 });
    }
    if (fileEntry.size <= 0 || fileEntry.size > MAX_UPLOAD_BYTES) {
      return Response.json({ error: "Image file must be between 1 byte and 12 MB." }, { status: 400 });
    }
    bytes = new Uint8Array(await fileEntry.arrayBuffer());
  } else {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const dataUrl = String(body?.dataUrl || "");
    const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) return Response.json({ error: "Invalid image data URL." }, { status: 400 });

    contentType = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
    if (!ALLOWED_IMAGE_MIME.has(contentType)) {
      return Response.json({ error: "Unsupported image format. Use JPEG, PNG, WebP, or AVIF." }, { status: 400 });
    }
    const binary = atob(match[2]);
    if (binary.length > MAX_UPLOAD_BYTES) {
      return Response.json({ error: "Image file must be under 12 MB." }, { status: 400 });
    }
    bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  }

  const ext = contentType.includes("png")
    ? "png"
    : contentType.includes("webp")
      ? "webp"
      : contentType.includes("avif")
        ? "avif"
        : "jpg";
  const randBytes = new Uint8Array(5);
  crypto.getRandomValues(randBytes);
  const hex = Array.from(randBytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const key = `jewel-${Date.now()}-${hex}.${ext}`;

  if (env.RAZA_IMAGES) {
    await env.RAZA_IMAGES.put(key, bytes, {
      httpMetadata: { contentType, cacheControl: "public, max-age=31536000, immutable" },
    });
  } else if (env.RAZA_DATA) {
    await env.RAZA_DATA.put(`img:${key}`, bytes, { metadata: { contentType } });
  } else {
    return Response.json({ error: "Neither RAZA_IMAGES R2 nor RAZA_DATA KV binding is configured." }, { status: 500 });
  }

  return Response.json({ url: `/api/images/${key}`, key }, { status: 201 });
}

export async function handleServeImage(ctx: CFContext<{ key: string }>): Promise<Response> {
  const { request: req, env, params } = ctx;
  const key = params.key;
  if (!key) return new Response("Not found", { status: 404 });

  const etag = `"${key}"`;
  if (req.headers.get("if-none-match") === etag) {
    return new Response(null, {
      status: 304,
      headers: { ETag: etag, "Cache-Control": "public, max-age=31536000, immutable" },
    });
  }

  if (env.RAZA_IMAGES) {
    const obj = await env.RAZA_IMAGES.get(key);
    if (obj) {
      return new Response(obj.body || (await obj.arrayBuffer()), {
        headers: {
          "Content-Type": obj.httpMetadata?.contentType || "image/webp",
          ETag: etag,
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      });
    }
  }

  if (env.RAZA_DATA) {
    const kvObj = await env.RAZA_DATA.getWithMetadata<{ contentType?: string }>(`img:${key}`, "arrayBuffer");
    if (kvObj.value) {
      return new Response(kvObj.value, {
        headers: {
          "Content-Type": kvObj.metadata?.contentType || "image/webp",
          ETag: etag,
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      });
    }
  }

  return new Response("Image not found", { status: 404 });
}

export async function handleShareItem(ctx: CFContext<{ id: string }>): Promise<Response> {
  const { request: req, env, params } = ctx;
  const id = Number(params.id);
  const url = new URL(req.url);
  const configuredPublic = String(env.PUBLIC_SITE_URL || "").trim().replace(/\/+$/, "");
  const isLocalReq = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  const settings = await readSettings(env);
  const settingsUrl = String(settings.websiteUrl || "").trim().replace(/\/+$/, "");
  const origin = configuredPublic || (!isLocalReq ? `${url.protocol}//${url.host}` : settingsUrl || `${url.protocol}//${url.host}`);

  if (!Number.isFinite(id) || id <= 0) return Response.redirect(`${origin}/`, 302);

  const items = await readItems(env);
  const item = items.find((i) => i.id === id);
  if (!item) return Response.redirect(`${origin}/`, 302);

  const targetUrl = `${origin}/?item=${item.id}`;
  const ua = req.headers.get("user-agent") || "";
  const isCrawler = /whatsapp|facebookexternalhit|facebot|twitterbot|telegrambot|slackbot|linkedinbot|pinterest|discordbot|applebot|crawler|preview/i.test(ua);

  if (!isCrawler && url.searchParams.get("preview") !== "1") {
    return Response.redirect(targetUrl, 302);
  }

  const rawImage = item.coverImageUrl || item.galleryImages?.[0] || "/images/kasu-haram.svg";
  const isDataUri = /^data:image\//i.test(rawImage);
  const imageUrl = isDataUri
    ? `${origin}/api/item-image/${item.id}`
    : rawImage.startsWith("http")
      ? rawImage
      : `${origin}${rawImage.startsWith("/") ? "" : "/"}${rawImage}`;
  const dataMimeMatch = isDataUri ? rawImage.match(/^data:(image\/[a-zA-Z0-9+.-]+);/i) : null;
  const inferredMime = dataMimeMatch
    ? dataMimeMatch[1].toLowerCase()
    : /\.png(\?|$)/i.test(imageUrl)
      ? "image/png"
      : /\.webp(\?|$)/i.test(imageUrl)
        ? "image/webp"
        : /\.avif(\?|$)/i.test(imageUrl)
          ? "image/avif"
          : /\.svg(\?|$)/i.test(imageUrl)
            ? "image/svg+xml"
            : "image/jpeg";
  const precision = normalizeWeightPrecision(settings.weightPrecision);
  const purityLabel = formatPurityForShare(item.metalPurity);
  const title = `${item.name} (${item.sku}) • ${settings.shopName}`;
  const description = `${purityLabel ? `${purityLabel} | ` : ""}Net Wt: ${item.netWeight.toFixed(
    precision
  )}g | Gross Wt: ${item.grossWeight.toFixed(precision)}g | Stone Wt: ${(item.stoneWeight || 0).toFixed(
    precision
  )}g • ${item.category} — Inspect at ${settings.shopName}, Tadipatri Main Bazar.`;

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escHtml(title)}</title>
  <link rel="icon" type="image/svg+xml" href="${escHtml(`${origin}/favicon.svg`)}" />
  <meta name="description" content="${escHtml(description)}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="${escHtml(settings.shopName)}" />
  <meta property="og:title" content="${escHtml(title)}" />
  <meta property="og:description" content="${escHtml(description)}" />
  <meta property="og:image" content="${escHtml(imageUrl)}" />
  <meta property="og:image:secure_url" content="${escHtml(imageUrl)}" />
  <meta property="og:image:type" content="${escHtml(inferredMime)}" />
  <meta property="og:image:width" content="760" />
  <meta property="og:image:height" content="760" />
  <meta property="og:image:alt" content="${escHtml(item.name)}" />
  <meta property="og:url" content="${escHtml(`${origin}/share/${item.id}`)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escHtml(title)}" />
  <meta name="twitter:description" content="${escHtml(description)}" />
  <meta name="twitter:image" content="${escHtml(imageUrl)}" />
</head>
<body style="font-family:sans-serif;background:#EAD5B8;color:#521621;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center;">
  <div style="max-width:440px;background:#F5E8D5;border:1px solid #C89B42;border-radius:20px;padding:20px;box-shadow:0 12px 32px rgba(82,22,33,0.12);">
    <img src="${escHtml(imageUrl)}" alt="${escHtml(item.name)}" style="width:100%;max-width:320px;aspect-ratio:1/1;object-fit:cover;border-radius:14px;border:1px solid #C89B42;margin:0 auto 14px;display:block;" />
    <h1 style="margin:0 0 8px;font-size:22px;">${escHtml(item.name)}</h1>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.5;">${escHtml(description)}</p>
    <a href="${escHtml(targetUrl)}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#8E1F32;color:#F2E2C9;text-decoration:none;font-weight:700;">View Ornament Details →</a>
  </div>
</body>
</html>`;

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      Vary: "User-Agent",
      "Cache-Control": "public, max-age=120",
    },
  });
}

export async function handleItemCoverImage(ctx: CFContext<{ id: string }>): Promise<Response> {
  const { request: req, env, params } = ctx;
  const id = Number(params.id);
  const url = new URL(req.url);
  if (!Number.isFinite(id) || id <= 0) return new Response("Not found", { status: 404 });

  const items = await readItems(env);
  const item = items.find((i) => i.id === id);
  if (!item) return new Response("Not found", { status: 404 });

  const rawImage = item.coverImageUrl || item.galleryImages?.[0] || "/images/kasu-haram.svg";
  if (/^data:image\//i.test(rawImage)) {
    const match = rawImage.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/i);
    if (!match) return new Response("Invalid image data", { status: 400 });
    const contentType = match[1];
    const binary = atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Response(bytes, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400",
      },
    });
  }

  const target = rawImage.startsWith("http")
    ? rawImage
    : `${url.protocol}//${url.host}${rawImage.startsWith("/") ? "" : "/"}${rawImage}`;
  return Response.redirect(target, 302);
}


export async function handleCustomers(ctx: CFContext): Promise<Response> {
  const { request: req, env } = ctx;
  if (!(await verifyAdminToken(req, env))) return unauthorizedResponse();

  if (req.method === "PATCH") {
    const body = (await req.json().catch(() => null)) as {
      action?: unknown;
      customerIds?: unknown;
    } | null;
    const action = body?.action === "restore" ? "restore" : body?.action === "archive" ? "archive" : null;
    const customerIds = Array.isArray(body?.customerIds)
      ? body!.customerIds.map((id) => String(id || "").trim()).filter(Boolean)
      : [];
    if (!action || customerIds.length === 0) {
      return Response.json({ error: "Valid action and customerIds are required." }, { status: 400 });
    }
    const result = await setCustomerArchiveStatus(env, customerIds, action);
    return Response.json(result);
  }

  if (req.method !== "GET") return new Response("Method not allowed", { status: 405 });

  const url = new URL(req.url);
  const favoriteForIdsParam = (url.searchParams.get("favoriteForIds") || "").trim();
  if (favoriteForIdsParam) {
    const ids = Array.from(
      new Set(favoriteForIdsParam.split(",").map((s) => s.trim()).filter(Boolean))
    ).slice(0, 100);
    const items = await readItems(env);
    const validSet = new Set(items.map((i) => i.id));
    const map: Record<string, number[]> = {};
    await Promise.all(
      ids.map(async (id) => {
        const rawFavs = await readUserFavorites(env, id);
        map[id] = validSet.size > 0 ? filterValidUniqueFavoriteIds(rawFavs, validSet) : rawFavs;
      })
    );
    return Response.json({ favoritesByCustomer: map }, { headers: PUBLIC_CACHE_HEADERS });
  }

  const q = (url.searchParams.get("q") || "").trim().toLowerCase();
  const viewParam = url.searchParams.get("view");
  const view: "active" | "archived" | "all" =
    viewParam === "archived" ? "archived" : viewParam === "all" ? "all" : "active";
  const page = Math.max(1, Number(url.searchParams.get("page") || 1) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("pageSize") || 20) || 20));
  const includeFavorites = url.searchParams.get("includeFavorites") === "1";
  const eligibleOnly = url.searchParams.get("eligibleOnly") === "1";

  const [allCustomers, items] = await Promise.all([readCustomers(env), readItems(env)]);
  const validItemIds = new Set(items.map((i) => i.id));

  const activeCount = allCustomers.filter((c) => normalizeCustomerStatus(c.status) !== "archived").length;
  const archivedCount = allCustomers.length - activeCount;

  const effectiveView = eligibleOnly ? "active" : view;
  let filtered =
    effectiveView === "all"
      ? allCustomers
      : allCustomers.filter((c) => normalizeCustomerStatus(c.status) === effectiveView);

  const normalizedQDigits = q.replace(/\D/g, "");
  if (q) {
    filtered = filtered.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.email && c.email.toLowerCase().includes(q)) ||
        (c.phone && normalizedQDigits && c.phone.includes(normalizedQDigits))
    );
  }

  if (eligibleOnly) {
    filtered = filtered.filter((c) => Boolean(c.phone && isValidIndianMobile(normalizeIndianMobile(c.phone))));
  }

  const sorted = [...filtered].sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt));
  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const slice = eligibleOnly && url.searchParams.get("all") === "1"
    ? sorted
    : sorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  const repairedCounts = new Map<string, number>();
  const enriched = await Promise.all(
    slice.map(async (c: StoredCustomer) => {
      const rawFavs = await readUserFavorites(env, c.id);
      const activeIds =
        validItemIds.size > 0 ? filterValidUniqueFavoriteIds(rawFavs, validItemIds) : rawFavs;
      if (c.favoriteCount !== activeIds.length) {
        repairedCounts.set(c.id, activeIds.length);
      }
      return {
        ...c,
        status: normalizeCustomerStatus(c.status),
        favoriteCount: activeIds.length,
        favoriteIds: includeFavorites ? activeIds : undefined,
      };
    })
  );

  // Lazily sync drifted stored counts back to customers.json without deleting favourite data
  if (repairedCounts.size > 0) {
    const healed = allCustomers.map((c) =>
      repairedCounts.has(c.id) ? { ...c, favoriteCount: repairedCounts.get(c.id)! } : c
    );
    await writeCustomers(env, healed).catch(() => undefined);
  }

  return Response.json(
    {
      customers: enriched,
      total,
      activeCount,
      archivedCount,
      page: safePage,
      pageSize,
      totalPages,
    },
    { headers: PUBLIC_CACHE_HEADERS }
  );
}

export async function handleReminders(ctx: CFContext): Promise<Response> {
  const { request: req, env } = ctx;
  if (!(await verifyAdminToken(req, env))) return unauthorizedResponse();

  const hasWhatsAppCloud = Boolean(env.WHATSAPP_CLOUD_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID);
  const hasTwilio = Boolean(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM_NUMBER);

  if (req.method === "GET") {
    const url = new URL(req.url);
    const checkMessageId = (url.searchParams.get("messageId") || "").trim();
    const providerParam = (url.searchParams.get("provider") || "").trim();
    if (checkMessageId && providerParam === "twilio" && hasTwilio) {
      try {
        const auth = btoa(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`);
        const msgRes = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(env.TWILIO_ACCOUNT_SID!)}/Messages/${encodeURIComponent(checkMessageId)}.json`,
          { headers: { Authorization: `Basic ${auth}` } }
        );
        const msgData = (await msgRes.json().catch(() => ({}))) as Record<string, any>;
        if (msgRes.ok) {
          return Response.json({
            ok: msgData.status !== "failed" && msgData.status !== "undelivered",
            status: msgData.status || "unknown",
            provider: "twilio",
            messageId: checkMessageId,
            error: msgData.error_message || undefined,
          });
        }
      } catch {
        // fall through cleanly
      }
    }
    return Response.json(
      {
        providers: {
          whatsappCloudConfigured: hasWhatsAppCloud,
          twilioConfigured: hasTwilio,
        },
      },
      { headers: PUBLIC_CACHE_HEADERS }
    );
  }

  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const phone10 = normalizeIndianMobile(body?.toPhone);
  const message = String(body?.message || "").trim();
  const channel = body?.channel === "sms" ? "sms" : "whatsapp";

  if (!isValidIndianMobile(phone10)) {
    return Response.json(
      { ok: false, status: "failed", error: "Customer does not have a valid 10-digit Indian mobile number." },
      { status: 400 }
    );
  }
  if (!message) {
    return Response.json(
      { ok: false, status: "failed", error: "Reminder message cannot be empty." },
      { status: 400 }
    );
  }

  const e164 = `+91${phone10}`;

  if (channel === "whatsapp" && hasWhatsAppCloud) {
    try {
      const res = await fetch(
        `https://graph.facebook.com/v20.0/${encodeURIComponent(env.WHATSAPP_PHONE_NUMBER_ID!)}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.WHATSAPP_CLOUD_TOKEN}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            recipient_type: "individual",
            to: `91${phone10}`,
            type: "text",
            text: { preview_url: true, body: message },
          }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as Record<string, any>;
      if (!res.ok) {
        const errCode = Number(data?.error?.code || 0);
        const status = res.status === 429 || errCode === 130429 ? 429 : res.status >= 400 && res.status < 500 ? res.status : 502;
        return Response.json(
          {
            ok: false,
            status: "failed",
            provider: "whatsapp-cloud",
            error: data?.error?.message || `WhatsApp Cloud API returned ${res.status}`,
          },
          { status }
        );
      }
      const rawStatus = String(data?.messages?.[0]?.message_status || "accepted").toLowerCase();
      const mappedStatus = rawStatus === "sent" || rawStatus === "delivered" || rawStatus === "read" ? rawStatus : "accepted";
      return Response.json({
        ok: true,
        status: mappedStatus,
        provider: "whatsapp-cloud",
        channel,
        toPhone: e164,
        messageId: data?.messages?.[0]?.id || undefined,
        sentAt: new Date().toISOString(),
      });
    } catch (err: any) {
      return Response.json(
        { ok: false, status: "failed", provider: "whatsapp-cloud", error: err?.message || "Network error" },
        { status: 502 }
      );
    }
  }

  if (hasTwilio) {
    try {
      const fromNumber =
        channel === "whatsapp"
          ? env.TWILIO_WHATSAPP_FROM || `whatsapp:${env.TWILIO_FROM_NUMBER}`
          : env.TWILIO_FROM_NUMBER!;
      const toNumber = channel === "whatsapp" ? `whatsapp:${e164}` : e164;
      const auth = btoa(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`);
      const form = new URLSearchParams({ From: fromNumber, To: toNumber, Body: message });
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(env.TWILIO_ACCOUNT_SID!)}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: form.toString(),
        }
      );
      const data = (await res.json().catch(() => ({}))) as Record<string, any>;
      if (!res.ok) {
        const status = res.status === 429 ? 429 : res.status >= 400 && res.status < 500 ? res.status : 502;
        return Response.json(
          {
            ok: false,
            status: "failed",
            provider: "twilio",
            error: data?.message || `Twilio returned ${res.status}`,
          },
          { status }
        );
      }
      const twStatus = String(data?.status || "accepted").toLowerCase();
      const mappedStatus = twStatus === "sent" || twStatus === "delivered" || twStatus === "read" ? twStatus : "accepted";
      return Response.json({
        ok: true,
        status: mappedStatus,
        provider: "twilio",
        channel,
        toPhone: e164,
        messageId: data?.sid || undefined,
        sentAt: new Date().toISOString(),
      });
    } catch (err: any) {
      return Response.json(
        { ok: false, status: "failed", provider: "twilio", error: err?.message || "Network error" },
        { status: 502 }
      );
    }
  }

  return Response.json(
    {
      ok: false,
      status: "unconfigured",
      channel,
      error:
        "WhatsApp Business API / Twilio credentials are not configured on the server. Set WHATSAPP_CLOUD_TOKEN + WHATSAPP_PHONE_NUMBER_ID (or Twilio env variables) for Direct Send, or switch to 'Open App' for manual sending.",
    },
    { status: 501 }
  );
}
