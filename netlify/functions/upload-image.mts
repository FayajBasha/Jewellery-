import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import crypto from "node:crypto";
import { unauthorizedResponse, verifyAdminToken } from "./_auth.mts";

const ALLOWED_IMAGE_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif",
]);
const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;

export default async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }
  if (!verifyAdminToken(req)) return unauthorizedResponse();

  let contentType = "";
  let buffer: Buffer;
  const reqType = (req.headers.get("content-type") || "").toLowerCase();
  const baseMime = reqType.split(";")[0].trim();

  if (baseMime.startsWith("image/")) {
    contentType = baseMime === "image/jpg" ? "image/jpeg" : baseMime;
    if (!ALLOWED_IMAGE_MIME.has(contentType)) {
      return Response.json(
        { error: "Unsupported image format. Use JPEG, PNG, WebP, or AVIF." },
        { status: 400 }
      );
    }
    const rawBuf = await req.arrayBuffer();
    if (rawBuf.byteLength <= 0 || rawBuf.byteLength > MAX_UPLOAD_BYTES) {
      return Response.json(
        { error: "Image file must be between 1 byte and 12 MB." },
        { status: 400 }
      );
    }
    buffer = Buffer.from(rawBuf);
  } else if (reqType.includes("multipart/form-data")) {
    const formData = await req.formData().catch(() => null);
    const fileEntry = formData?.get("file");
    if (!fileEntry || typeof fileEntry === "string") {
      return Response.json({ error: "Image file is required." }, { status: 400 });
    }
    const rawMime = String(fileEntry.type || "").toLowerCase();
    contentType = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
    if (!ALLOWED_IMAGE_MIME.has(rawMime)) {
      return Response.json(
        { error: "Unsupported image format. Use JPEG, PNG, WebP, or AVIF." },
        { status: 400 }
      );
    }
    if (fileEntry.size <= 0 || fileEntry.size > MAX_UPLOAD_BYTES) {
      return Response.json(
        { error: "Image file must be between 1 byte and 12 MB." },
        { status: 400 }
      );
    }
    buffer = Buffer.from(await fileEntry.arrayBuffer());
  } else {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const dataUrl = String(body?.dataUrl || "");
    const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) {
      return Response.json({ error: "Invalid image data URL." }, { status: 400 });
    }
    contentType = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
    if (!ALLOWED_IMAGE_MIME.has(contentType)) {
      return Response.json(
        { error: "Unsupported image format. Use JPEG, PNG, WebP, or AVIF." },
        { status: 400 }
      );
    }
    buffer = Buffer.from(match[2], "base64");
    if (buffer.byteLength > MAX_UPLOAD_BYTES) {
      return Response.json({ error: "Image file must be under 12 MB." }, { status: 400 });
    }
  }

  const ext = contentType.includes("png")
    ? "png"
    : contentType.includes("webp")
      ? "webp"
      : contentType.includes("avif")
        ? "avif"
        : "jpg";
  const key = `jewel-${Date.now()}-${crypto.randomBytes(5).toString("hex")}.${ext}`;

  const store = getStore("jewelry-images");
  const ab = new Uint8Array(buffer).buffer;
  await store.set(
    key,
    ab,
    {
      metadata: { contentType },
    }
  );

  return Response.json({ url: `/api/images/${key}`, key }, { status: 201 });
};

export const config: Config = {
  path: "/api/upload-image",
};
