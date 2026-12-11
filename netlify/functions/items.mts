import type { Config, Context } from "@netlify/functions";
import { unauthorizedResponse, verifyAdminToken } from "./_auth.mts";
import { readCategories, readItems, resolveItemCategoryId, writeItems, type StoredItem } from "./_db.mts";

export default async (req: Request, context: Context) => {
  const idParam = context.params?.id ? Number(context.params.id) : null;
  const items = await readItems();

  if (req.method === "GET") {
    if (idParam && Number.isFinite(idParam)) {
      const found = items.find((i) => i.id === idParam);
      if (!found) {
        return Response.json({ error: "Item not found" }, { status: 404 });
      }
      return Response.json(found);
    }

    const url = new URL(req.url);
    const category = url.searchParams.get("category") || "";
    const categoryId = url.searchParams.get("categoryId") || "";
    const purity = url.searchParams.get("purity") || "";
    const audience = url.searchParams.get("audience") || "";
    const occasion = url.searchParams.get("occasion") || "";
    const collection = url.searchParams.get("collection") || "";
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();

    let result = [...items].sort(
      (a, b) => Number(b.featured) - Number(a.featured) || b.id - a.id
    );
    if (categoryId) {
      result = result.filter((i) => i.categoryId === categoryId);
    }
    if (category && category !== "All") {
      result = result.filter((i) => i.category === category);
    }
    if (purity && purity !== "All") {
      result = result.filter((i) => i.metalPurity === purity);
    }
    if (audience && audience !== "All") {
      result = result.filter((i) => i.audience === audience || i.audience === "Unisex");
    }
    if (collection && collection !== "All") {
      result = result.filter((i) => Array.isArray(i.collections) && i.collections.includes(collection as any));
    }
    if (occasion && occasion !== "All") {
      result = result.filter((i) => i.occasion === occasion);
    }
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
    return Response.json(result);
  }

  if (req.method === "POST") {
    if (!verifyAdminToken(req)) return unauthorizedResponse();

    const body = await req.json().catch(() => null);
    if (!body || !body.name || !body.category || !body.metalPurity || !body.coverImageUrl) {
      return Response.json(
        { error: "Name, category, metal purity, and cover image are required." },
        { status: 400 }
      );
    }

    const grossWeight = Math.max(0, Number(body.grossWeight) || 0);
    const stoneWeight = Math.max(0, Number(body.stoneWeight) || 0);
    const netWeight = Math.max(0, Math.round((grossWeight - stoneWeight) * 100000) / 100000);
    const nextId = items.reduce((m, i) => Math.max(m, i.id), 0) + 1;
    const now = new Date().toISOString();

    const sku =
      (body.sku && String(body.sku).trim().toUpperCase()) ||
      `RJ-${String(body.category).slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-4)}`;

    const gallery =
      Array.isArray(body.galleryImages) && body.galleryImages.length > 0
        ? body.galleryImages
        : [body.coverImageUrl];

    const categories = await readCategories();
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

    items.unshift(created);
    await writeItems(items);
    return Response.json(created, { status: 201 });
  }

  if (req.method === "PUT") {
    if (!verifyAdminToken(req)) return unauthorizedResponse();
    if (!idParam || !Number.isFinite(idParam)) {
      return Response.json({ error: "Item ID required" }, { status: 400 });
    }

    const body = await req.json().catch(() => null);
    if (!body || !body.name || !body.category || !body.metalPurity || !body.coverImageUrl) {
      return Response.json({ error: "Missing required fields" }, { status: 400 });
    }

    const idx = items.findIndex((i) => i.id === idParam);
    if (idx === -1) {
      return Response.json({ error: "Item not found" }, { status: 404 });
    }

    const grossWeight = Math.max(0, Number(body.grossWeight) || 0);
    const stoneWeight = Math.max(0, Number(body.stoneWeight) || 0);
    const netWeight = Math.max(0, Math.round((grossWeight - stoneWeight) * 100000) / 100000);
    const gallery =
      Array.isArray(body.galleryImages) && body.galleryImages.length > 0
        ? body.galleryImages
        : [body.coverImageUrl];

    const categories = await readCategories();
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
      availability: body.availability || "In Stock",
      coverImageUrl: String(body.coverImageUrl),
      cutoutImageUrl: body.cutoutImageUrl ? String(body.cutoutImageUrl) : null,
      galleryImages: gallery,
      featured: Boolean(body.featured),
      updatedAt: new Date().toISOString(),
    };

    items[idx] = updated;
    await writeItems(items);
    return Response.json(updated);
  }

  if (req.method === "DELETE") {
    if (!verifyAdminToken(req)) return unauthorizedResponse();
    if (!idParam || !Number.isFinite(idParam)) {
      return Response.json({ error: "Item ID required" }, { status: 400 });
    }

    const next = items.filter((i) => i.id !== idParam);
    if (next.length === items.length) {
      return Response.json({ error: "Item not found" }, { status: 404 });
    }
    await writeItems(next);
    return Response.json({ deleted: true, id: idParam });
  }

  return new Response("Method not allowed", { status: 405 });
};

export const config: Config = {
  path: ["/api/items", "/api/items/:id"],
};
