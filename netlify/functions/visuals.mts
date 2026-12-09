import type { Config } from "@netlify/functions";
import { unauthorizedResponse, verifyAdminToken } from "./_auth.mts";
import { readVisuals, writeVisuals, type StoredVisuals } from "./_db.mts";

export default async (req: Request) => {
  if (req.method === "GET") {
    const visuals = await readVisuals();
    return Response.json(visuals);
  }

  if (req.method === "PUT") {
    if (!verifyAdminToken(req)) return unauthorizedResponse();

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return Response.json({ error: "Invalid request" }, { status: 400 });
    }

    const current = await readVisuals();
    const updated: StoredVisuals = {
      goldCircles:
        body.goldCircles && typeof body.goldCircles === "object"
          ? { ...current.goldCircles, ...body.goldCircles }
          : current.goldCircles,
      silverCircles:
        body.silverCircles && typeof body.silverCircles === "object"
          ? { ...current.silverCircles, ...body.silverCircles }
          : current.silverCircles,
      audienceImages:
        body.audienceImages && typeof body.audienceImages === "object"
          ? { ...current.audienceImages, ...body.audienceImages }
          : current.audienceImages,
      occasionImages:
        body.occasionImages && typeof body.occasionImages === "object"
          ? { ...current.occasionImages, ...body.occasionImages }
          : current.occasionImages,
      heroSlides:
        Array.isArray(body.heroSlides) && body.heroSlides.length > 0
          ? body.heroSlides
          : current.heroSlides,
      updatedAt: new Date().toISOString(),
    };

    await writeVisuals(updated);
    return Response.json(updated);
  }

  return new Response("Method not allowed", { status: 405 });
};

export const config: Config = {
  path: "/api/visuals",
};
