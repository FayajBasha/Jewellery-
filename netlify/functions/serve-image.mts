import type { Config, Context } from "@netlify/functions";
import { getStore } from "@netlify/blobs";

const imageCache = new Map<string, { data: ArrayBuffer; contentType: string }>();

export default async (req: Request, context: Context) => {
  const key = context.params?.key;
  if (!key) {
    return new Response("Not found", { status: 404 });
  }

  const etag = `"${key}"`;
  if (req.headers.get("if-none-match") === etag) {
    return new Response(null, {
      status: 304,
      headers: {
        ETag: etag,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  }

  const cached = imageCache.get(key);
  if (cached) {
    return new Response(cached.data, {
      headers: {
        "Content-Type": cached.contentType,
        ETag: etag,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  }

  const store = getStore("jewelry-images");
  const entry = await store.getWithMetadata(key, { type: "arrayBuffer" });
  if (entry === null) {
    return new Response("Image not found", { status: 404 });
  }

  const contentType =
    typeof entry.metadata?.contentType === "string"
      ? entry.metadata.contentType
      : "image/webp";

  if (imageCache.size > 120) {
    const oldestKey = imageCache.keys().next().value;
    if (oldestKey) imageCache.delete(oldestKey);
  }
  imageCache.set(key, { data: entry.data, contentType });

  return new Response(entry.data, {
    headers: {
      "Content-Type": contentType,
      ETag: etag,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
};

export const config: Config = {
  path: "/api/images/:key",
};
