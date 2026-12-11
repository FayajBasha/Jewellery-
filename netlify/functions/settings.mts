import type { Config } from "@netlify/functions";
import { unauthorizedResponse, verifyAdminToken } from "./_auth.mts";
import { normalizeWeightPrecision, readSettings, writeSettings } from "./_db.mts";

export default async (req: Request) => {
  if (req.method === "GET") {
    const settings = await readSettings();
    return Response.json(settings);
  }

  if (req.method === "PUT") {
    if (!verifyAdminToken(req)) return unauthorizedResponse();

    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return Response.json({ error: "Invalid request" }, { status: 400 });

    const current = await readSettings();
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
          ? String(body.reminderTemplate).trim() || "Come and Visit Our Shop!"
          : current.reminderTemplate || "Come and Visit Our Shop!",
      updatedAt: new Date().toISOString(),
    };

    await writeSettings(updated);
    return Response.json(updated);
  }

  return new Response("Method not allowed", { status: 405 });
};

export const config: Config = {
  path: "/api/settings",
};
