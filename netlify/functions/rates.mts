import type { Config } from "@netlify/functions";
import { unauthorizedResponse, verifyAdminToken } from "./_auth.mts";
import { readItems, readRates, writeItems, writeRates } from "./_db.mts";

export default async (req: Request) => {
  if (req.method === "GET") {
    const rates = await readRates();
    return Response.json(rates);
  }

  if (req.method === "PUT") {
    if (!verifyAdminToken(req)) return unauthorizedResponse();

    const body = await req.json().catch(() => null);
    const updates = Array.isArray(body?.rates) ? body.rates : [];
    if (updates.length === 0) {
      return Response.json({ error: "No rates provided." }, { status: 400 });
    }

    const current = await readRates();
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

    await writeRates(current);

    // Ensure all already-posted items track the updated daily rates automatically
    const allItems = await readItems();
    const synced = allItems.map((it) => ({
      ...it,
      useLiveRate: true,
      updatedAt: now,
    }));
    await writeItems(synced);

    return Response.json(current);
  }

  return new Response("Method not allowed", { status: 405 });
};

export const config: Config = {
  path: "/api/rates",
};
