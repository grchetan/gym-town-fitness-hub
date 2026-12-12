import "./env";
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import {
  deleteCookie,
  getCookie,
  getRequestHeader,
  getRequestIP,
  getRequestProtocol,
  setCookie,
} from "@tanstack/react-start/server";
import { getAdminPasswordHash, getSettings, updateSettings } from "./db";

const SESSION_COOKIE_NAME = "gt_owner_session";
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;
const TRUSTED_DEVICE_MAX_AGE_SEC = 90 * 24 * 60 * 60; // 90 days

const failedLogins = new Map<string, { count: number; lockedUntil: number }>();

interface SessionPayload {
  sub: "owner";
  ver: number;
  iat: number;
  exp: number;
  device: string;
}

function getAuthSecret(): string {
  const explicit = process.env["AUTH_SECRET"]?.trim();
  if (explicit && explicit.length >= 16) return explicit;
  const fallbackBase =
    process.env["ADMIN_PASSWORD"]?.trim() ||
    process.env["ADMIN_PASSWORD_HASH"]?.trim() ||
    "gym-town-local-dev-secret-2026";
  return createHash("sha256").update(`gt_session_key_v1:${fallbackBase}`).digest("hex");
}

export function isUsingDefaultDevPassword(): boolean {
  const hasExplicit = Boolean(
    process.env["ADMIN_PASSWORD"]?.trim() || process.env["ADMIN_PASSWORD_HASH"]?.trim(),
  );
  return !hasExplicit;
}

function isProductionEnv(): boolean {
  return process.env["NODE_ENV"] === "production" || Boolean(process.env["VERCEL"]);
}

function safeEqualStrings(a: string, b: string): boolean {
  const hashA = createHash("sha256").update(a, "utf8").digest();
  const hashB = createHash("sha256").update(b, "utf8").digest();
  return timingSafeEqual(hashA, hashB);
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export async function verifyOwnerPassword(
  inputPassword: string,
): Promise<{ ok: boolean; error?: string }> {
  const trimmed = inputPassword;
  if (!trimmed) return { ok: false, error: "Password is required" };

  // 1. Check DB-stored custom password hash first (if owner changed it from /admin)
  const dbHash = await getAdminPasswordHash().catch(() => null);
  if (dbHash) {
    const parts = dbHash.split(":");
    if (parts.length === 2 && parts[0] && parts[1]) {
      const derived = scryptSync(trimmed, parts[0], 64).toString("hex");
      return safeEqualStrings(derived, parts[1])
        ? { ok: true }
        : { ok: false, error: "Incorrect password" };
    }
  }

  // 2. Check environment variable scrypt hash or plain ADMIN_PASSWORD
  const scryptHash = process.env["ADMIN_PASSWORD_HASH"]?.trim();
  if (scryptHash) {
    const parts = scryptHash.split(":");
    if (parts.length === 2 && parts[0] && parts[1]) {
      const derived = scryptSync(trimmed, parts[0], 64).toString("hex");
      const ok = safeEqualStrings(derived, parts[1]);
      return ok ? { ok: true } : { ok: false, error: "Incorrect password" };
    }
  }

  const envPassword = process.env["ADMIN_PASSWORD"]?.trim();
  if (envPassword) {
    return safeEqualStrings(trimmed, envPassword)
      ? { ok: true }
      : { ok: false, error: "Incorrect password" };
  }

  if (isProductionEnv()) {
    return {
      ok: false,
      error: "Server configuration error: ADMIN_PASSWORD is not set in environment variables.",
    };
  }

  // Local development convenience password when .env is not configured yet
  return safeEqualStrings(trimmed, "GymTown@2026")
    ? { ok: true }
    : { ok: false, error: "Incorrect password" };
}

function getClientKey(): string {
  return getRequestIP({ xForwardedFor: true }) || "unknown-client";
}

export function checkLoginRateLimit(): { allowed: boolean; waitMinutes?: number } {
  const key = getClientKey();
  const entry = failedLogins.get(key);
  if (!entry) return { allowed: true };
  if (entry.lockedUntil > Date.now()) {
    const waitMinutes = Math.max(1, Math.ceil((entry.lockedUntil - Date.now()) / 60000));
    return { allowed: false, waitMinutes };
  }
  if (entry.lockedUntil > 0 && entry.lockedUntil <= Date.now()) {
    failedLogins.delete(key);
  }
  return { allowed: true };
}

export function recordFailedLogin(): { locked: boolean; remaining: number } {
  const key = getClientKey();
  const prev = failedLogins.get(key) ?? { count: 0, lockedUntil: 0 };
  const nextCount = prev.count + 1;
  if (nextCount >= MAX_FAILED_ATTEMPTS) {
    failedLogins.set(key, { count: nextCount, lockedUntil: Date.now() + LOCKOUT_MS });
    return { locked: true, remaining: 0 };
  }
  failedLogins.set(key, { count: nextCount, lockedUntil: 0 });
  return { locked: false, remaining: MAX_FAILED_ATTEMPTS - nextCount };
}

export function clearFailedLogins(): void {
  failedLogins.delete(getClientKey());
}

function signPayload(payload: SessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", getAuthSecret()).update(data).digest("base64url");
  return `${data}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  if (!data || !sig) return null;

  const expectedSig = createHmac("sha256", getAuthSecret()).update(data).digest("base64url");
  if (!safeEqualStrings(sig, expectedSig)) return null;

  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as SessionPayload;
    if (payload.sub !== "owner") return null;
    if (typeof payload.exp !== "number" || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function createOwnerSession(rememberDevice = true): Promise<void> {
  const settings = await getSettings();
  const ua = (getRequestHeader("user-agent") || "Owner Device").slice(0, 80);
  const ttlMs = rememberDevice ? TRUSTED_DEVICE_MAX_AGE_SEC * 1000 : 12 * 60 * 60 * 1000;

  const token = signPayload({
    sub: "owner",
    ver: settings.sessionVersion,
    iat: Date.now(),
    exp: Date.now() + ttlMs,
    device: ua,
  });

  const isHttps = getRequestProtocol({ xForwardedProto: true }) === "https";
  setCookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    ...(rememberDevice ? { maxAge: TRUSTED_DEVICE_MAX_AGE_SEC } : {}),
  });
}

export async function isOwnerAuthenticated(): Promise<boolean> {
  const raw = getCookie(SESSION_COOKIE_NAME);
  if (!raw) return false;

  const payload = verifyToken(raw);
  if (!payload) return false;

  const settings = await getSettings();
  return payload.ver === settings.sessionVersion;
}

export async function requireOwnerSession(): Promise<void> {
  const ok = await isOwnerAuthenticated();
  if (!ok) {
    throw new Error("UNAUTHORIZED");
  }
}

export function clearOwnerSessionCookie(): void {
  const isHttps = getRequestProtocol({ xForwardedProto: true }) === "https";
  deleteCookie(SESSION_COOKIE_NAME, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
  });
}

export async function revokeAllOwnerSessions(): Promise<number> {
  const current = await getSettings();
  const nextVersion = current.sessionVersion + 1;
  await updateSettings({ sessionVersion: nextVersion });
  clearOwnerSessionCookie();
  return nextVersion;
}
