const TZ = "Asia/Jakarta";

export function formatWhen(iso: string | null | undefined, now = new Date()): string {
  if (!iso) return "Belum pernah";
  const d = new Date(iso);
  const day = (x: Date) => x.toLocaleDateString("en-CA", { timeZone: TZ });
  const time = d.toLocaleTimeString("id-ID", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
  if (day(d) === day(now)) return `Hari ini, ${time}`;
  const y = new Date(now.getTime() - 86_400_000);
  if (day(d) === day(y)) return `Kemarin, ${time}`;
  return d.toLocaleDateString("id-ID", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", { timeZone: TZ, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** Makes free text safe to put inside a PostgREST or=(...) filter. */
export function cleanSearch(q: string | undefined): string {
  return (q ?? "").replace(/[,()%*\\"':]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
}
