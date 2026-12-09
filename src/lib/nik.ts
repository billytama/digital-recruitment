/** NIK helpers. We never store a full NIK: only a SHA-256 hash (for matching) and the last 4 digits. */

export function normalizeNik(raw: string): string {
  return raw.replace(/\D/g, "");
}

export function isValidNik(raw: string): boolean {
  return /^\d{16}$/.test(normalizeNik(raw));
}

export async function hashNik(raw: string): Promise<string> {
  const data = new TextEncoder().encode(normalizeNik(raw));
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function nikLast4(raw: string): string {
  return normalizeNik(raw).slice(-4);
}

export function maskNik(last4: string | null | undefined): string {
  return last4 ? `•••• •••• •••• ${last4}` : "—";
}
