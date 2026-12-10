import Link from "next/link";
import { AppChip } from "@/components/app-glyph";
import { initials } from "@/components/user-menu";
import { Notice, Scrim, Toggle } from "@/components/overlay";
import { formatDateTime, formatWhen } from "@/lib/format";
import { maskNik } from "@/lib/nik";
import type { App, PlatformUser } from "@/lib/types";
import type { getUserDetail, ListParams } from "./data";
import { forceLogout, setAccess, setActive, unlinkOrs, updateIdentity } from "./actions";
import { STATUS, href } from "./shared";

type Detail = NonNullable<Awaited<ReturnType<typeof getUserDetail>>>;

export function UserDrawer({ detail, apps, me, params, closeHref }: { detail: Detail; apps: App[]; me: PlatformUser; params: ListParams; closeHref: string }) {
  const { user, access, ors } = detail;
  const st = STATUS[user.status];
  const self = user.id === me.id;
  return (
    <>
      <Scrim closeHref={closeHref} />
      <aside className="fixed inset-y-0 right-0 z-40 flex w-[560px] max-w-full flex-col bg-halaman shadow-[-12px_0_40px_#0e3b5e40]" aria-label={`Detail ${user.full_name}`}>
        <header className="flex items-center gap-3.5 border-b border-garis bg-white px-7 pb-4 pt-5">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-biru-muda font-bold text-biru-tegas">{initials(user.full_name)}</span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-xl font-bold">{user.full_name}</h2>
              <span className={`badge ${st.cls}`}>{st.label}</span>
            </div>
            <p className="truncate text-xs font-medium text-redup">
              {user.email} · {user.status === "invited" ? `diundang ${formatWhen(user.invited_at)}` : `terakhir masuk ${formatWhen(user.last_login_at).toLowerCase()}`}
            </p>
          </div>
          <Link href={closeHref} className="text-xl text-redup" aria-label="Tutup">✕</Link>
        </header>

        <div className="flex-1 space-y-3.5 overflow-y-auto px-7 py-5">
          <Notice ok={params.ok} err={params.tautkan ? undefined : params.err} />

          <form action={updateIdentity} className="card space-y-3 p-5">
            <input type="hidden" name="id" value={user.id} />
            <div>
              <p className="caps">Identitas</p>
              <p className="text-xs text-redup">Akun platform. Login pakai Google dengan email ini.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block"><span className="caps">Nama lengkap</span>
                <input name="full_name" defaultValue={user.full_name} required className="input mt-1.5" /></label>
              <label className="block"><span className="caps">NIK</span>
                <input name="nik" inputMode="numeric" placeholder={maskNik(user.nik_last4)} className="input mt-1.5" /></label>
            </div>
            <label className="block"><span className="caps">Email Google (untuk login)</span>
              <input name="email" type="email" defaultValue={user.email} readOnly={!!user.auth_user_id} className="input mt-1.5" />
              {user.auth_user_id && <span className="mt-1 block text-xs text-redup">Terkunci karena user sudah pernah login.</span>}</label>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" name="is_admin" defaultChecked={user.is_platform_admin} disabled={self} className="h-4 w-4 accent-[#2f78a6]" />
              Admin platform (bisa buka Pengaturan)
              {self && <input type="hidden" name="is_admin" value="on" />}
            </label>
            <div className="flex justify-end"><button className="btn btn-primary btn-sm">Simpan identitas</button></div>
          </form>

          <section className="card space-y-2 p-5">
            <div>
              <p className="caps">Akses aplikasi</p>
              <p className="text-xs text-redup">Yang aktif muncul di launcher user. Peran di dalam aplikasi diatur di aplikasinya masing-masing.</p>
            </div>
            {apps.map((a) => {
              const on = access.get(a.slug) ?? false;
              return (
                <div key={a.slug} className="flex items-start gap-3 py-1.5">
                  <AppChip slug={a.slug} icon={a.icon} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-sm font-semibold">
                      {a.name}
                      {a.separate_identity && <span className="badge bg-biru-muda text-biru-tegas">Akun terpisah</span>}
                      {!a.enabled && <span className="badge bg-[#eef3f7] text-[#5a7187]">App nonaktif</span>}
                    </p>
                    <p className="text-xs text-redup">
                      {a.separate_identity
                        ? "DB & master user terpisah. Platform hanya menautkan akun; data user ORS tetap dikelola di ORS."
                        : `Peran & cakupan diatur di ${a.name}.`}
                    </p>
                    {a.separate_identity && (
                      <div className="mt-2 flex items-center gap-2.5 rounded-lg bg-biru-muda px-3 py-2.5">
                        {ors ? (
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-bold text-redup">Tertaut ke akun ORS · {formatDateTime(ors.linked_at)}</p>
                            <p className="truncate text-sm font-semibold">{ors.account?.username ?? "?"} · {ors.ors_user_id}</p>
                          </div>
                        ) : (
                          <p className="flex-1 text-[13px] font-medium text-teks-2">Belum tertaut ke akun ORS.</p>
                        )}
                        <Link href={href(params, { u: user.id, tautkan: "1", ok: undefined, err: undefined })} className="btn btn-secondary btn-sm">
                          {ors ? "Ganti tautan" : "Tautkan"}
                        </Link>
                        {ors && (
                          <form action={unlinkOrs}>
                            <input type="hidden" name="id" value={user.id} />
                            <button className="btn btn-sm text-redup hover:text-[#c2412f]">Lepas</button>
                          </form>
                        )}
                      </div>
                    )}
                  </div>
                  <form action={setAccess}>
                    <input type="hidden" name="id" value={user.id} />
                    <input type="hidden" name="app" value={a.slug} />
                    <input type="hidden" name="enabled" value={on ? "0" : "1"} />
                    <button aria-label={`${on ? "Matikan" : "Aktifkan"} akses ${a.name}`} aria-pressed={on}><Toggle on={on} /></button>
                  </form>
                </div>
              );
            })}
          </section>

          <section className="card space-y-3 p-5">
            <p className="caps">Keamanan</p>
            <div className="flex flex-wrap items-center gap-2">
              <form action={forceLogout}>
                <input type="hidden" name="id" value={user.id} />
                <button className="btn btn-secondary btn-sm" disabled={!user.auth_user_id}>Paksa logout</button>
              </form>
              <span className="flex-1" />
              {!self && (
                <Link href={href(params, { u: undefined, hapus: user.id, ok: undefined, err: undefined })} className="btn btn-sm text-[#c2412f] hover:bg-[#fdecea]">
                  Hapus user
                </Link>
              )}
              {!self && (
                <form action={setActive}>
                  <input type="hidden" name="id" value={user.id} />
                  <input type="hidden" name="active" value={user.status === "inactive" ? "1" : "0"} />
                  {user.status === "inactive"
                    ? <button className="btn btn-secondary btn-sm">Aktifkan lagi</button>
                    : <button className="btn btn-danger btn-sm">Nonaktifkan</button>}
                </form>
              )}
            </div>
            <p className="text-xs text-redup">Nonaktif = tidak bisa login ke semua aplikasi. Tautan ORS tetap disimpan, akun ORS-nya tidak ikut berubah. Password tidak dikelola di sini karena login lewat Google.</p>
          </section>
        </div>
        <footer className="border-t border-garis bg-white px-7 py-3.5 text-xs text-redup">
          Semua perubahan dicatat di <Link href={`/pengaturan/log?user=${user.id}`} className="font-semibold text-biru-tegas">Log aktivitas</Link>.
        </footer>
      </aside>
    </>
  );
}
