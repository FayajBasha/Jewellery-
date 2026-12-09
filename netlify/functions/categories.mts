import type { Config, Context } from "@netlify/functions";
import { unauthorizedResponse, verifyAdminToken } from "./_auth.mts";
import {
  readCategories,
  readItems,
  resolveItemCategoryId,
  writeCategories,
  writeItems,
  type StoredCategory,
} from "./_db.mts";

function toSlug(metalGroup: "GOLD" | "SILVER", name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${metalGroup.toLowerCase()}-${base || "category"}`;
}

export default async (req: Request, context: Context) => {
  const idParam = context.params?.id ? decodeURIComponent(context.params.id) : null;
  const categories = await readCategories();

  if (req.method === "GET") {
    const url = new URL(req.url);
    const groupFilter = url.searchParams.get("metalGroup");
    if (groupFilter === "GOLD" || groupFilter === "SILVER") {
      return Response.json(categories.filter((c) => c.metalGroup === groupFilter));
    }
    return Response.json(categories);
  }

  if (req.method === "POST") {
    if (!verifyAdminToken(req)) return unauthorizedResponse();
    const body = await req.json().catch(() => null);
    const name = String(body?.name || "").trim();
    const metalGroup = body?.metalGroup === "SILVER" ? "SILVER" : body?.metalGroup === "GOLD" ? "GOLD" : null;

    if (!metalGroup) {
      return Response.json({ error: "Please select Gold Jewellery or Silver Jewellery." }, { status: 400 });
    }
    if (name.length < 2 || name.length > 60) {
      return Response.json({ error: "Category name must be between 2 and 60 characters." }, { status: 400 });
    }

    const dup = categories.some(
      (c) => c.metalGroup === metalGroup && c.name.trim().toLowerCase() === name.toLowerCase()
    );
    if (dup) {
      return Response.json(
        { error: `Category "${name}" already exists under ${metalGroup === "GOLD" ? "Gold" : "Silver"} Jewellery.` },
        { status: 409 }
      );
    }

    const now = new Date().toISOString();
    const baseSlug = toSlug(metalGroup, name);
    let uniqueId = baseSlug;
    let suffix = 2;
    while (categories.some((c) => c.id === uniqueId)) {
      uniqueId = `${baseSlug}-${suffix++}`;
    }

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

    await writeCategories([...categories, created]);
    return Response.json(created, { status: 201 });
  }

  if (req.method === "PUT") {
    if (!verifyAdminToken(req)) return unauthorizedResponse();
    if (!idParam) {
      return Response.json({ error: "Category ID is required." }, { status: 400 });
    }

    const idx = categories.findIndex((c) => c.id === idParam);
    if (idx === -1) {
      return Response.json({ error: "Category not found." }, { status: 404 });
    }

    const body = await req.json().catch(() => null);
    const current = categories[idx];
    const nextName = String(body?.name ?? current.name).trim();
    const nextGroup: "GOLD" | "SILVER" =
      body?.metalGroup === "SILVER" ? "SILVER" : body?.metalGroup === "GOLD" ? "GOLD" : current.metalGroup;

    if (nextName.length < 2 || nextName.length > 60) {
      return Response.json({ error: "Category name must be between 2 and 60 characters." }, { status: 400 });
    }

    const dup = categories.some(
      (c) =>
        c.id !== idParam &&
        c.metalGroup === nextGroup &&
        c.name.trim().toLowerCase() === nextName.toLowerCase()
    );
    if (dup) {
      return Response.json(
        { error: `Category "${nextName}" already exists under ${nextGroup === "GOLD" ? "Gold" : "Silver"} Jewellery.` },
        { status: 409 }
      );
    }

    const now = new Date().toISOString();
    const updated: StoredCategory = {
      ...current,
      name: nextName,
      metalGroup: nextGroup,
      isMainCircle: body?.isMainCircle !== undefined ? Boolean(body.isMainCircle) : current.isMainCircle,
      updatedAt: now,
    };

    const nextCategories = categories.map((c, i) => (i === idx ? updated : c));
    await writeCategories(nextCategories);

    // Synchronize category display name across all associated products without touching images
    if (nextName !== current.name) {
      const items = await readItems();
      let changed = false;
      const updatedItems = items.map((it) => {
        const resolvedId = resolveItemCategoryId(it, categories);
        if (resolvedId === current.id || (it.category === current.name && it.categoryId === current.id)) {
          changed = true;
          return { ...it, categoryId: current.id, category: nextName, updatedAt: now };
        }
        return it;
      });
      if (changed) {
        await writeItems(updatedItems);
      }
    }

    return Response.json(updated);
  }

  if (req.method === "DELETE") {
    if (!verifyAdminToken(req)) return unauthorizedResponse();
    if (!idParam) {
      return Response.json({ error: "Category ID is required." }, { status: 400 });
    }

    const target = categories.find((c) => c.id === idParam);
    if (!target) {
      return Response.json({ error: "Category not found." }, { status: 404 });
    }

    const url = new URL(req.url);
    const body = await req.json().catch(() => null);
    const reassignToId = String(url.searchParams.get("reassignTo") || body?.reassignTo || "").trim();

    const items = await readItems();
    const linked = items.filter((it) => resolveItemCategoryId(it, categories) === target.id);

    if (linked.length > 0) {
      if (!reassignToId || reassignToId === target.id) {
        return Response.json(
          {
            error: `"${target.name}" has ${linked.length} product(s). Select another category to reassign them before deleting.`,
            linkedCount: linked.length,
            categoryName: target.name,
          },
          { status: 409 }
        );
      }

      const destination = categories.find((c) => c.id === reassignToId);
      if (!destination) {
        return Response.json({ error: "Reassignment category not found." }, { status: 400 });
      }

      const now = new Date().toISOString();
      const reassignedItems = items.map((it) =>
        resolveItemCategoryId(it, categories) === target.id
          ? { ...it, categoryId: destination.id, category: destination.name, updatedAt: now }
          : it
      );
      await writeItems(reassignedItems);
    }

    const nextCategories = categories.filter((c) => c.id !== target.id);
    await writeCategories(nextCategories);
    return Response.json({ deleted: true, id: target.id, reassignedCount: linked.length });
  }

  return new Response("Method not allowed", { status: 405 });
};

export const config: Config = {
  path: ["/api/categories", "/api/categories/:id"],
};
