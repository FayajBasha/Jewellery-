import type { Config } from "@netlify/functions";
import { unauthorizedResponse, verifyAdminToken } from "./_auth.mts";
import {
  filterValidUniqueFavoriteIds,
  isValidIndianMobile,
  normalizeCustomerStatus,
  normalizeIndianMobile,
  readCustomers,
  readItems,
  readUserFavorites,
  setCustomerArchiveStatus,
  writeCustomers,
  type StoredCustomer,
} from "./_db.mts";

export default async (req: Request) => {
  if (!verifyAdminToken(req)) return unauthorizedResponse();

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
    const result = await setCustomerArchiveStatus(customerIds, action);
    return Response.json(result);
  }

  if (req.method !== "GET") {
    return new Response("Method not allowed", { status: 405 });
  }

  const url = new URL(req.url);
  const favoriteForIdsParam = (url.searchParams.get("favoriteForIds") || "").trim();
  if (favoriteForIdsParam) {
    const ids = Array.from(
      new Set(favoriteForIdsParam.split(",").map((s) => s.trim()).filter(Boolean))
    ).slice(0, 100);
    const items = await readItems();
    const validSet = new Set(items.map((i) => i.id));
    const map: Record<string, number[]> = {};
    await Promise.all(
      ids.map(async (id) => {
        const rawFavs = await readUserFavorites(id);
        map[id] = validSet.size > 0 ? filterValidUniqueFavoriteIds(rawFavs, validSet) : rawFavs;
      })
    );
    return Response.json({ favoritesByCustomer: map });
  }

  const q = (url.searchParams.get("q") || "").trim().toLowerCase();
  const viewParam = url.searchParams.get("view");
  const view: "active" | "archived" | "all" =
    viewParam === "archived" ? "archived" : viewParam === "all" ? "all" : "active";
  const page = Math.max(1, Number(url.searchParams.get("page") || 1) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("pageSize") || 20) || 20));
  const includeFavorites = url.searchParams.get("includeFavorites") === "1";
  const eligibleOnly = url.searchParams.get("eligibleOnly") === "1";

  const [allCustomers, items] = await Promise.all([readCustomers(), readItems()]);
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
      const rawFavs = await readUserFavorites(c.id);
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

  if (repairedCounts.size > 0) {
    const healed = allCustomers.map((c) =>
      repairedCounts.has(c.id) ? { ...c, favoriteCount: repairedCounts.get(c.id)! } : c
    );
    await writeCustomers(healed).catch(() => undefined);
  }

  return Response.json({
    customers: enriched,
    total,
    activeCount,
    archivedCount,
    page: safePage,
    pageSize,
    totalPages,
  });
};

export const config: Config = {
  path: "/api/customers",
};
