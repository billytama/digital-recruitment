import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { AppGlyph } from "@/components/app-glyph";
import { PRODUCTIVITY_SLUG, productivityRoles, slaModuleRoles, type ModuleRole } from "@/lib/modules";
import { SLA_SLUG } from "@/lib/sla";
import { listApps } from "../user/data";

export default async function RolePage() {
  await requireAdmin();
  const [apps, pr, sla] = await Promise.all([listApps(), productivityRoles(), slaModuleRoles()]);
  const info: Record<string, { roles: ModuleRole[] | null; allMenus: string[] | null; where: string }> = {
    [PRODUCTIVITY_SLUG]: { roles: pr?.roles ?? null, allMenus: pr?.allMenus ?? null, where: "Master data › Role & akses" },
    [SLA_SLUG]: { roles: sla, allMenus: null, where: "Master data › Roles & access" },
  };
  return (
    <div className="max-w-[1280px] space-y-5">
      <div className="flex items-center gap-4">
        <div className="flex-1">
          <h1 className="text-[28px] font-bold">Role akses</h1>
          <p className="text-sm font-medium text-teks-2">Platform › modul › menu. Role dan menunya dibuat di tiap modul. Siapa mendapat role apa diatur di sini, lewat User.</p>
        </div>
        <Link href="/pengaturan/user" className="btn btn-primary">Atur role user</Link>
      </div>
      {apps.map((a) => {
        const m = info[a.slug];
        return (
          <section key={a.slug} className="card overflow-hidden">
            <div className="flex items-center gap-3 p-5">
              <AppGlyph kind={a.icon} size={40} />
              <div className="min-w-0 flex-1">
                <p className="text-base font-bold">{a.name}</p>
                <p className="text-xs font-medium text-redup">
                  {!a.ready ? "Modul belum siap" : !m ? "Role diatur di aplikasinya sendiri" : m.roles ? `${m.roles.length} role · tambah atau ubah di ${m.where}` : "Modul belum bisa dihubungi. Muat ulang halaman."}
                </p>
              </div>
              {m && <Link href={`/pengaturan/user?app=${a.slug}`} className="btn btn-secondary btn-sm">User modul ini</Link>}
              {m && <a href={`/go/${a.slug}`} className="btn btn-secondary btn-sm">Buka modul ↗</a>}
            </div>
            {m?.roles && (
              <div className="overflow-x-auto border-t border-garis-baris">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="bg-halaman"><tr className="caps"><th className="px-5 py-2.5 font-semibold">Role</th><th className="w-24 px-3 py-2.5 font-semibold">User</th><th className="px-3 py-2.5 font-semibold">Menu yang bisa dibuka</th></tr></thead>
                  <tbody>
                    {m.roles.map((r) => (
                      <tr key={r.code} className="border-t border-garis-baris align-top">
                        <td className="px-5 py-3"><span className="font-semibold">{r.name}</span>{r.is_system && <span className="badge ml-2 bg-netral text-teks-3">Bawaan</span>}{r.description && <span className="block text-xs text-redup">{r.description}</span>}</td>
                        <td className="px-3 py-3">{r.users ?? "–"}</td>
                        <td className="px-3 py-3">
                          {r.menus === null ? <span className="text-xs text-redup">Lihat di modulnya</span> : r.menus.length === m.allMenus?.length ? <span className="badge bg-sukses-muda text-sukses">Semua menu</span>
                            : r.menus.length ? <span className="flex flex-wrap gap-1">{r.menus.map((x) => <span key={x} className="badge bg-biru-muda text-biru-tegas">{x}</span>)}</span> : <span className="text-xs text-peringatan">Belum ada menu</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
