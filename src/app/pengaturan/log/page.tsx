import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/supabase/admin";
import { AUDIT_LABEL, type AuditAction } from "@/lib/audit";
import { formatDateTime } from "@/lib/format";

const PAGE = 50;

function describe(action: AuditAction, d: Record<string, unknown>): string {
  switch (action) {
    case "access_changed": return `${d.enabled ? "Buka" : "Tutup"} akses ${d.app}`;
    case "ors_linked": return `ke ${d.ors_user_id}${d.previous ? ` (sebelumnya ${d.previous})` : ""}`;
    case "ors_unlinked": return `${d.ors_user_id ?? ""}`;
    case "launch": return `${d.app}`;
    case "login_denied": return `alasan: ${d.reason}`;
    case "user_updated": return Array.isArray(d.fields) ? `kolom: ${d.fields.join(", ")}` : "";
    case "user_invited": return `${d.email}${Array.isArray(d.apps) && d.apps.length ? ` · ${d.apps.join(", ")}` : ""}`;
    case "app_updated": return `${d.app}`;
    case "access_requested": return `${d.name ?? ""}`;
    case "access_approved": return Array.isArray(d.apps) ? d.apps.map((a: { app: string; role: string | null; scope: string | null }) => `${a.app}${a.role ? ` (${a.role}${a.scope ? `, ${a.scope}` : ""})` : ""}`).join(", ") : "";
    case "access_rejected": return `${d.email ?? ""}`;
    case "app_role_changed": return `${d.app}: ${d.role}${d.scope ? `, ${d.scope}` : ""}`;
    case "user_deleted": return `${d.full_name} · ${d.email}`;
    case "ors_imported": return `${d.rows} akun${d.skipped ? `, ${d.skipped} dilewati` : ""}`;
    case "api_key_created": return `${d.name} · ${Array.isArray(d.scopes) ? d.scopes.join(", ") : ""}`;
    case "api_key_revoked": return `${d.name}`;
    default: return "";
  }
}

export default async function LogPage({ searchParams }: { searchParams: Promise<{ user?: string; action?: string; page?: string }> }) {
  await requireAdmin();
  const p = await searchParams;
  const page = Math.max(1, Number(p.page) || 1);
  let q = db()
    .from("audit_log")
    .select("id, at, actor_email, action, detail, target:platform_users!audit_log_target_user_id_fkey(id, full_name, email)", { count: "exact" })
    .order("at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (p.user && /^[0-9a-f-]{36}$/.test(p.user)) q = q.eq("target_user_id", p.user);
  if (p.action && p.action in AUDIT_LABEL) q = q.eq("action", p.action);
  const { data, count } = await q;
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const qs = (patch: Record<string, string | undefined>) =>
    "/pengaturan/log?" + new URLSearchParams(Object.entries({ user: p.user, action: p.action, ...patch }).filter(([, v]) => v) as [string, string][]);

  type Row = { id: number; at: string; actor_email: string | null; action: AuditAction; detail: Record<string, unknown>; target: { id: string; full_name: string } | null };
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[28px] font-bold">Log aktivitas</h1>
        <p className="text-sm font-medium text-teks-2">Login, buka aplikasi, dan semua perubahan user & akses.</p>
      </div>
      <form className="flex items-center gap-2.5" action="/pengaturan/log">
        {p.user && <input type="hidden" name="user" value={p.user} />}
        <select name="action" defaultValue={p.action ?? ""} className="input !w-auto">
          <option value="">Semua aktivitas</option>
          {Object.entries(AUDIT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn btn-secondary">Terapkan</button>
        {p.user && <Link href={qs({ user: undefined })} className="text-sm font-semibold text-biru-tegas">Hapus filter user ✕</Link>}
      </form>
      <div className="card overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-halaman"><tr className="caps">
            <th className="px-5 py-2.5 font-semibold">Waktu</th><th className="px-3 py-2.5 font-semibold">Oleh</th>
            <th className="px-3 py-2.5 font-semibold">Aktivitas</th><th className="px-3 py-2.5 font-semibold">User</th><th className="px-3 py-2.5 font-semibold">Detail</th>
          </tr></thead>
          <tbody>
            {((data ?? []) as unknown as Row[]).map((r) => (
              <tr key={r.id} className="border-t border-garis-baris">
                <td className="whitespace-nowrap px-5 py-2.5 text-[13px] text-teks-2">{formatDateTime(r.at)}</td>
                <td className="px-3 py-2.5 text-[13px]">{r.actor_email ?? "—"}</td>
                <td className="px-3 py-2.5 font-semibold">{AUDIT_LABEL[r.action] ?? r.action}</td>
                <td className="px-3 py-2.5 text-[13px]">{r.target ? <Link className="text-biru-tegas" href={`/pengaturan/user?u=${r.target.id}`}>{r.target.full_name}</Link> : "—"}</td>
                <td className="px-3 py-2.5 text-[13px] text-teks-2">{describe(r.action, r.detail ?? {})}</td>
              </tr>
            ))}
            {!data?.length && <tr><td colSpan={5} className="px-5 py-10 text-center text-redup">Belum ada aktivitas.</td></tr>}
          </tbody>
        </table>
        <div className="flex items-center justify-end gap-2 border-t border-garis-baris px-5 py-3 text-[13px] text-redup">
          {page > 1 && <Link className="btn btn-secondary btn-sm" href={qs({ page: String(page - 1) })}>‹ Sebelumnya</Link>}
          <span>Hal. {page} / {pages}</span>
          {page < pages && <Link className="btn btn-secondary btn-sm" href={qs({ page: String(page + 1) })}>Berikutnya ›</Link>}
        </div>
      </div>
    </div>
  );
}
