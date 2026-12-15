import type { UserStatus } from "@/lib/types";
import type { ListParams } from "./data";

export const STATUS: Record<UserStatus, { label: string; cls: string }> = {
  active: { label: "Aktif", cls: "bg-sukses-muda text-sukses" },
  invited: { label: "Undangan", cls: "bg-peringatan-muda text-peringatan" },
  inactive: { label: "Nonaktif", cls: "bg-netral text-teks-3" },
  pending: { label: "Menunggu persetujuan", cls: "bg-biru-muda text-biru-tegas" },
};

export function href(p: ListParams, patch: Partial<ListParams>) {
  const keep: ListParams = { q: p.q, app: p.app, status: p.status, page: p.page, ...patch };
  const qs = new URLSearchParams(Object.entries(keep).filter(([, v]) => v) as [string, string][]).toString();
  return qs ? `/pengaturan/user?${qs}` : "/pengaturan/user";
}
