import type { Env, KVNamespaceLike } from "./cf-types";

const ADMIN_CREDS_KEY = "admin-credentials.json";
const AUTO_SECRET_KEY = "system-session-secret.txt";
const RATE_LIMIT_PREFIX = "auth-ratelimit:";
const DEFAULT_FALLBACK_USER = "razajewel";
const DEFAULT_FALLBACK_PASS = "raza2026";
const PBKDF2_ITERATIONS = 100_000;
const MAX_FAILED_ATTEMPTS = 10;
const LOCKOUT_SECONDS = 900;

interface StoredAdminCreds {
  username: string;
  salt: string;
  passwordHash: string;
  updatedAt: string;
}

function getKV(env: Env): KVNamespaceLike {
  if (!env.RAZA_DATA) {
    throw new Error("Cloudflare KV binding RAZA_DATA is missing. Bind RAZA_DATA in Pages Settings -> Functions.");
  }
  return env.RAZA_DATA;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (input.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const te = new TextEncoder();
  const ab = te.encode(a);
  const bb = te.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) diff |= ab[i] ^ bb[i];
  return diff === 0;
}

async function derivePasswordHash(password: string, saltHex: string): Promise<string> {
  const te = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey("raw", te.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: te.encode(saltHex),
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

async function getSessionSecret(env: Env): Promise<string> {
  const configured = String(env.ADMIN_SESSION_SECRET || "").trim();
  if (configured) return configured;

  const kv = getKV(env);
  const existing = await kv.get(AUTO_SECRET_KEY, "text");
  if (existing && existing.length >= 32) return existing;

  const randomBytes = new Uint8Array(32);
  crypto.getRandomValues(randomBytes);
  const generated = bytesToHex(randomBytes);
  await kv.put(AUTO_SECRET_KEY, generated);
  return generated;
}

async function hmacSign(secret: string, data: string): Promise<string> {
  const te = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    te.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, te.encode(data));
  return bytesToBase64Url(new Uint8Array(sig));
}

export async function readCustomAdminCreds(env: Env): Promise<StoredAdminCreds | null> {
  try {
    const data = await getKV(env).get<StoredAdminCreds>(ADMIN_CREDS_KEY, "json");
    if (data && typeof data.username === "string" && typeof data.passwordHash === "string" && typeof data.salt === "string") {
      return data;
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveCustomAdminCreds(env: Env, username: string, newPassword: string): Promise<StoredAdminCreds> {
  const saltBytes = new Uint8Array(16);
  crypto.getRandomValues(saltBytes);
  const salt = bytesToHex(saltBytes);
  const passwordHash = await derivePasswordHash(newPassword, salt);
  const record: StoredAdminCreds = {
    username: username.trim(),
    salt,
    passwordHash,
    updatedAt: new Date().toISOString(),
  };
  await getKV(env).put(ADMIN_CREDS_KEY, JSON.stringify(record));
  return record;
}

export async function checkAuthRateLimit(req: Request, env: Env): Promise<{ blocked: boolean }> {
  const ip = req.headers.get("CF-Connecting-IP") || req.headers.get("X-Forwarded-For") || "unknown";
  const key = `${RATE_LIMIT_PREFIX}${ip}`;
  const state = await getKV(env).get<{ count: number }>(key, "json").catch(() => null);
  return { blocked: Boolean(state && state.count >= MAX_FAILED_ATTEMPTS) };
}

export async function recordFailedAuthAttempt(req: Request, env: Env): Promise<void> {
  const ip = req.headers.get("CF-Connecting-IP") || req.headers.get("X-Forwarded-For") || "unknown";
  const key = `${RATE_LIMIT_PREFIX}${ip}`;
  const kv = getKV(env);
  const state = await kv.get<{ count: number }>(key, "json").catch(() => null);
  const count = (state?.count || 0) + 1;
  await kv.put(key, JSON.stringify({ count }), { expirationTtl: LOCKOUT_SECONDS });
}

export async function clearFailedAuthAttempts(req: Request, env: Env): Promise<void> {
  const ip = req.headers.get("CF-Connecting-IP") || req.headers.get("X-Forwarded-For") || "unknown";
  await getKV(env).delete(`${RATE_LIMIT_PREFIX}${ip}`).catch(() => {});
}

export async function verifyAdminCredentials(
  env: Env,
  username: string | undefined,
  passcode: string
): Promise<{ valid: boolean; resolvedUsername: string }> {
  const cleanPass = String(passcode || "");
  if (!cleanPass) return { valid: false, resolvedUsername: "" };

  const custom = await readCustomAdminCreds(env);
  if (custom) {
    const cleanInputUser = String(username || "").trim().toLowerCase();
    const expectedUser = custom.username.trim().toLowerCase();
    const candidateHash = await derivePasswordHash(cleanPass, custom.salt);
    const passOk = timingSafeEqualStr(candidateHash, custom.passwordHash);
    const userOk = timingSafeEqualStr(cleanInputUser, expectedUser);
    return {
      valid: Boolean(cleanInputUser) && userOk && passOk,
      resolvedUsername: custom.username,
    };
  }

  const envUser = String(env.ADMIN_USERNAME || DEFAULT_FALLBACK_USER).trim();
  const envPass = String(env.ADMIN_PASSCODE || DEFAULT_FALLBACK_PASS);
  const passOk = timingSafeEqualStr(cleanPass, envPass);

  if (typeof username === "string") {
    const cleanInputUser = username.trim().toLowerCase();
    const userOk = Boolean(cleanInputUser) && timingSafeEqualStr(cleanInputUser, envUser.toLowerCase());
    return { valid: userOk && passOk, resolvedUsername: envUser };
  }
  return { valid: passOk, resolvedUsername: envUser };
}

export async function createAdminToken(env: Env, username = DEFAULT_FALLBACK_USER): Promise<string> {
  const payload = JSON.stringify({
    role: "admin",
    username,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  });
  const encoded = bytesToBase64Url(new TextEncoder().encode(payload));
  const secret = await getSessionSecret(env);
  const sig = await hmacSign(secret, encoded);
  return `${encoded}.${sig}`;
}

export async function parseAdminToken(
  req: Request,
  env: Env
): Promise<{ authenticated: boolean; username: string | null }> {
  const auth = req.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token || !token.includes(".")) return { authenticated: false, username: null };

  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return { authenticated: false, username: null };

  const secret = await getSessionSecret(env);
  const expectedSig = await hmacSign(secret, encoded);
  if (!timingSafeEqualStr(sig, expectedSig)) return { authenticated: false, username: null };

  try {
    const decoded = new TextDecoder().decode(base64UrlToBytes(encoded));
    const parsed = JSON.parse(decoded);
    const ok = parsed?.role === "admin" && Number(parsed?.exp) > Date.now();
    return {
      authenticated: ok,
      username: ok && typeof parsed?.username === "string" ? parsed.username : null,
    };
  } catch {
    return { authenticated: false, username: null };
  }
}

export async function verifyAdminToken(req: Request, env: Env): Promise<boolean> {
  return (await parseAdminToken(req, env)).authenticated;
}

export function unauthorizedResponse(): Response {
  return Response.json({ error: "Unauthorized. Please sign in to the Admin Portal." }, { status: 401 });
}
