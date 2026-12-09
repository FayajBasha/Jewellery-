import { getStore } from "@netlify/blobs";
import crypto from "node:crypto";

const DATA_STORE_NAME = "raza-jewel-data";
const ADMIN_CREDS_KEY = "admin-credentials.json";

const DEFAULT_FALLBACK_USER = "razajewel";
const DEFAULT_FALLBACK_PASS = "raza2026";
const DEFAULT_SESSION_SECRET = "raza-jewel-tadipatri-hmac-secret-v1";

interface StoredAdminCreds {
  username: string;
  salt: string;
  passwordHash: string;
  updatedAt: string;
}

function getEnvUsername(): string {
  try {
    return Netlify.env.get("ADMIN_USERNAME") || process.env.ADMIN_USERNAME || DEFAULT_FALLBACK_USER;
  } catch {
    return process.env.ADMIN_USERNAME || DEFAULT_FALLBACK_USER;
  }
}

function getEnvPasscode(): string {
  try {
    return Netlify.env.get("ADMIN_PASSCODE") || process.env.ADMIN_PASSCODE || DEFAULT_FALLBACK_PASS;
  } catch {
    return process.env.ADMIN_PASSCODE || DEFAULT_FALLBACK_PASS;
  }
}

function getSessionSecret(): string {
  try {
    return Netlify.env.get("ADMIN_SESSION_SECRET") || process.env.ADMIN_SESSION_SECRET || DEFAULT_SESSION_SECRET;
  } catch {
    return process.env.ADMIN_SESSION_SECRET || DEFAULT_SESSION_SECRET;
  }
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

function timingSafeMatch(aStr: string, bStr: string): boolean {
  const a = Buffer.from(aStr, "utf8");
  const b = Buffer.from(bStr, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function readCustomAdminCreds(): Promise<StoredAdminCreds | null> {
  try {
    const data = await getStore(DATA_STORE_NAME).get(ADMIN_CREDS_KEY, { type: "json" });
    if (data && typeof data.username === "string" && typeof data.passwordHash === "string" && typeof data.salt === "string") {
      return data as StoredAdminCreds;
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveCustomAdminCreds(username: string, newPassword: string): Promise<StoredAdminCreds> {
  const cleanUser = username.trim();
  const salt = crypto.randomBytes(16).toString("hex");
  const passwordHash = hashPassword(newPassword, salt);
  const record: StoredAdminCreds = {
    username: cleanUser,
    salt,
    passwordHash,
    updatedAt: new Date().toISOString(),
  };
  await getStore(DATA_STORE_NAME).setJSON(ADMIN_CREDS_KEY, record);
  return record;
}

export async function verifyAdminCredentials(
  username: string | undefined,
  passcode: string
): Promise<{ valid: boolean; resolvedUsername: string }> {
  const cleanPass = String(passcode || "");
  if (!cleanPass) {
    return { valid: false, resolvedUsername: "" };
  }

  const custom = await readCustomAdminCreds();
  if (custom) {
    const cleanInputUser = String(username || "").trim().toLowerCase();
    const expectedUser = custom.username.trim().toLowerCase();
    const candidateHash = hashPassword(cleanPass, custom.salt);
    const passOk = timingSafeMatch(candidateHash, custom.passwordHash);
    const userOk = timingSafeMatch(cleanInputUser, expectedUser);
    return {
      valid: Boolean(cleanInputUser) && userOk && passOk,
      resolvedUsername: custom.username,
    };
  }

  const expectedUser = getEnvUsername().trim().toLowerCase();
  const expectedPass = getEnvPasscode();
  const passOk = timingSafeMatch(cleanPass, expectedPass);

  // When username is provided (standard Admin Login UI), verify it matches ADMIN_USERNAME
  if (typeof username === "string") {
    const cleanInputUser = username.trim().toLowerCase();
    const userOk = Boolean(cleanInputUser) && timingSafeMatch(cleanInputUser, expectedUser);
    return {
      valid: userOk && passOk,
      resolvedUsername: getEnvUsername(),
    };
  }

  return {
    valid: passOk,
    resolvedUsername: getEnvUsername(),
  };
}

export function createAdminToken(username = DEFAULT_FALLBACK_USER): string {
  const payload = JSON.stringify({
    role: "admin",
    username,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  });
  const encoded = Buffer.from(payload, "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSessionSecret()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function parseAdminToken(req: Request): { authenticated: boolean; username: string | null } {
  const auth = req.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token || !token.includes(".")) return { authenticated: false, username: null };

  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return { authenticated: false, username: null };

  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");

  if (!timingSafeMatch(sig, expectedSig)) return { authenticated: false, username: null };

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    const ok = parsed?.role === "admin" && Number(parsed?.exp) > Date.now();
    return {
      authenticated: ok,
      username: ok && typeof parsed?.username === "string" ? parsed.username : null,
    };
  } catch {
    return { authenticated: false, username: null };
  }
}

export function verifyAdminToken(req: Request): boolean {
  return parseAdminToken(req).authenticated;
}

export function unauthorizedResponse(): Response {
  return Response.json({ error: "Unauthorized. Please sign in to the Admin Portal." }, { status: 401 });
}
