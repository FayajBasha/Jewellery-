import type { Config } from "@netlify/functions";
import { filterValidUniqueFavoriteIds, readItems, readUserFavorites, writeUserFavorites } from "./_db.mts";

export default async (req: Request) => {
  if (req.method === "GET") {
    const url = new URL(req.url);
    const userId = (url.searchParams.get("userId") || "").trim();
    if (!userId) {
      return Response.json({ favoriteIds: [] });
    }
    const [rawFavs, items] = await Promise.all([readUserFavorites(userId), readItems()]);
    const validSet = new Set(items.map((i) => i.id));
    const favoriteIds = validSet.size > 0 ? filterValidUniqueFavoriteIds(rawFavs, validSet) : rawFavs;
    return Response.json({ favoriteIds });
  }

  if (req.method === "PUT") {
    const body = await req.json().catch(() => null);
    const userId = String(body?.userId || "").trim();
    const favoriteIds = Array.isArray(body?.favoriteIds) ? body.favoriteIds : [];
    if (!userId) {
      return Response.json({ error: "userId is required" }, { status: 400 });
    }
    const saved = await writeUserFavorites(userId, favoriteIds);
    return Response.json({ favoriteIds: saved });
  }

  return new Response("Method not allowed", { status: 405 });
};

export const config: Config = {
  path: "/api/favorites",
};
