import type { Config } from "@netlify/functions";
import { unauthorizedResponse, verifyAdminToken } from "./_auth.mts";
import {
  isValidIndianMobile,
  normalizeIndianMobile,
  readCustomers,
  readUserFavorites,
  type StoredCustomer,
} from "./_db.mts";

export default async (req: Request) => {
  if (req.method !== "GET") {
    return new Response("Method not allowed", { status: 405 });
  }
  if (!verifyAdminToken(req)) return unauthorizedResponse();

  const url = new URL(req.url);
  const favoriteForIdsParam = (url.searchParams.get("favoriteForIds") || "").trim();
  if (favoriteForIdsParam) {
    const ids = Array.from(
      new Set(favoriteForIdsParam.split(",").map((s) => s.trim()).filter(Boolean))
    ).slice(0, 100);
    const map: Record<string, number[]> = {};
    await Promise.all(
      ids.map(async (id) => {
        map[id] = await readUserFavorites(id);
      })
    );
    return Response.json({ favoritesByCustomer: map });
  }

  const q = (url.searchParams.get("q") || "").trim().toLowerCase();
  const page = Math.max(1, Number(url.searchParams.get("page") || 1) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("pageSize") || 20) || 20));
  const includeFavorites = url.searchParams.get("includeFavorites") === "1";
  const eligibleOnly = url.searchParams.get("eligibleOnly") === "1";

  const allCustomers = await readCustomers();
  const normalizedQDigits = q.replace(/\D/g, "");
  let filtered = q
    ? allCustomers.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.email && c.email.toLowerCase().includes(q)) ||
          (c.phone && normalizedQDigits && c.phone.includes(normalizedQDigits))
      )
    : allCustomers;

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

  const enriched = includeFavorites
    ? await Promise.all(
        slice.map(async (c: StoredCustomer) => {
          const favoriteIds = await readUserFavorites(c.id);
          return {
            ...c,
            favoriteIds,
            favoriteCount: favoriteIds.length,
          };
        })
      )
    : slice.map((c: StoredCustomer) => ({
        ...c,
        favoriteIds: undefined,
      }));

  return Response.json({
    customers: enriched,
    total,
    page: safePage,
    pageSize,
    totalPages,
  });
};

export const config: Config = {
  path: "/api/customers",
};
