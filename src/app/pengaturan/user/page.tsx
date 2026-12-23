import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { formatWhen } from "@/lib/format";
import { maskNik } from "@/lib/nik";
import { AppChip } from "@/components/app-glyph";
import { initials } from "@/components/user-menu";
import { listApps, listUsers, statusCounts, getUserDetail, searchOrs, fetchScopes, slaInfo, withModuleRoles, PAGE_SIZE, type ListParams } from "./data";
import { UserDrawer } from "./user-drawer";
import { InviteModal } from "./invite-modal";
import { LinkOrsModal } from "./link-ors-modal";
import { DeleteUserModal } from "./delete-user-modal";
import { STATUS, href } from "./shared";

export default async function UsersPage({ searchParams }: { searchParams: Promise<ListParams> }) {
  const me = await requireAdmin();
  const p = await searchParams;
  const [savedApps, { rows, total, page }, counts, detail] = await Promise.all([
    listApps(),
    listUsers(p),
    statusCounts(),
    p.u ? getUserDetail(p.u) : Promise.resolve(null),
  ]);
  // Role choices come from the module itself, so a role added there shows up here right away.
  const apps = detail ? await withModuleRoles(savedApps) : savedApps;
  const scopes: Record<string, string[]> = detail
    ? Object.fromEntries(await Promise.all(apps.filter((a) => a.scope_source).map(async (a) => [a.slug, await fetchScopes(a.scope_source)] as const)))
    : {};
  const sla = detail ? await slaInfo(detail.user.email) : { configured: false, roles: [], user: null, error: null };
  const toDelete = p.hapus ? await getUserDetail(p.hapus) : null;
  const ors = apps.find((a) => a.separate_identity);
  const candidates = detail && p.tautkan ? await searchOrs(p.cari ?? "", detail.user) : [];
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <div className="flex items-center gap-4">
        <div className="flex-1">
          <h1 className="text-[28px] font-bold">User</h1>
          <p className="text-sm font-medium text-teks-2">Satu akun Google untuk SLA Network dan Productivity RO. Akun ORS dibuat di ORS, di sini hanya ditautkan.</p>
        </div>
        <Link href={href(p, { undang: "1", u: undefined })} className="btn btn-primary">+ Undang user</Link>
      </div>

      {counts.pending > 0 && p.status !== "pending" && (
        <Link href={href(p, { status: "pending", page: undefined })} className="mt-4 flex items-center gap-2 rounded-lg bg-biru-muda px-4 py-2.5 text-sm font-medium text-biru-tegas">
          <span className="grid h-6 min-w-6 place-items-center rounded-full bg-biru-tegas px-1.5 text-xs font-bold text-white">{counts.pending}</span>
          orang masuk dengan Google dan menunggu persetujuan. Lihat →
        </Link>
      )}
      {p.ok && !p.u && <p className="mt-4 rounded-lg bg-sukses-muda px-4 py-2 text-sm font-medium text-sukses">{p.ok}</p>}

      <form className="mt-5 flex flex-wrap items-center gap-2.5" action="/pengaturan/user">
        <input name="q" defaultValue={p.q} placeholder="Cari nama, email, atau 4 digit akhir NIK…" className="input !w-[300px]" />
        <select name="app" defaultValue={p.app ?? ""} className="input !w-auto">
          <option value="">Aplikasi: Semua</option>
          {apps.map((a) => <option key={a.slug} value={a.slug}>{a.name}</option>)}
        </select>
        <select name="status" defaultValue={p.status ?? ""} className="input !w-auto">
          <option value="">Status: Semua</option>
          <option value="active">Aktif</option>
          <option value="invited">Undangan</option>
          <option value="inactive">Nonaktif</option>
          <option value="pending">Menunggu persetujuan</option>
        </select>
        <button className="btn btn-secondary">Terapkan</button>
        <span className="flex-1" />
        <span className="flex items-center gap-1.5 text-xs font-medium text-redup">
          <AppChip slug="ors" icon="ors" /> tertaut <AppChip slug="ors" icon="ors" dashed /> akun ORS belum ditautkan
        </span>
      </form>

      <div className="card mt-5 overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-halaman">
            <tr className="caps">
              <th className="px-5 py-2.5 font-semibold">User</th>
              <th className="px-3 py-2.5 font-semibold">NIK</th>
              <th className="px-3 py-2.5 font-semibold">Akses aplikasi</th>
              <th className="px-3 py-2.5 font-semibold">Status</th>
              <th className="px-3 py-2.5 font-semibold">Terakhir masuk</th>
              <th className="px-5 py-2.5 text-right font-semibold">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const sel = r.id === p.u;
              const grey = r.status === "inactive";
              return (
                <tr key={r.id} className={`border-t border-garis-baris ${sel ? "bg-biru-muda" : "hover:bg-halaman"}`}>
                  <td className="px-5 py-2.5">
                    <Link href={href(p, { u: r.id })} className="flex items-center gap-2.5">
                      <span className={`grid h-8 w-8 place-items-center rounded-full text-[11px] font-bold ${grey ? "bg-netral text-teks-3" : "bg-biru-muda text-biru-tegas"}`}>{initials(r.full_name)}</span>
                      <span>
                        <span className={`block font-semibold ${grey ? "text-redup" : ""}`}>
                          {r.full_name} {r.is_platform_admin && <span className="badge ml-1 bg-tan-muda !px-2 !text-[11px] text-tan-teks">Admin</span>}
                        </span>
                        <span className="block text-xs text-redup">{r.email}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 text-[13px] text-teks-2">{maskNik(r.nik_last4)}</td>
                  <td className="px-3 py-2.5">
                    <span className="flex gap-1.5">
                      {apps.filter((a) => r.access.includes(a.slug)).map((a) => (
                        <AppChip key={a.slug} slug={a.slug} icon={a.icon} dashed={a.separate_identity && !r.ors_user_id} title={a.separate_identity && !r.ors_user_id ? `${a.name}: akun belum ditautkan` : a.name} />
                      ))}
                    </span>
                  </td>
                  <td className="px-3 py-2.5"><span className={`badge ${STATUS[r.status].cls}`}>{STATUS[r.status].label}</span></td>
                  <td className="px-3 py-2.5 text-[13px] text-teks-2">{r.status === "invited" || r.status === "pending" ? "—" : formatWhen(r.last_login_at)}</td>
                  <td className="px-5 py-2.5">
                    <span className="flex justify-end gap-2">
                      <Link href={href(p, { u: r.id })} className="btn btn-secondary btn-sm">Edit</Link>
                      {r.id !== me.id && (
                        <Link href={href(p, { hapus: r.id })} className="btn btn-danger btn-sm">Hapus</Link>
                      )}
                    </span>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr><td colSpan={6} className="px-5 py-10 text-center text-redup">Tidak ada user yang cocok.</td></tr>
            )}
          </tbody>
        </table>
        <div className="flex items-center gap-2 border-t border-garis-baris px-5 py-3 text-[13px] text-redup">
          <span className="flex-1">
            Menampilkan {rows.length} dari {total} user · Aktif {counts.active} · Undangan {counts.invited} · Nonaktif {counts.inactive}{counts.pending ? ` · Menunggu ${counts.pending}` : ""}
          </span>
          {page > 1 && <Link className="btn btn-secondary btn-sm" href={href(p, { page: String(page - 1) })}>‹ Sebelumnya</Link>}
          <span>Hal. {page} / {pages}</span>
          {page < pages && <Link className="btn btn-secondary btn-sm" href={href(p, { page: String(page + 1) })}>Berikutnya ›</Link>}
        </div>
      </div>

      {detail && <UserDrawer detail={detail} apps={apps} me={me} params={p} closeHref={href(p, { u: undefined })} scopes={scopes} sla={sla} />}
      {detail && p.tautkan && ors && (
        <LinkOrsModal user={detail.user} current={detail.ors?.ors_user_id ?? null} candidates={candidates} params={p} closeHref={href(p, { u: detail.user.id })} />
      )}
      {toDelete && toDelete.user.id !== me.id && (
        <DeleteUserModal user={toDelete.user} orsUserId={toDelete.ors?.ors_user_id ?? null} params={p} closeHref={href(p, { hapus: undefined, err: undefined })} />
      )}
      {p.undang && <InviteModal apps={apps} params={p} closeHref={href(p, { undang: undefined, err: undefined })} />}
    </>
  );
}
