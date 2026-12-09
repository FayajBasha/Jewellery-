import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import crypto from "node:crypto";
import { unauthorizedResponse, verifyAdminToken } from "./_auth.mts";

export default async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }
  if (!verifyAdminToken(req)) return unauthorizedResponse();

  const body = await req.json().catch(() => null);
  const dataUrl = String(body?.dataUrl || "");
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    return Response.json({ error: "Invalid image data URL." }, { status: 400 });
  }

  const contentType = match[1];
  const base64Data = match[2];
  const buffer = Buffer.from(base64Data, "base64");
  const ext = contentType.includes("png")
    ? "png"
    : contentType.includes("webp")
      ? "webp"
      : "jpg";
  const key = `jewel-${Date.now()}-${crypto.randomBytes(5).toString("hex")}.${ext}`;

  const store = getStore("jewelry-images");
  await store.set(key, buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength), {
    metadata: { contentType },
  });

  return Response.json({ url: `/api/images/${key}`, key }, { status: 201 });
};

export const config: Config = {
  path: "/api/upload-image",
};
