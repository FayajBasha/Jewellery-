import type { Config, Context } from "@netlify/functions";
import { normalizeWeightPrecision, readItems, readSettings } from "./_db.mts";

function escHtml(val: string): string {
  return String(val || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatPurity(purity: string): string {
  switch (purity) {
    case "24K":
      return "24K • 999 Hallmark";
    case "22K":
      return "22K KDM • 916 Hallmark";
    case "18K":
      return "18K KDM • 750 Hallmark";
    case "999_SILVER":
      return "999 Pure Silver";
    case "NONE":
      return "";
    default:
      return purity;
  }
}

function isPreviewCrawler(ua: string): boolean {
  return /whatsapp|facebookexternalhit|facebot|twitterbot|telegrambot|slackbot|linkedinbot|pinterest|discordbot|applebot|crawler|preview/i.test(
    ua
  );
}

export default async (req: Request, context: Context) => {
  const id = Number(context.params?.id);
  const url = new URL(req.url);
  const configuredPublicUrl = (() => {
    try {
      return (Netlify.env.get("PUBLIC_SITE_URL") || process.env.PUBLIC_SITE_URL || "").trim().replace(/\/+$/, "");
    } catch {
      return String(process.env.PUBLIC_SITE_URL || "").trim().replace(/\/+$/, "");
    }
  })();
  const isLocalReq = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  const settings = await readSettings();
  const settingsUrl = String(settings.websiteUrl || "").trim().replace(/\/+$/, "");
  const origin =
    configuredPublicUrl || (!isLocalReq ? `${url.protocol}//${url.host}` : settingsUrl || `${url.protocol}//${url.host}`);

  if (!Number.isFinite(id) || id <= 0) {
    return Response.redirect(`${origin}/`, 302);
  }

  const items = await readItems();
  const item = items.find((i) => i.id === id);

  if (!item) {
    return Response.redirect(`${origin}/`, 302);
  }

  const targetUrl = `${origin}/?item=${item.id}`;
  const ua = req.headers.get("user-agent") || "";

  // Real human visitors opening the WhatsApp link jump straight to the exact ornament page
  if (!isPreviewCrawler(ua) && url.searchParams.get("preview") !== "1") {
    return Response.redirect(targetUrl, 302);
  }

  const rawImage = item.coverImageUrl || item.galleryImages?.[0] || "/images/kasu-haram.svg";
  const imageUrl = rawImage.startsWith("http") || rawImage.startsWith("data:image/")
    ? rawImage
    : `${origin}${rawImage.startsWith("/") ? "" : "/"}${rawImage}`;

  const precision = normalizeWeightPrecision(settings.weightPrecision);
  const purityLabel = formatPurity(item.metalPurity);
  const title = `${item.name} (${item.sku}) • ${settings.shopName}`;
  const description = `${purityLabel ? `${purityLabel} | ` : ""}Net Wt: ${item.netWeight.toFixed(
    precision
  )}g | Gross Wt: ${item.grossWeight.toFixed(precision)}g | Stone Wt: ${(item.stoneWeight || 0).toFixed(
    precision
  )}g • ${item.category} — Inspect at ${settings.shopName}, Tadipatri Main Bazar.`;

  const inferredMime = /\.png(\?|$)/i.test(imageUrl)
    ? "image/png"
    : /\.webp(\?|$)/i.test(imageUrl)
      ? "image/webp"
      : /\.avif(\?|$)/i.test(imageUrl)
        ? "image/avif"
        : /\.svg(\?|$)/i.test(imageUrl)
          ? "image/svg+xml"
          : "image/jpeg";

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escHtml(title)}</title>
  <link rel="icon" type="image/svg+xml" href="${escHtml(`${origin}/favicon.svg`)}" />
  <meta name="description" content="${escHtml(description)}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="${escHtml(settings.shopName)}" />
  <meta property="og:title" content="${escHtml(title)}" />
  <meta property="og:description" content="${escHtml(description)}" />
  <meta property="og:image" content="${escHtml(imageUrl)}" />
  <meta property="og:image:secure_url" content="${escHtml(imageUrl)}" />
  <meta property="og:image:type" content="${escHtml(inferredMime)}" />
  <meta property="og:image:width" content="760" />
  <meta property="og:image:height" content="760" />
  <meta property="og:image:alt" content="${escHtml(item.name)}" />
  <meta property="og:url" content="${escHtml(`${origin}/share/${item.id}`)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escHtml(title)}" />
  <meta name="twitter:description" content="${escHtml(description)}" />
  <meta name="twitter:image" content="${escHtml(imageUrl)}" />
</head>
<body style="font-family:sans-serif;background:#EAD5B8;color:#521621;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center;">
  <div style="max-width:440px;background:#F5E8D5;border:1px solid #C89B42;border-radius:20px;padding:20px;box-shadow:0 12px 32px rgba(82,22,33,0.12);">
    <img src="${escHtml(imageUrl)}" alt="${escHtml(item.name)}" style="width:100%;max-width:320px;aspect-ratio:1/1;object-fit:cover;border-radius:14px;border:1px solid #C89B42;margin:0 auto 14px;display:block;" />
    <h1 style="margin:0 0 8px;font-size:22px;">${escHtml(item.name)}</h1>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.5;">${escHtml(description)}</p>
    <a href="${escHtml(targetUrl)}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#8E1F32;color:#F2E2C9;text-decoration:none;font-weight:700;">View Ornament Details →</a>
  </div>
</body>
</html>`;

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      Vary: "User-Agent",
      "Cache-Control": "public, max-age=120",
    },
  });
};

export const config: Config = {
  path: "/share/:id",
};
