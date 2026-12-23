export const KEY_PREFIX = "drk_";
export const RATE_LIMIT_PER_MINUTE = 60;

export const SCOPES = {
  "productivity:read": "Productivity, SO, dan periode",
  "fte:read": "FTE bulanan",
  "attendance:read": "Rekap absensi recruiter",
  "recruiters:read": "Master recruiter",
  "catalog:read": "Katalog task",
  "sla:read": "Daftar SLA",
  "platform:read": "User, akses, dan role platform",
} as const;
export type Scope = keyof typeof SCOPES;
export const isScope = (s: string): s is Scope => Object.hasOwn(SCOPES, s);

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

/** 256 random bits: long enough that a plain SHA-256 is a safe way to store it. */
export function newApiKey(): string {
  return KEY_PREFIX + hex(crypto.getRandomValues(new Uint8Array(32)));
}
export async function hashApiKey(key: string): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key))));
}
/** The key from "Authorization: Bearer …" or "X-API-Key: …"; null when missing or malformed. */
export function readApiKey(headers: Headers): string | null {
  const raw = /^Bearer\s+(\S+)$/i.exec(headers.get("authorization") ?? "")?.[1] ?? headers.get("x-api-key")?.trim() ?? "";
  return /^drk_[0-9a-f]{64}$/.test(raw) ? raw : null;
}
