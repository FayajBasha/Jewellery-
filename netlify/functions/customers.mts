import type { Config } from "@netlify/functions";
import { unauthorizedResponse, verifyAdminToken } from "./_auth.mts";
import { readCustomers, readUserFavorites, type StoredCustomer } from "./_db.mts";

export default async (req: Request) => {
  if (req.method !== "GET") {
    return new Response("Method not allowed", { status: 405 });
  }
  if (!verifyAdminToken(req)) return unauthorizedResponse();

  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim().toLowerCase();
  const page = Math.max(1, Number(url.searchParams.get("page") || 1) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("pageSize") || 20) || 20));

  const allCustomers = await readCustomers();
  const filtered = q
    ? allCustomers.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.email && c.email.toLowerCase().includes(q)) ||
          (c.phone && c.phone.includes(q.replace(/\D/g, "") || q))
      )
    : allCustomers;

  const sorted = [...filtered].sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt));
  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const slice = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  const enriched = await Promise.all(
    slice.map(async (c: StoredCustomer) => {
      const favoriteIds = await readUserFavorites(c.id);
      return {
        ...c,
        favoriteIds,
        favoriteCount: favoriteIds.length,
      };
    })
  );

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
