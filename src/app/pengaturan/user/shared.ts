import type { UserStatus } from "@/lib/types";
import type { ListParams } from "./data";

export const STATUS: Record<UserStatus, { label: string; cls: string }> = {
  active: { label: "Aktif", cls: "bg-[#e3f5ec] text-[#1e7f4f]" },
  invited: { label: "Undangan", cls: "bg-[#fff4dc] text-[#9a6200]" },
  inactive: { label: "Nonaktif", cls: "bg-[#eef3f7] text-[#5a7187]" },
};

export function href(p: ListParams, patch: Partial<ListParams>) {
  const keep: ListParams = { q: p.q, app: p.app, status: p.status, page: p.page, ...patch };
  const qs = new URLSearchParams(Object.entries(keep).filter(([, v]) => v) as [string, string][]).toString();
  return qs ? `/pengaturan/user?${qs}` : "/pengaturan/user";
}
