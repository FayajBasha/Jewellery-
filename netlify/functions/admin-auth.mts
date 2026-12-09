import type { Config } from "@netlify/functions";
import {
  createAdminToken,
  parseAdminToken,
  readCustomAdminCreds,
  saveCustomAdminCreds,
  unauthorizedResponse,
  verifyAdminCredentials,
} from "./_auth.mts";

export default async (req: Request) => {
  if (req.method === "GET") {
    const status = parseAdminToken(req);
    const custom = await readCustomAdminCreds();
    return Response.json({
      authenticated: status.authenticated,
      username: status.username,
      hasCustomCredentials: Boolean(custom),
    });
  }

  if (req.method === "POST") {
    const body = await req.json().catch(() => ({}));
    const username = typeof body?.username === "string" ? body.username : undefined;
    const passcode = typeof body?.passcode === "string" ? body.passcode : "";

    const result = await verifyAdminCredentials(username, passcode);
    if (!result.valid) {
      return Response.json(
        { error: "Invalid Admin ID or Password. Access denied." },
        { status: 401 }
      );
    }

    const token = createAdminToken(result.resolvedUsername);
    return Response.json({
      token,
      authenticated: true,
      username: result.resolvedUsername,
    });
  }

  if (req.method === "PUT") {
    const status = parseAdminToken(req);
    if (!status.authenticated) {
      return unauthorizedResponse();
    }

    const body = await req.json().catch(() => ({}));
    const currentPassword = String(body?.currentPassword || "");
    const newUsername = String(body?.newUsername || "").trim();
    const newPassword = String(body?.newPassword || "");

    if (newUsername.length < 3) {
      return Response.json(
        { error: "Admin username must be at least 3 characters." },
        { status: 400 }
      );
    }
    if (newPassword.length < 6) {
      return Response.json(
        { error: "New password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const currentCheck = await verifyAdminCredentials(
      status.username || undefined,
      currentPassword
    );
    if (!currentCheck.valid) {
      return Response.json(
        { error: "Current password is incorrect." },
        { status: 401 }
      );
    }

    const saved = await saveCustomAdminCreds(newUsername, newPassword);
    const nextToken = createAdminToken(saved.username);
    return Response.json({
      updated: true,
      username: saved.username,
      token: nextToken,
    });
  }

  return new Response("Method not allowed", { status: 405 });
};

export const config: Config = {
  path: "/api/admin-auth",
};
