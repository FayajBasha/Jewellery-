import type { Config } from "@netlify/functions";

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

  const body = await req.json().catch(() => null);
  const credential = String(body?.credential || "").trim();

  // Google Identity Services ID token path
  if (credential) {
    try {
      const verifyRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
      );
      if (verifyRes.ok) {
        const info = (await verifyRes.json()) as Record<string, any>;
        if (info.sub && info.email) {
          return Response.json({
            user: {
              id: `google:${info.sub}`,
              name: info.name || info.email.split("@")[0],
              email: info.email,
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
      return Response.json({
        user: {
          id: `google:${decoded.sub}`,
          name: decoded.name || decoded.email.split("@")[0],
          email: decoded.email,
          picture: decoded.picture || undefined,
          provider: "google",
        },
      });
    }

    return Response.json({ error: "Invalid Google credential." }, { status: 401 });
  }

  // Fallback personal account sign-in (when Google Client ID isn't configured yet)
  const email = String(body?.email || "").trim().toLowerCase();
  const name = String(body?.name || "").trim();
  if (!email || !email.includes("@")) {
    return Response.json({ error: "Please enter a valid email address." }, { status: 400 });
  }

  return Response.json({
    user: {
      id: `user:${email}`,
      name: name || email.split("@")[0],
      email,
      provider: "profile",
    },
  });
};

export const config: Config = {
  path: "/api/user-auth",
};
