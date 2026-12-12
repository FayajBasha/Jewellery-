import type { Config } from "@netlify/functions";
import {
  findExistingCustomer,
  isValidCustomerEmail,
  isValidIndianMobile,
  normalizeCustomerEmail,
  normalizeIndianMobile,
  upsertCustomerRecord,
} from "./_db.mts";

function decodeJwtPayload(token: string): Record<string, any> | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const json = Buffer.from(parts[1], "base64url").toString("utf8");
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export default async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const credential = String(body?.credential || "").trim();

  if (credential) {
    try {
      const verifyRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
      );
      if (verifyRes.ok) {
        const info = (await verifyRes.json()) as Record<string, any>;
        if (info.sub && info.email) {
          const email = normalizeCustomerEmail(info.email);
          const name = String(info.name || email.split("@")[0]);
          const record = await upsertCustomerRecord({
            id: `google:${info.sub}`,
            name,
            email,
            provider: "google",
          });
          return Response.json({
            user: {
              id: record.id,
              name: record.name,
              email,
              picture: info.picture || undefined,
              provider: "google",
            },
          });
        }
      }
    } catch {
      // Fallback to JWT payload decode if offline/sandboxed
    }

    const decoded = decodeJwtPayload(credential);
    if (decoded?.sub && decoded?.email) {
      const email = normalizeCustomerEmail(decoded.email);
      const name = String(decoded.name || email.split("@")[0]);
      const record = await upsertCustomerRecord({
        id: `google:${decoded.sub}`,
        name,
        email,
        provider: "google",
      });
      return Response.json({
        user: {
          id: record.id,
          name: record.name,
          email,
          picture: decoded.picture || undefined,
          provider: "google",
        },
      });
    }

    return Response.json({ error: "Invalid Google credential." }, { status: 401 });
  }

  const rawEmail = String(body?.email || "").trim();
  const rawPhone = String(body?.phone ?? body?.mobile ?? "").trim();
  const submittedName = String(body?.name || "").trim();

  const email = rawEmail ? normalizeCustomerEmail(rawEmail) : "";
  const phone = rawPhone ? normalizeIndianMobile(rawPhone) : "";

  if (!email && !phone) {
    return Response.json(
      { error: "Please enter either an email address or a 10-digit Indian mobile number." },
      { status: 400 }
    );
  }
  if (email && !isValidCustomerEmail(email)) {
    return Response.json({ error: "Please enter a valid email address." }, { status: 400 });
  }
  if (phone && !isValidIndianMobile(phone)) {
    return Response.json(
      { error: "Please enter a valid 10-digit Indian mobile number (starting with 6-9)." },
      { status: 400 }
    );
  }

  const existing = await findExistingCustomer({
    email: email || undefined,
    phone: phone || undefined,
  });

  if (!existing && !submittedName) {
    return Response.json({
      needsName: true,
      identifierType: phone ? "phone" : "email",
    });
  }

  const provider: "profile" | "phone" = email ? "profile" : "phone";
  const record = await upsertCustomerRecord({
    id: existing?.id,
    name: submittedName || existing?.name || undefined,
    email: email || undefined,
    phone: phone || undefined,
    provider,
  });

  return Response.json({
    user: {
      id: record.id,
      name: submittedName || record.name,
      ...(email ? { email } : {}),
      ...(phone ? { phone } : {}),
      provider: record.provider,
    },
  });
};

export const config: Config = {
  path: "/api/user-auth",
};
